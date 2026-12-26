
import { NextResponse } from 'next/server';
import { cached } from '@/lib/cacheHeaders';
import { LATE, withinBudget } from '@/lib/budget';
import { sharedJson } from '@/lib/sharedCache';

export const maxDuration = 60;

// 32 regions covering every major aviation corridor at 250 nm radius.
// Focused on high-density airspace: US domestic, North Atlantic, Europe,
// Middle East hub, India, East Asia, SE Asia, Australia, South America.
const REGIONS = [
  // The first burst: the busiest skies, spread over the map
  { lat: 41.0,  lon: -74.0 }, // Northeast (NYC/Boston/DC)
  { lat: 51.5,  lon:  -1.0 }, // UK / Ireland
  { lat: 50.0,  lon:  15.0 }, // Central Europe
  { lat: 42.0,  lon: -88.0 }, // Midwest (Chicago)
  { lat: 25.0,  lon:  45.0 }, // Arabian Gulf (Dubai/Riyadh)
  { lat: 22.0,  lon:  78.0 }, // India
  { lat: 33.0,  lon: -84.0 }, // Southeast (Atlanta)
  { lat: 47.0,  lon:   2.0 }, // France / Alps
  // Then the rest, west to east
  { lat: 39.8,  lon: -98.5 }, // Central US
  { lat: 30.0,  lon: -97.0 }, // Texas (Dallas/Houston)
  { lat: 47.0,  lon:-122.0 }, // Pacific Northwest (Seattle)
  { lat: 34.0,  lon:-118.0 }, // SoCal (LA)
  { lat: 45.0,  lon: -73.0 }, // Canada East (Montreal/Toronto)
  { lat: 49.0,  lon: -97.0 }, // Canada Prairies
  { lat: 40.0,  lon:  -4.0 }, // Iberia
  { lat: 42.0,  lon:  13.0 }, // Italy / Adriatic
  { lat: 60.0,  lon:  15.0 }, // Scandinavia
  { lat: 52.0,  lon:  22.0 }, // Poland / Belarus
  { lat: 57.5,  lon:  25.0 }, // Baltics
  { lat: 43.0,  lon:  25.0 }, // Balkans
  { lat: 39.0,  lon:  35.0 }, // Turkey / Aegean
  { lat: 35.0,  lon: 105.0 }, // China
  { lat: 35.0,  lon: 136.0 }, // Japan
  { lat: 37.0,  lon: 127.0 }, // Korea
  { lat: 13.0,  lon: 100.0 }, // SE Asia (Bangkok)
  { lat:  1.0,  lon: 104.0 }, // Singapore / Malacca Strait
  { lat:-25.0,  lon: 133.0 }, // Central Australia
  { lat:-33.0,  lon: 151.0 }, // Eastern Australia (Sydney)
  { lat:  0.0,  lon:  20.0 }, // Central Africa
  { lat:-26.0,  lon:  28.0 }, // South Africa
  { lat:-15.0,  lon: -60.0 }, // Brazil Central
  { lat:-23.0,  lon: -46.0 }, // São Paulo / Rio
];

const HELI_TYPES = new Set([
  'R22','R44','R66','B06','B06T','B204','B205','B206','B212','B222','B230',
  'B407','B412','B427','B429','B430','B505','B525',
  'AS32','AS35','AS50','AS55','AS65',
  'EC20','EC25','EC30','EC35','EC45','EC55','EC75',
  'H125','H130','H135','H145','H155','H160','H175','H215','H225',
  'S55','S58','S61','S64','S70','S76','S92',
  'A109','A119','A139','A169','A189','AW09',
  'MD52','MD60','MDHI','MD90','NOTR',
  'B47G','HUEY','GAMA','CABR','EXE',
]);

const PRIVATE_JET_TYPES = new Set([
  'G150','G200','G280','GLEX','G500','G550','G600','G650','G700',
  'GLF2','GLF3','GLF4','GLF5','GLF6','GL5T','GL7T','GV','GIV',
  'CL30','CL35','CL60','BD70','BD10',
  'C25A','C25B','C25C','C500','C510','C525','C550','C560','C56X','C680','C700','C750',
  'E35L','E50P','E55P','E545','E550',
  'FA50','FA7X','FA8X','F900','F2TH',
  'LJ35','LJ40','LJ45','LJ60','LJ70','LJ75',
  'PC12','PC24','TBM7','TBM8','TBM9',
  'PRM1','SF50','EA50','VLJ',
]);

const MILITARY_INDICATORS = new Set([
  'C17','C5M','C130','C30J','KC10','KC46','KC35','E3CF','E3TF','E8A',
  'B1B','B2','B52','F16','F15','F18','F22','F35','A10','F117',
  'RC135','E6B','P8A','P3','MQ9','RQ4','U2','EP3','RC12',
  'V22','CH47','UH60','AH64','AH1Z','MV22',
  'EUFI','RFAL','TORD','TYP','GR4',
]);

// Airliner and regional types, hoisted out of the classifier condition it used
// to sit inside. A typed airliner stays commercial whatever its callsign says.
const AIRLINER_TYPES = new Set([
  'A319','A320','A321','A332','A333','A339','A343','A359','A388',
  'B737','B738','B739','B38M','B39M','B752','B753','B763','B764',
  'B772','B77L','B77W','B788','B789','B78X',
  'E170','E175','E190','E195','CRJ7','CRJ9','AT43','AT72','DH8D',
]);

// Fractional-ownership and charter operators file under a 3-letter ICAO
// designator exactly like an airline, so AIRLINE_CODE_RE matches them and they
// would otherwise be counted as commercial traffic.
const BIZJET_OPERATORS = new Set([
  'EJA','EJM','NJE','LXJ','FJO','VJT','XOJ','JTL','WUP','GAJ','DPJ','CLY','TWY',
]);

const AIRLINE_CODE_RE = /^([A-Z]{3})\d/;

// A callsign that is not an airline designator + flight number is a
// registration: what general-aviation aircraft broadcast once the hyphen is
// stripped — DMMKG (D-MMKG), HBYKO (HB-YKO), OEDLH (OE-DLH), N425RS, CGABC.
const CALLSIGN_RE = /^[A-Z0-9]{3,8}$/;

// Business jets cruise in the mid-thirties at transonic speed; nothing flying
// under a civil registration reaches FL280 at 300 kt without turbofans. This is
// the only bizjet/piston discriminator available for OpenSky aircraft, which
// carry no aircraft type at all.
const JET_CRUISE_ALT_M = 8500;
const JET_CRUISE_KTS = 300;

// Both regional feeds are keyless and return the same ADSBexchange-v2 shape, so
// classifyFlight() works on either unchanged. They fail quietly (a 200 with no
// aircraft looks like quiet airspace), so per-feed counts are in the response.
//   adsb.fi   1 request a second. Its v3 path returns the list as `ac`; on v2
//             the same query names it `aircraft`, which once read as "empty".
//   adsb.lol  500 requests a day per address without a key.
// adsb.fi serves /mil but returns 400 for /ladd, /pia and /squawk/{code}.
type RegionalProvider = 'adsb.fi' | 'adsb.lol';
type Provider = RegionalProvider | 'opensky';
const ADSBFI_MIL = 'https://opendata.adsb.fi/api/v2/mil';
const REGION_FEEDS: Record<RegionalProvider, string> = {
  'adsb.fi': 'https://opendata.adsb.fi/api/v3',
  'adsb.lol': 'https://api.adsb.lol/v2',
};
const ADSB_MAX_DIST = 250; // nm — hard cap both providers enforce
const BURST_SIZE = 8; // requests to adsb.lol at a time
const REGION_GAP_MS = 1100;
const REGION_RETRY_MS = 4000;
const REGION_MAX_FAILURES = 3; // in a row

const HEADERS = { 'User-Agent': 'WorldOSView (+https://osint.shez.app)' };

class HttpError extends Error {}

async function fetchJson(url: string, timeoutMs: number, headers: Record<string, string> = {}): Promise<any> {
  const res = await fetch(url, {
    headers: { ...HEADERS, ...headers },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    await res.body?.cancel(); // frees the connection
    throw new HttpError(`HTTP ${res.status}`);
  }
  return res.json();
}

/** Only what classifyFlight() reads: the full records do not fit a cache entry. */
const slim = (a: any, source_provider: RegionalProvider) => ({
  hex: a.hex, flight: a.flight, r: a.r, t: a.t, lat: a.lat, lon: a.lon, alt_baro: a.alt_baro,
  gs: a.gs, track: a.track, squawk: a.squawk, dbFlags: a.dbFlags, nac_p: a.nac_p, source_provider,
});

function classifyFlight(f: any) {
  const modelUpper = (f.t || '').toUpperCase();
  const flightStr = (f.flight || '').trim().toUpperCase();
  const dbFlags = (f.dbFlags || 0);

  if (modelUpper === 'TWR') return null;

  const lat = f.lat;
  const lon = f.lon;
  if (lat == null || lon == null) return null;

  const callsign = flightStr || f.hex || 'UNKNOWN';
  const altRaw = f.alt_baro;
  const altMeters = typeof altRaw === 'number' ? altRaw * 0.3048 : 0;
  const speedKnots = typeof f.gs === 'number' ? Math.round(f.gs * 10) / 10 : null;
  const heading = f.track || 0;
  const isHeli = HELI_TYPES.has(modelUpper) || f.category_os === 8;
  const isGrounded = altRaw === 'ground' || (typeof altRaw === 'number' && altRaw < 100);

  const isOsMilitary = f.category_os === 14;
  const isOsHighPerf = f.category_os === 7;
  const isOsLight = f.category_os === 2;
  // Large / high-vortex large / heavy — airline or cargo metal by weight alone.
  const isOsHeavy = f.category_os === 4 || f.category_os === 5 || f.category_os === 6;

  const airlineMatch = AIRLINE_CODE_RE.exec(callsign);
  const airlineCode = airlineMatch ? airlineMatch[1] : '';

  // OpenSky supplies no aircraft type, and its ADS-B emitter category is
  // "no information" for ~96% of aircraft even with extended=1 (measured live:
  // 597 of 620 over central Europe). Every type-based test below therefore only
  // fires on the regional feeds, which is what left all OpenSky traffic in the
  // commercial bucket. The callsign is the field OpenSky always fills, so the
  // airline-designator test is what carries the split for the bulk of the map.
  const isGaCallsign = !airlineCode && CALLSIGN_RE.test(flightStr);
  const cruisesLikeAJet =
    altMeters > JET_CRUISE_ALT_M && (speedKnots ?? 0) > JET_CRUISE_KTS;

  let category: 'commercial' | 'private' | 'jet' | 'military' = 'commercial';
  if (isOsMilitary || dbFlags & 1 || MILITARY_INDICATORS.has(modelUpper) || (f.flight || '').match(/^(RCH|KING|DUKE|EVAC|JAKE|REACH|CONVOY)\d/i)) {
    category = 'military';
  } else if (AIRLINER_TYPES.has(modelUpper) || isOsHeavy) {
    category = 'commercial';
  } else if (
    BIZJET_OPERATORS.has(airlineCode) ||
    PRIVATE_JET_TYPES.has(modelUpper) ||
    isOsHighPerf ||
    (isGaCallsign && cruisesLikeAJet)
  ) {
    category = 'jet';
  } else if (isGaCallsign || isOsLight) {
    category = 'private';
  }

  return {
    callsign,
    lat: Math.round(lat * 100000) / 100000,
    lng: Math.round(lon * 100000) / 100000,
    alt: Math.round(altMeters),
    heading: Math.round(heading),
    speed_knots: speedKnots,
    model: f.t || 'Unknown',
    icao24: f.hex || '',
    registration: f.r || 'N/A',
    squawk: f.squawk || '',
    airline_code: airlineCode,
    source_provider: (f.source_provider || 'opensky') as Provider,
    aircraft_category: isHeli ? 'heli' : 'plane',
    category,
    grounded: isGrounded,
    nac_p: f.nac_p,
    type: 'flight',
  };
}

let cachedData: any = null;
let lastFetchTime = 0;
// 90s TTL keeps us well within the authenticated OpenSky budget (4000 credits/day,
// 4 credits/call = 1000 calls/day ≈ one per 86s). The old 45s TTL at ~1920 calls/day
// was what got the VPS IP rate-limited on the anonymous pool.
const CACHE_TTL = 90000;

/** A provider that needs longer joins the next answer instead of delaying this one. */
const PROVIDER_BUDGET_MS = 800;
// Together under a second, for a visitor who arrives when nothing is stored.
const OPENSKY_BUDGET_MS = 300;
const REGIONAL_BUDGET_MS = 150;
const BURST_BUDGET_MS = 450;

// OpenSky's budget is per day, not per request, so it needs its own interval
// separate from the response cache above. Authenticated it is 4000 credits/day
// and an unbounded /states/all costs 4, which is the 90s the TTL was built for.
// Anonymous it is only 400 credits/day — 100 calls, one per ~864s — so polling
// it on the same 90s TTL burns the whole day's budget in about half an hour,
// after which every call 429s and the route sits permanently in the cooldown
// branch below. That is what emptied the map: no credentials were configured,
// so the budget was gone and the feeds it fell back to were the dead ones above.
const hasOpenSkyCreds = () =>
  Boolean(process.env.OPENSKY_CLIENT_ID && process.env.OPENSKY_CLIENT_SECRET);
const OPENSKY_INTERVAL_S = hasOpenSkyCreds() ? 90 : 900;

// The last OpenSky answer is shared between server instances and reused between
// calls. Rebuilding the payload from adsb.fi alone in between would swing the
// map between ~10K aircraft and a few hundred every 90s, and every cold
// instance would spend quota of its own. Only the aircraft's age varies, which
// providers.opensky_age_s reports.
interface Snapshot { aircraft: any[]; time: number; error?: string }
const NO_SNAPSHOT: Snapshot = { aircraft: [], time: 0 };

/** Past this an aircraft is too far from where it was reported to be drawn. */
const SNAPSHOT_MAX_AGE = 30 * 60 * 1000;

let lastGoodOpenSky = NO_SNAPSHOT;
let fetchPromise: Promise<{ total: number; partial: boolean }> | null = null;

// OpenSky OAuth2 — optional. An account has its own 4000 credits/day instead of
// the 400 that everyone on one address shares. OpenSky also says it may block
// cloud providers outright; nothing it publishes says an account lifts that.
let osToken: string | null = null;
let osTokenExpiry = 0;

async function getOpenSkyToken(): Promise<string | null> {
  const id = process.env.OPENSKY_CLIENT_ID;
  const secret = process.env.OPENSKY_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (osToken && Date.now() < osTokenExpiry) return osToken;
  try {
    const res = await fetch(
      'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) { console.warn('[OSIRIS] OpenSky token failed:', res.status); return null; }
    const data = await res.json();
    if (!data.access_token) {
      console.warn('[OSIRIS] OpenSky token response missing access_token');
      return null;
    }
    osToken = data.access_token;
    osTokenExpiry = Date.now() + ((data.expires_in || 1800) - 60) * 1000;
    return osToken;
  } catch (e) {
    console.warn('[OSIRIS] OpenSky token error:', e);
    return null;
  }
}

/**
 * One OpenSky call. A failure is returned, not thrown, so that it is cached for
 * the same interval as a success: re-poking a limited or unreachable endpoint
 * on every request keeps the address throttled and makes every visitor wait
 * for the same timeout. The reason is kept and reported in the response.
 */
async function fetchOpenSky(): Promise<Snapshot> {
  let error: string;
  try {
    const token = await getOpenSkyToken();
    // extended=1 appends the ADS-B emitter category as an 18th field. Without
    // it the state vector is 17 long and s[17] below is silently undefined,
    // which is what made every category_os test in classifyFlight() dead.
    // It does not change the credit cost — that is set by the area queried.
    const data = await fetchJson('https://opensky-network.org/api/states/all?extended=1', 6000,
      token ? { Authorization: `Bearer ${token}` } : {});
    const states = data.states || [];
    if (states.length > 100) {
      lastGoodOpenSky = {
        time: Date.now(),
        aircraft: states.map((s: any[]) => ({
          hex: s[0],
          flight: s[1]?.trim(),
          lon: s[5],
          lat: s[6],
          alt_baro: typeof s[7] === 'number' ? s[7] * 3.28084 : null,
          gs: typeof s[9] === 'number' ? s[9] * 1.94384 : null,
          track: s[10],
          squawk: s[14],
          category_os: s[17],
        })),
      };
      return lastGoodOpenSky;
    }
    error = `only ${states.length} aircraft`;
  } catch (e) {
    // 429 is a spent quota; 401 is a rejected token.
    error = failureReason(e);
  }
  console.warn('[OSIRIS] OpenSky failed:', error);
  return { ...(isCurrent(lastGoodOpenSky) ? lastGoodOpenSky : NO_SNAPSHOT), error };
}

/** Short enough to publish: a status, a timeout, or that it could not connect. */
const failureReason = (e: unknown) =>
  e instanceof HttpError ? e.message
    : e instanceof Error && e.name === 'TimeoutError' ? 'timeout'
      : 'connection failed';

const isCurrent = (s: Snapshot) => Date.now() - s.time < SNAPSHOT_MAX_AGE;

const sharedOpenSky = sharedJson('opensky-states-v2', OPENSKY_INTERVAL_S, fetchOpenSky);

async function openSkySnapshot(): Promise<Snapshot> {
  const shared = await sharedOpenSky();
  const best = shared.time >= lastGoodOpenSky.time ? shared : lastGoodOpenSky;
  if (isCurrent(best)) return best;
  // After a quiet spell the shared copy can be hours old. It is worth one short
  // wait for real positions, but only if OpenSky was answering last time.
  return shared.time > 0 ? fetchOpenSky() : { ...NO_SNAPSHOT, error: shared.error };
}

// The regional feeds, used only when OpenSky gives nothing. adsb.fi works through
// the regions one a second, which takes about 40s behind the response. That is
// enough for a refresh, when visitors still get the previous copy. With nothing to
// show, adsb.lol is asked for many regions at once and the map fills in a second
// or two. It is kept for that because its limit is per day.
const SWEEP_INTERVAL_S = 10 * 60;
let lastGoodRegional = NO_SNAPSHOT;
let arriving: any[] = [];
let visitorWaiting = false;
let startBurst: (() => Promise<unknown>) | null = null;

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function sweepRegions(): Promise<Snapshot> {
  const queue = [...REGIONS];
  const found: any[] = [];
  arriving = found;

  /** Resolves to the error, after leaving the region for the other feed. */
  const ask = async (provider: RegionalProvider, region: typeof REGIONS[number]): Promise<unknown> => {
    try {
      const data = await fetchJson(
        `${REGION_FEEDS[provider]}/lat/${region.lat}/lon/${region.lon}/dist/${ADSB_MAX_DIST}`, 5000);
      found.push(...(data.ac || []).map((a: any) => slim(a, provider)));
      return null;
    } catch (e) {
      queue.push(region);
      console.warn(`[OSIRIS] ${provider} region failed:`, failureReason(e));
      return e;
    }
  };

  /** Resolves to whether adsb.fi is still usable once it has nothing left to do. */
  const paced = async (): Promise<boolean> => {
    for (let failures = 0; ;) {
      await sleep(REGION_GAP_MS); // first too: /mil has just used this second's request
      const region = queue.pop();
      if (!region) return true;
      const error = await ask('adsb.fi', region);
      if (!error) { failures = 0; continue; }
      // A 429 only means too soon; any other status is a refusal.
      if (error instanceof HttpError && error.message !== 'HTTP 429') return false;
      if (++failures === REGION_MAX_FAILURES) return false;
      await sleep(REGION_RETRY_MS);
    }
  };

  let burst: Promise<unknown> | null = null;
  startBurst = () => burst ??= Promise.all(Array.from({ length: BURST_SIZE }, async () => {
    for (let region = queue.shift(); region; region = queue.shift()) {
      if (await ask('adsb.lol', region)) return; // its 429 lasts for the day
    }
  }));
  if (visitorWaiting) void startBurst();

  const usable = await paced();
  await startBurst(); // for what adsb.fi refused
  if (usable && queue.length > 0) await paced();
  startBurst = null;
  visitorWaiting = false;

  if (found.length > 0) {
    const aircraft: any[] = [];
    ingestAc(found, aircraft, new Set()); // neighbouring regions overlap
    lastGoodRegional = { aircraft, time: Date.now() };
  }
  arriving = [];
  // A failed sweep is kept for the interval too, as with OpenSky.
  return isCurrent(lastGoodRegional) ? lastGoodRegional : NO_SNAPSHOT;
}

const sharedRegional = sharedJson('flights-regional-v1', SWEEP_INTERVAL_S, sweepRegions);

async function regionalSnapshot(): Promise<Snapshot & { loading: boolean }> {
  // A stored copy arrives well within this; a new sweep never does.
  const shared = await withinBudget(sharedRegional(), REGIONAL_BUDGET_MS);
  const stored = shared === LATE || shared.time < lastGoodRegional.time ? lastGoodRegional : shared;
  if (isCurrent(stored)) return { ...stored, loading: false };
  // Either the first sweep is running, or an outdated copy is being replaced.
  const loading = shared === LATE || shared.time > 0;
  if (loading) {
    visitorWaiting = true;
    await withinBudget(startBurst?.() ?? sleep(BURST_BUDGET_MS), BURST_BUDGET_MS);
  }
  return { aircraft: [...arriving], time: 0, loading };
}

/** A sparse map is a provider problem: cache it only long enough to recover. */
const flightCache = (data: { total: number; partial?: boolean }) => data.partial
  ? { headers: { 'Cache-Control': 'no-store' } } // the client asks again for the rest
  : cached(data.total < 100 ? 'thin' : 'positions');

function ingestAc(raw: any[], into: any[], seen: Set<string>, provider?: Provider) {
  for (const ac of raw) {
    const hex = (ac.hex || '').toLowerCase().trim();
    if (hex && !seen.has(hex)) {
      seen.add(hex);
      into.push(provider ? { ...ac, source_provider: provider } : ac);
    }
  }
}

// Kept for a minute: clients that are waiting for a regional sweep ask every few
// seconds, and each of these would take a turn from it at adsb.fi.
let military: { aircraft: unknown[]; time: number } = { aircraft: [], time: 0 };

async function fetchMilitary(): Promise<unknown[]> {
  if (Date.now() - military.time > 60_000) {
    military = { aircraft: (await fetchJson(ADSBFI_MIL, 4000)).ac || [], time: Date.now() };
  }
  return military.aircraft;
}

export async function GET() {
  const now = Date.now();

  if (cachedData && now - lastFetchTime < CACHE_TTL) {
    return NextResponse.json(cachedData, flightCache(cachedData));
  }

  if (fetchPromise) {
    try {
      const data = await fetchPromise;
      return NextResponse.json(data, flightCache(data));
    } catch {
      return NextResponse.json({ error: 'Failed to fetch flight data' }, { status: 500 });
    }
  }

  const JAMMING_NACAP_THRESHOLD = 4;

  fetchPromise = (async () => {
    const allRaw: any[] = [];
    const seenHex = new Set<string>();
    let source: string;

    // ── Phase 1 + 2 in parallel: global military feed AND OpenSky simultaneously ──
    // Running them together keeps total wall-clock time to max(mil_feed, opensky)
    // instead of sum. The military feed runs every cycle regardless of OpenSky
    // status and is always current, so military traffic stays live even while an
    // anonymous OpenSky snapshot is waiting out its interval.
    const [milRes, osRes] = await Promise.allSettled([
      withinBudget(fetchMilitary(), PROVIDER_BUDGET_MS),
      withinBudget(openSkySnapshot(), OPENSKY_BUDGET_MS),
    ]);
    let partial = milRes.status === 'fulfilled' && milRes.value === LATE;

    if (milRes.status === 'rejected') {
      console.warn('[OSIRIS] adsb.fi mil feed failed:', milRes.reason);
    } else if (milRes.value !== LATE) {
      ingestAc(milRes.value, allRaw, seenHex, 'adsb.fi');
    }
    const milCount = allRaw.length;

    const openSky = osRes.status === 'fulfilled' && osRes.value !== LATE ? osRes.value : NO_SNAPSHOT;
    ingestAc(openSky.aircraft, allRaw, seenHex, 'opensky');
    const openSkyWorked = openSky.aircraft.length > 0;

    const regionalFrom = allRaw.length;
    let regionalTime = 0;
    if (!openSkyWorked) {
      source = 'regional';
      // Not worth waiting to see whether OpenSky answers: from Vercel it takes
      // six seconds to time out. If it does answer, a later request uses it.
      const regional = await regionalSnapshot();
      ingestAc(regional.aircraft, allRaw, seenHex);
      regionalTime = regional.time;
      partial ||= regional.loading;

      if (allRaw.length === 0 && !partial) {
        console.error(
          '[OSIRIS] every flight provider returned zero aircraft — ' +
          'OpenSky: ' + (openSky.error ?? 'no reason given')
        );
      }
    } else {
      source = hasOpenSkyCreds() ? 'opensky-auth' : 'opensky-anon';
    }

    const regionalCount = (provider: RegionalProvider) =>
      allRaw.slice(regionalFrom).filter(a => a.source_provider === provider).length;
    const ageSeconds = (time: number) => time ? Math.round((Date.now() - time) / 1000) : null;

    // ── Classify ──────────────────────────────────────────────────────────────
    const commercial: any[] = [];
    const privateFl: any[] = [];
    const jets: any[] = [];
    const military: any[] = [];
    const gpsJamming: any[] = [];

    for (const raw of allRaw) {
      const flight = classifyFlight(raw);
      if (!flight) continue;

      if (typeof flight.nac_p === 'number' && flight.nac_p <= JAMMING_NACAP_THRESHOLD && !flight.grounded) {
        gpsJamming.push({ lat: flight.lat, lng: flight.lng, nac_p: flight.nac_p, callsign: flight.callsign });
      }

      switch (flight.category) {
        case 'military': military.push(flight); break;
        case 'jet':      jets.push(flight);     break;
        case 'private':  privateFl.push(flight); break;
        default:         commercial.push(flight);
      }
    }

    return {
      commercial_flights: commercial,
      private_flights:    privateFl,
      private_jets:       jets,
      military_flights:   military,
      gps_jamming:        aggregateJamming(gpsJamming, JAMMING_NACAP_THRESHOLD),
      total:              allRaw.length,
      source,
      // Per-feed counts so a provider that starts answering 200 with no aircraft
      // is visible in the payload rather than silently emptying the map.
      providers: {
        adsbfi_mil:       milCount,
        adsbfi_regional:  openSkyWorked ? 0 : regionalCount('adsb.fi'),
        adsblol_regional: openSkyWorked ? 0 : regionalCount('adsb.lol'),
        regional_age_s:   ageSeconds(regionalTime),
        opensky:          openSky.aircraft.length,
        opensky_auth:     hasOpenSkyCreds(),
        opensky_age_s:    ageSeconds(openSky.time),
        opensky_error:    openSky.error ?? null,
      },
      timestamp:          new Date().toISOString(),
      partial,
    };
  })();

  try {
    const data = await fetchPromise;
    cachedData = data;
    // An answer that a late provider is missing from is replaced at once.
    lastFetchTime = data.partial ? 0 : Date.now();
    fetchPromise = null;
    return NextResponse.json(data, flightCache(data));
  } catch (error) {
    console.error('[OSIRIS] Flight fetch error:', error);
    fetchPromise = null;
    // Stale-cache fallback: return last known good data instead of blank map
    if (cachedData) {
      console.warn('[OSIRIS] Returning stale flight cache as fallback');
      return NextResponse.json({ ...cachedData, source: (cachedData.source || 'unknown') + '+stale' }, {
        headers: { 'Cache-Control': 'no-store, max-age=0' },
      });
    }
    return NextResponse.json({ error: 'Failed to fetch flight data' }, { status: 500 });
  }
}

function aggregateJamming(points: any[], threshold: number) {
  if (points.length === 0) return [];
  const grid = new Map<string, { lat: number; lng: number; count: number; total_nac_p: number }>();
  const GRID_SIZE = 2;

  for (const p of points) {
    const gLat = Math.floor(p.lat / GRID_SIZE) * GRID_SIZE;
    const gLng = Math.floor(p.lng / GRID_SIZE) * GRID_SIZE;
    const key = `${gLat},${gLng}`;
    if (!grid.has(key)) grid.set(key, { lat: gLat + GRID_SIZE / 2, lng: gLng + GRID_SIZE / 2, count: 0, total_nac_p: 0 });
    const cell = grid.get(key)!;
    cell.count++;
    cell.total_nac_p += p.nac_p;
  }

  return Array.from(grid.values())
    .filter(z => z.count >= 3)
    .map(z => ({
      lat: z.lat,
      lng: z.lng,
      severity: Math.round((1 - (z.total_nac_p / z.count) / threshold) * 100),
      count: z.count,
    }));
}
