import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ISS_TLE = [
  'ISS (ZARYA)',
  '1 25544U 98067A   24146.40251785  .00015505  00000-0  27885-3 0  9997',
  '2 25544  51.6402 189.7042 0004381 334.8091 106.8778 15.50091157455243',
].join('\n');

async function orbitRoute() {
  return import('./route');
}

describe('satellite orbit route', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-05-25T10:00:00.000Z'));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('rejects an invalid NORAD id without contacting the upstream catalogue', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await orbitRoute();

    const response = await GET(new Request('http://localhost/api/satellites/orbit?id=ISS'));

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ error: 'numeric NORAD id required' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('fetches the requested TLE directly and preserves the orbit response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(ISS_TLE, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await orbitRoute();
    const anchoredAt = Date.now();

    const response = await GET(new Request(
      `http://localhost/api/satellites/orbit?id=25544&t=${anchoredAt}`,
    ));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.noradId).toBe('25544');
    expect(body.name).toBe('ISS (ZARYA)');
    expect(body.periodMinutes).toBeGreaterThan(90);
    expect(body.anchoredAt).toBe(new Date(anchoredAt).toISOString());
    expect(body.segments.length).toBeGreaterThan(0);
    expect(body.segments.flat().length).toBeGreaterThan(100);
    expect(response.headers.get('Cache-Control')).toBe(
      'public, s-maxage=600, stale-while-revalidate=3600',
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, { next?: { revalidate?: number } }];
    expect(url).toContain('CATNR=25544');
    expect(init.next?.revalidate).toBe(3600);
  });

  it('reuses a warm-instance TLE instead of fetching it again', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(ISS_TLE, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await orbitRoute();
    const requestUrl = `http://localhost/api/satellites/orbit?id=25544&t=${Date.now()}`;

    expect((await GET(new Request(requestUrl))).status).toBe(200);
    expect((await GET(new Request(requestUrl))).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the existing 404 contract when the TLE is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('No GP data found', { status: 404 })));
    const { GET } = await orbitRoute();

    const response = await GET(new Request('http://localhost/api/satellites/orbit?id=999999'));

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: 'not in catalogue',
      noradId: '999999',
    });
  });

  it('rate-limits repeated orbit lookups before they can fan out upstream', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(ISS_TLE, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const { GET } = await orbitRoute();
    const makeRequest = () => new Request('http://localhost/api/satellites/orbit?id=25544', {
      headers: { 'x-forwarded-for': '203.0.113.77' },
    });

    for (let attempt = 0; attempt < 30; attempt += 1) {
      expect((await GET(makeRequest())).status).toBe(200);
    }

    const blocked = await GET(makeRequest());
    expect(blocked.status).toBe(429);
    await expect(blocked.json()).resolves.toMatchObject({ error: 'Rate limit exceeded' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
