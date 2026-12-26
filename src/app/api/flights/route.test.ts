import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', async original => ({ ...await original<object>(), after: vi.fn() }));

const military = { ac: [{ hex: 'ae0001', flight: 'RCH1', lat: 50, lon: 5, alt_baro: 30000, gs: 400, track: 90, dbFlags: 1 }] };
const state = (i: number) => [`a${i}`, `TST${i}`, 'x', 0, 0, i % 180, i % 80, 9000, false, 200, 90, 0, null, 9000, '1200', false, 0, 3];
const never = () => new Promise<Response>(() => {});

type Feed = (url: string) => Response | Promise<Response>;
const requests: { url: string; headers: Record<string, string> }[] = [];

/** Answers each provider's URLs; the military feed always works. */
function providers(feeds: { opensky: Feed; adsbfi?: Feed; adsblol?: Feed }) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: { headers: Record<string, string> }) => {
    requests.push({ url, headers: init.headers });
    if (url.includes('opensky-network.org')) return feeds.opensky(url);
    if (url.endsWith('/mil')) return Response.json(military);
    return (url.includes('adsb.fi') ? feeds.adsbfi ?? never : feeds.adsblol ?? never)(url);
  }));
}

/** One airliner per region, named after the place it was asked for. */
const region: Feed = url => {
  const [, lat, lon] = /lat\/(.+)\/lon\/(.+)\/dist/.exec(url)!;
  return Response.json({ ac: [{ hex: `${lat}:${lon}`, flight: 'BAW12', t: 'A320', lat: +lat, lon: +lon, alt_baro: 30000 }] });
};
const refused: Feed = () => new Response('no', { status: 403 });

beforeEach(() => {
  vi.resetModules();
  requests.length = 0;
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Asks once to start the sweep, lets it run, and asks again. */
async function answersAroundSweep() {
  vi.useFakeTimers();
  const { GET } = await import('./route');
  const ask = async () => {
    const pending = GET();
    await vi.advanceTimersByTimeAsync(1000);
    const res = await pending;
    return { body: await res.json(), cache: res.headers.get('Cache-Control') };
  };
  const first = await ask();
  await vi.advanceTimersByTimeAsync(60_000);
  return { first, second: await ask() };
}

describe('GET /api/flights', () => {
  it('serves the OpenSky snapshot and lets the CDN keep it', async () => {
    providers({ opensky: () => Response.json({ states: Array.from({ length: 150 }, (_, i) => state(i + 1)) }) });
    const { GET } = await import('./route');
    const res = await GET();
    expect((await res.json()).total).toBeGreaterThan(100);
    expect(res.headers.get('Cache-Control')).toBe('public, s-maxage=30, stale-while-revalidate=300');
    expect(requests.some(r => r.url.includes('/dist/'))).toBe(false);
  });

  it('fills the map at once for a visitor when nothing is stored', async () => {
    providers({ opensky: refused, adsbfi: region, adsblol: region });
    const { first, second } = await answersAroundSweep();

    expect(first.body.partial).toBe(true);
    expect(first.cache).toBe('no-store');
    expect(first.body.total).toBe(33);
    expect(second.body).toMatchObject({ partial: false, source: 'regional', total: 33 });
    expect(second.body.commercial_flights).toHaveLength(32);
    expect(second.body.providers.opensky_error).toBe('HTTP 403');
    expect(second.body.providers.adsblol_regional).toBe(32);
  });

  it('starts the regional feeds without waiting for OpenSky to time out', async () => {
    providers({ opensky: never, adsbfi: never, adsblol: region });
    const { first } = await answersAroundSweep();
    expect(first.body.total).toBe(33);
  });

  it('refreshes from adsb.fi alone, which has no daily limit', async () => {
    providers({ opensky: refused, adsbfi: region, adsblol: region });
    await answersAroundSweep();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    requests.length = 0;
    // The mocked shared cache reloads on every read, as an expired entry would.
    const { GET } = await import('./route');
    const pending = GET();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await (await pending).json()).toMatchObject({ total: 33, partial: false });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(requests.filter(r => r.url.includes('adsb.fi') && r.url.includes('/dist/'))).toHaveLength(32);
    expect(requests.some(r => r.url.includes('adsb.lol'))).toBe(false);
  });

  it('lets one regional feed cover for the other', async () => {
    providers({ opensky: refused, adsbfi: refused, adsblol: region });
    const { second } = await answersAroundSweep();
    expect(second.body.providers).toMatchObject({ adsbfi_regional: 0, adsblol_regional: 32 });
    // One refusal is enough: the feed is not asked for the other regions.
    expect(requests.filter(r => r.url.includes('adsb.fi') && r.url.includes('/dist/')).length).toBeLessThanOrEqual(2);
  });

  it('keeps a feed that only asked for a pause', async () => {
    let asked = 0;
    providers({ opensky: refused, adsbfi: url => asked++ ? region(url) : new Response('', { status: 429 }), adsblol: refused });
    const { second } = await answersAroundSweep();
    expect(second.body.total).toBe(33);
    expect(second.body.providers.adsbfi_regional).toBeGreaterThan(5);
  });

  it('says who is asking and never invents an address', async () => {
    providers({ opensky: refused, adsbfi: region, adsblol: region });
    await answersAroundSweep();
    for (const { headers } of requests) {
      expect(headers['User-Agent']).toContain('WorldOSView');
      expect(Object.keys(headers).join()).not.toMatch(/forwarded|real-ip/i);
    }
  });

  it('does not wait for a slow OpenSky, and has it on a later request', async () => {
    const states = Array.from({ length: 150 }, (_, i) => state(i + 1));
    let wait = 1100;
    providers({ opensky: async () => {
      await new Promise(resolve => setTimeout(resolve, wait));
      return Response.json({ states });
    } });
    const { GET } = await import('./route');
    const started = Date.now();
    const res = await GET();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await res.json()).toMatchObject({ total: 1, partial: true });
    await new Promise(resolve => setTimeout(resolve, 400));
    wait = 0;
    expect((await (await GET()).json()).total).toBeGreaterThan(100);
  });
});
