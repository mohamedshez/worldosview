import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', async original => ({ ...await original<object>(), after: vi.fn() }));

beforeEach(() => { vi.resetModules(); });
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe('feeds whose provider is slow', () => {
  it.each([
    ['earthquakes', () => import('./earthquakes/route'), { earthquakes: [] }],
    ['weather', () => import('./weather/route'), { events: [] }],
    ['gdelt', () => import('./gdelt/route'), { events: [] }],
    ['satellites', () => import('./satellites/route'), { satellites: [] }],
  ])('%s answers within a second, is marked partial and is not kept', async (_name, load, body) => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise<Response>(() => {})));
    const { GET } = await load();
    const started = Date.now();
    const res = await GET();
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await res.json()).toMatchObject({ ...body, partial: true });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});

describe('the malware probe', () => {
  it.each([['', false], ['test-key', true]])('with key "%s" reports configured: %s and never the key', async (key, configured) => {
    vi.stubEnv('ABUSECH_AUTH_KEY', key);
    const { GET } = await import('./malware/route');
    const text = await (await GET(new Request('http://localhost/api/malware?probe=1'))).text();
    expect(JSON.parse(text).configured).toBe(configured);
    expect(text).not.toContain('test-key');
  });
});

describe('the malware feed on a new server', () => {
  it('answers within a second, is marked partial and is not kept', async () => {
    vi.doMock('@/lib/malware-live', async original => ({
      ...await original<object>(),
      startMalwareFeed: () => new Promise<void>(() => {}),
    }));
    const { GET } = await import('./malware/route');
    const started = Date.now();
    const res = await GET(new Request('http://localhost/api/malware'));
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await res.json()).toMatchObject({ threats: [], total: 0, partial: true });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    vi.doUnmock('@/lib/malware-live');
  });
});
