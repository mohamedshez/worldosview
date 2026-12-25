import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', async original => ({ ...await original<object>(), after: vi.fn() }));

import { GET } from './route';

const list = (n: number) => Array.from({ length: n });
const feeds: Record<string, object> = {
  flights: { commercial_flights: list(3), military_flights: list(2) },
  satellites: { satellites: list(4) },
  cctv: { cameras: list(5) },
  weather: { events: list(6) },
  infrastructure: { infrastructure: list(7) },
  gdelt: { events: list(8) },
};
const feedOf = (url: string) => new URL(url).pathname.split('/').pop()!;

afterEach(() => { vi.unstubAllGlobals(); });

describe('GET /api/stats', () => {
  it('counts every feed', async () => {
    vi.stubGlobal('fetch', async (url: string) => Response.json(feeds[feedOf(url)]));
    const res = await GET(new Request('https://example.test/api/stats'));
    expect((await res.json()).stats).toEqual({ flights: 5, sats: 4, cctv: 5, weather: 6, nuclear: 7, incidents: 8 });
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=60');
  });

  it('does not wait for a slow feed, and keeps the incomplete answer only briefly', async () => {
    vi.stubGlobal('fetch', async (url: string) =>
      feedOf(url) === 'cctv' ? new Promise(() => {}) : Response.json(feeds[feedOf(url)]));
    const started = Date.now();
    const res = await GET(new Request('https://example.test/api/stats'));
    expect(Date.now() - started).toBeLessThan(1000);
    expect((await res.json()).stats).toMatchObject({ cctv: 0, sats: 4 });
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=15');
  });
});
