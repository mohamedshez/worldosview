import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', async original => ({ ...await original<object>(), after: vi.fn() }));
const stealthFetch = vi.hoisted(() => vi.fn());
vi.mock('@/lib/stealthFetch', () => ({ stealthFetch }));

const military = { ac: [{ hex: 'ae0001', flight: 'RCH1', lat: 50, lon: 5, alt_baro: 30000, gs: 400, track: 90, dbFlags: 1 }] };
const state = (i: number) => [`a${i}`, `TST${i}`, 'x', 0, 0, i % 180, i % 80, 9000, false, 200, 90, 0, null, 9000, '1200', false, 0, 3];

beforeEach(() => {
  vi.resetModules();
  stealthFetch.mockReset();
});

describe('GET /api/flights', () => {
  it('answers without waiting for the regional sweep when OpenSky is down', async () => {
    stealthFetch.mockImplementation(async (url: string) => {
      if (url.includes('opensky')) throw new Error('timeout');
      if (url.endsWith('/mil')) return Response.json(military);
      return new Promise(() => {}); // a region that never answers
    });
    const { GET } = await import('./route');
    const res = await GET();
    expect((await res.json()).total).toBe(1);
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=15');
  });

  it('serves the OpenSky snapshot and lets the CDN keep it', async () => {
    stealthFetch.mockImplementation(async (url: string) => url.includes('opensky')
      ? Response.json({ states: Array.from({ length: 150 }, (_, i) => state(i + 1)) })
      : Response.json(military));
    const { GET } = await import('./route');
    const res = await GET();
    expect((await res.json()).total).toBeGreaterThan(100);
    expect(res.headers.get('Cache-Control')).toBe('public, s-maxage=30, stale-while-revalidate=300');
  });

  it('does not wait for a slow provider and asks again on the next request', async () => {
    let calls = 0;
    stealthFetch.mockImplementation(async (url: string) => {
      if (!url.includes('opensky')) return Response.json(military);
      calls += 1;
      return new Promise(() => {});
    });
    const { GET } = await import('./route');
    const started = Date.now();
    const res = await GET();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await res.json()).toMatchObject({ total: 1, partial: true });
    expect(calls).toBe(1);
    stealthFetch.mockClear();
    await GET();
    expect(stealthFetch).toHaveBeenCalled();
  });
});
