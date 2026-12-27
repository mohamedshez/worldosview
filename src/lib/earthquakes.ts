import { sharedJson } from './sharedCache';
import { LATE, withinBudget } from './budget';

/**
 * Recent earthquakes from two agencies:
 *  - USGS: worldwide, M2.5 and up, last 24 hours.
 *  - IPMA, the Portuguese institute for sea and atmosphere: the Azores,
 *    Madeira, mainland Portugal and the sea around them, M2.0 and up, last
 *    7 days. Its network records many small events that USGS does not list.
 */

export interface Earthquake {
  id: string;
  lat: number;
  lng: number;
  depth: number;
  /** The source gave no depth. `depth` is then 0, because installed phone apps reject a feed with an empty one. */
  depthUnknown?: true;
  magnitude: number;
  place: string;
  /** Unix milliseconds, UTC. */
  time: number;
  url: string;
  source: 'USGS' | 'IPMA';
  tsunami?: number;
  type?: string;
  felt?: number | null;
  alert?: string | null;
}

const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
const IPMA_URL = 'https://api.ipma.pt/open-data/observation/seismic';
/** 3 is the Azores; 7 is the mainland and Madeira. */
const IPMA_AREAS = [3, 7];
export const IPMA_PAGE = 'https://www.ipma.pt/en/geofisica/sismicidade/';

const IPMA_MIN_MAGNITUDE = 2;
const IPMA_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** Two agencies rarely agree exactly on when and where the same quake was. */
const SAME_QUAKE_MS = 90_000;
const SAME_QUAKE_KM = 150;

interface UsgsFeed {
  features?: {
    id: string;
    geometry?: { coordinates?: number[] };
    properties?: Record<string, unknown>;
  }[];
}

export interface IpmaFeed {
  data?: {
    time?: string;
    lat?: string;
    lon?: string;
    depth?: number;
    magnitud?: string;
    obsRegion?: string;
    sismoId?: string;
  }[];
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return await res.json() as T;
}

export function parseUsgs(feed: UsgsFeed): Earthquake[] {
  return (feed.features ?? []).map(f => {
    const [lng = 0, lat = 0, depth = 0] = f.geometry?.coordinates ?? [];
    const p = f.properties ?? {};
    return {
      id: f.id,
      lat,
      lng,
      depth,
      magnitude: p.mag as number,
      place: p.place as string,
      time: p.time as number,
      url: p.url as string,
      tsunami: p.tsunami as number,
      type: p.type as string,
      felt: p.felt as number | null,
      alert: p.alert as string | null,
      source: 'USGS',
    };
  });
}

export function parseIpma(feed: IpmaFeed): Earthquake[] {
  const quakes = new Map<string, Earthquake>();
  for (const e of feed.data ?? []) {
    // The times are UTC but carry no zone, which would be read as local time.
    const time = Date.parse(`${e.time}Z`);
    const lat = parseFloat(e.lat ?? '');
    const lng = parseFloat(e.lon ?? '');
    // -99 stands for a magnitude that has not been worked out.
    const magnitude = parseFloat(e.magnitud ?? '');
    if (![time, lat, lng, magnitude].every(Number.isFinite) || magnitude < IPMA_MIN_MAGNITUDE) continue;
    // `sismoId` is nearly always empty.
    const id = `ipma-${e.sismoId?.trim() || `${time}-${lat}-${lng}`}`;
    quakes.set(id, {
      id,
      lat,
      lng,
      ...(typeof e.depth === 'number' && e.depth >= 0 ? { depth: e.depth } : { depth: 0, depthUnknown: true as const }),
      magnitude,
      place: e.obsRegion?.trim() || 'Portugal region',
      time,
      url: IPMA_PAGE,
      source: 'IPMA',
    });
  }
  return [...quakes.values()];
}

function distanceKm(a: Earthquake, b: Earthquake): number {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** One list, newest first. A quake that both agencies report is kept once, as USGS has it. */
export function mergeQuakes(usgs: Earthquake[], ipma: Earthquake[], now = Date.now()): Earthquake[] {
  const extra = ipma.filter(q => now - q.time <= IPMA_WINDOW_MS
    && !usgs.some(u => Math.abs(u.time - q.time) <= SAME_QUAKE_MS && distanceKm(u, q) <= SAME_QUAKE_KM));
  return [...usgs, ...extra].sort((a, b) => b.time - a.time);
}

const usgsQuakes = sharedJson('earthquakes-usgs-v1', 60, async () => parseUsgs(await getJson<UsgsFeed>(USGS_URL)));
const ipmaQuakes = IPMA_AREAS.map(area =>
  sharedJson(`earthquakes-ipma-${area}-v1`, 300, async () => parseIpma(await getJson<IpmaFeed>(`${IPMA_URL}/${area}.json`))));

export interface QuakeResult {
  earthquakes: Earthquake[];
  /** A source is missing from the list. */
  partial: boolean;
  /** The missing source was only slow, and will be ready shortly. */
  late: boolean;
  /** No source answered. */
  failed: boolean;
}

/** No source holds up another: whatever is not ready within `budgetMs` is left out. */
export async function loadEarthquakes(budgetMs: number): Promise<QuakeResult> {
  let late = false;
  let failures = 0;

  const inTime = async (name: string, load: () => Promise<Earthquake[]>): Promise<Earthquake[]> => {
    try {
      const quakes = await withinBudget(load(), budgetMs);
      if (quakes !== LATE) return quakes;
      late = true;
    } catch (error) {
      failures++;
      console.warn(`Earthquakes: ${name} failed:`, error instanceof Error ? error.message : error);
    }
    return [];
  };

  const [usgs, ...ipma] = await Promise.all([
    inTime('USGS', usgsQuakes),
    ...ipmaQuakes.map((load, i) => inTime(`IPMA area ${IPMA_AREAS[i]}`, load)),
  ]);

  return {
    earthquakes: mergeQuakes(usgs, ipma.flat()),
    partial: late || failures > 0,
    late,
    failed: failures === 1 + IPMA_AREAS.length,
  };
}
