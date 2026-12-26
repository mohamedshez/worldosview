import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', async original => ({ ...await original<object>(), after: vi.fn() }));

const csv = 'latitude,longitude,bright_ti4,confidence,acq_date,acq_time,frp\n10.12345,20.5,330,high,2026-12-26,0100,12.5';
const volcanoes = { events: [{ title: 'Etna', geometry: [{ coordinates: [15, 37.7], date: '2026-12-25T00:00:00Z' }] }] };
const never = () => new Promise<Response>(() => {});

/** A fresh module each time, so no load is shared between tests. */
async function get({ firms = async () => new Response(csv), eonet = async () => Response.json(volcanoes) }: {
  firms?: () => Promise<Response>; eonet?: () => Promise<Response>;
} = {}) {
  vi.stubGlobal('fetch', vi.fn((url: string) => (url.includes('eonet') ? eonet() : firms())));
  const { GET } = await import('./route');
  return GET();
}

describe('GET /api/fires', () => {
  beforeEach(() => { vi.resetModules(); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it('puts fires and volcanoes together', async () => {
    const res = await get();
    const body = await res.json();
    expect(body).toMatchObject({ total: 2, partial: false, source: 'NASA-FIRMS (NOAA-20)' });
    expect(body.fires[0]).toMatchObject({ lat: 10.123, lng: 20.5, type: 'fire' });
    expect(body.fires[1]).toMatchObject({ lat: 37.7, title: '[VOLCANO] Etna', type: 'volcano' });
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=600');
  });

  it('answers within a second when FIRMS is slow, and lets nothing keep that', async () => {
    const started = Date.now();
    const res = await get({ firms: never });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await res.json()).toMatchObject({ total: 1, partial: true, source: 'NASA-EONET' });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('keeps an answer a source failed for only briefly', async () => {
    const res = await get({ eonet: async () => new Response('', { status: 503 }) });
    expect(await res.json()).toMatchObject({ total: 1, partial: true });
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=15');
  });

  it('falls back to the second satellite', async () => {
    let calls = 0;
    const res = await get({ firms: async () => (++calls === 1 ? new Response('', { status: 500 }) : new Response(csv)) });
    expect(await res.json()).toMatchObject({ partial: false, source: 'NASA-FIRMS (NOAA-21)' });
  });

  it('skips a satellite whose file has a header but no fires', async () => {
    let calls = 0;
    const res = await get({ firms: async () => new Response(++calls < 3 ? csv.split('\n')[0] : csv) });
    expect(await res.json()).toMatchObject({ total: 2, partial: false, source: 'NASA-FIRMS (MODIS)' });
  });
});
