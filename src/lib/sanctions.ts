/**
 * OFAC SDN sanctioned-entity lookup.
 *
 * Source: the U.S. Treasury OFAC Sanctions List Service legacy CSV exports.
 * Both the primary SDN rows and alternate-name rows are fetched from the
 * official publisher and joined by OFAC entity id.
 *
 * The whole list (~7 MB, low-tens-of-thousands of entries) is downloaded
 * once, parsed, and shared by every server instance through the data cache.
 * It is refreshed every 24h behind the response, so no look-up waits for the
 * download, and a failed refresh leaves the previous snapshot in place.
 */

import { sharedJson } from './sharedCache';

const OFAC_EXPORT_ROOT =
  'https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports';
const SDN_CSV_URL = `${OFAC_EXPORT_ROOT}/SDN.CSV`;
const ALT_CSV_URL = `${OFAC_EXPORT_ROOT}/ALT.CSV`;
const ADD_CSV_URL = `${OFAC_EXPORT_ROOT}/ADD.CSV`;
const OFAC_HEADERS = {
  Accept: 'text/csv',
  'User-Agent': 'WorldOSView/0.2 (+https://github.com/mohamedshez/worldosview)',
};

const LIST_REVALIDATE_SECONDS = 24 * 60 * 60;
/** How long an instance keeps its own index before re-reading the shared list. */
const INDEX_TTL_MS = 60 * 60 * 1000;

export type Schema =
  | 'Person'
  | 'Organization'
  | 'Company'
  | 'Vessel'
  | 'Airplane'
  | 'LegalEntity'
  | 'Security'
  | string;

export interface SanctionEntry {
  id: string;
  schema: Schema;
  name: string;
  aliases: string[];
  countries: string[];
  programs: string[];
  sanctions: string;
  wallets: Array<{ asset: string; address: string }>;
  first_seen?: string;
  last_seen?: string;
}

interface LoadedList {
  fetchedAt: number;
  entries: SanctionEntry[];
  /** Lower-cased, punctuation-stripped name/alias → entry. */
  byNormName: Map<string, SanctionEntry[]>;
}

let cache: LoadedList | null = null;
let inflight: Promise<LoadedList> | null = null;

/** After a failed download, fail fast for a while instead of timing out again. */
const FAILURE_COOLDOWN_MS = 60 * 1000;
let failedAt = 0;

/**
 * Lower-case, strip punctuation, collapse whitespace. Used for both index
 * keys and incoming query normalisation so the same string yields the
 * same key on both sides.
 */
export function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Minimal CSV parser tolerant of double-quoted fields with embedded
 * commas, newlines and `""` escapes. The OFAC CSV exports are well-formed
 * so we don't need a heavyweight parser — `papaparse` etc. would just
 * pull a dependency for the same job.
 */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (c === '\r') {
      // ignore — handled by the \n branch
    } else {
      field += c;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

async function downloadEntries(): Promise<SanctionEntry[]> {
  const [sdnRes, altRes, addRes] = await Promise.all([
    fetch(SDN_CSV_URL, {
      signal: AbortSignal.timeout(30_000),
      headers: OFAC_HEADERS,
    }),
    fetch(ALT_CSV_URL, {
      signal: AbortSignal.timeout(30_000),
      headers: OFAC_HEADERS,
    }),
    fetch(ADD_CSV_URL, {
      signal: AbortSignal.timeout(30_000),
      headers: OFAC_HEADERS,
    }),
  ]);
  if (!sdnRes.ok) throw new Error(`OFAC SDN HTTP ${sdnRes.status}`);
  if (!altRes.ok) throw new Error(`OFAC ALT HTTP ${altRes.status}`);
  if (!addRes.ok) throw new Error(`OFAC ADD HTTP ${addRes.status}`);

  const [sdnText, altText, addText] = await Promise.all([
    sdnRes.text(),
    altRes.text(),
    addRes.text(),
  ]);
  const rows = parseCsv(sdnText);
  const altRows = parseCsv(altText);
  const addressRows = parseCsv(addText);
  if (rows.length < 2) throw new Error('OFAC SDN CSV empty');

  const clean = (value = '') => {
    const trimmed = value.trim();
    return /^-0-$/.test(trimmed) ? '' : trimmed;
  };
  const aliasesById = new Map<string, string[]>();
  for (const row of altRows) {
    const id = clean(row[0]);
    const alias = clean(row[3]);
    if (!id || !alias) continue;
    const aliases = aliasesById.get(id);
    if (aliases) aliases.push(alias);
    else aliasesById.set(id, [alias]);
  }

  const countriesById = new Map<string, string[]>();
  for (const row of addressRows) {
    const id = clean(row[0]);
    const country = clean(row[4]);
    if (!id || !country) continue;
    const countries = countriesById.get(id);
    if (countries) countries.push(country);
    else countriesById.set(id, [country]);
  }

  const schemaFor = (raw: string): Schema => {
    switch (clean(raw).toLowerCase()) {
      case 'individual': return 'Person';
      case 'entity': return 'Organization';
      case 'vessel': return 'Vessel';
      case 'aircraft': return 'Airplane';
      // In OFAC's legacy format the null value (-0-) is used for the
      // ordinary organization/entity category. Individuals, vessels and
      // aircraft are the only categories called out explicitly.
      default: return 'Organization';
    }
  };

  const parsePrograms = (raw: string): string[] => clean(raw)
    .split(/\]\s*\[|[;,]/)
    .map((program) => program.replace(/[\[\]]/g, '').trim())
    .filter(Boolean);

  const parseWallets = (remarks: string): Array<{ asset: string; address: string }> => {
    const wallets: Array<{ asset: string; address: string }> = [];
    const seen = new Set<string>();
    const pattern = /Digital Currency Address\s*-\s*([A-Z0-9-]+)\s+([A-Za-z0-9]+)/gi;
    for (const match of remarks.matchAll(pattern)) {
      const rawAsset = match[1].toUpperCase();
      const asset = rawAsset === 'XBT' ? 'BTC' : rawAsset;
      const address = match[2];
      const key = `${asset}:${address.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        wallets.push({ asset, address });
      }
    }
    return wallets;
  };

  const entries: SanctionEntry[] = [];

  for (const row of rows) {
    const id = clean(row[0]);
    const name = clean(row[1]);
    if (!id || !name) continue;
    const remarks = clean(row[11]);
    const entry: SanctionEntry = {
      id: `ofac-${id}`,
      schema: schemaFor(row[2]),
      name,
      aliases: [...new Set(aliasesById.get(id) ?? [])],
      countries: [...new Set(countriesById.get(id) ?? [])],
      programs: parsePrograms(row[3]),
      sanctions: remarks,
      wallets: parseWallets(remarks),
    };
    entries.push(entry);
  }
  return entries;
}

const loadEntries = sharedJson('ofac-sdn-v1', LIST_REVALIDATE_SECONDS, downloadEntries);

async function loadList(): Promise<LoadedList> {
  if (cache && Date.now() - cache.fetchedAt < INDEX_TTL_MS) return cache;
  if (inflight) return inflight;
  if (!cache && Date.now() - failedAt < FAILURE_COOLDOWN_MS) throw new Error('OFAC list unavailable');

  inflight = (async () => {
    try {
      const entries = await loadEntries();
      const byNormName = new Map<string, SanctionEntry[]>();

      for (const entry of entries) {
        // Index every name + alias under its normalised form so an exact
        // (post-normalisation) match is O(1).
        const keys = new Set<string>([
          entry.name,
          ...entry.aliases,
          ...entry.wallets.map((wallet) => wallet.address),
        ].map(normName));
        for (const key of keys) {
          if (!key) continue;
          const list = byNormName.get(key);
          if (list) list.push(entry);
          else byNormName.set(key, [entry]);
        }
      }

      const loaded = { fetchedAt: Date.now(), entries, byNormName };
      cache = loaded;
      return loaded;
    } catch (e) {
      if (cache) return cache;
      failedAt = Date.now();
      throw e;
    } finally {
      inflight = null;
    }
  })();

  return inflight;
}

/**
 * Strict exact-match lookup (used for inline cross-checks where false
 * positives must be avoided — the registrant string `"Acme"` should NOT
 * match `"Acme Holdings"` automatically).
 */
export async function matchExact(query: string): Promise<SanctionEntry[]> {
  if (!query || query.length < 3) return [];
  const list = await loadList();
  return list.byNormName.get(normName(query)) ?? [];
}

/**
 * Substring + contains search (used for the standalone SANCTIONS tab where
 * the operator is explicitly probing for partial names).
 *
 * Returns up to `limit` matches, ranked: exact name match first, then
 * exact alias match, then substring of name, then substring of alias.
 */
export async function search(
  query: string,
  opts: { schema?: Schema; limit?: number } = {}
): Promise<SanctionEntry[]> {
  if (!query || query.length < 4) return [];
  const list = await loadList();
  const q = normName(query);
  const limit = opts.limit ?? 50;

  const exactName: SanctionEntry[] = [];
  const exactAlias: SanctionEntry[] = [];
  const subName: SanctionEntry[] = [];
  const subAlias: SanctionEntry[] = [];
  const seen = new Set<string>();

  const push = (bucket: SanctionEntry[], e: SanctionEntry) => {
    if (seen.has(e.id)) return;
    if (opts.schema && e.schema !== opts.schema) return;
    seen.add(e.id);
    bucket.push(e);
  };

  for (const entry of list.entries) {
    const nameNorm = normName(entry.name);
    if (nameNorm === q) push(exactName, entry);
    else if ([...entry.aliases, ...entry.wallets.map((wallet) => wallet.address)].some((a) => normName(a) === q)) push(exactAlias, entry);
    else if (nameNorm.includes(q)) push(subName, entry);
    else if ([...entry.aliases, ...entry.wallets.map((wallet) => wallet.address)].some((a) => normName(a).includes(q))) push(subAlias, entry);
    if (seen.size >= limit * 4) break; // hard cap on the scan
  }

  return [...exactName, ...exactAlias, ...subName, ...subAlias].slice(0, limit);
}

/** Number of indexed entries, for diagnostics / `/api/health`. */
export async function indexSize(): Promise<number> {
  const list = await loadList();
  return list.entries.length;
}

/**
 * Every indexed entry, for callers that need to scan rather than look up —
 * e.g. pulling the designated crypto wallets out of the list. Returns the
 * cached array directly; treat it as read-only.
 */
export async function allEntries(): Promise<readonly SanctionEntry[]> {
  const list = await loadList();
  return list.entries;
}
