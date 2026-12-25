import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', async original => ({ ...await original<object>(), after: vi.fn() }));
const httpJson = vi.hoisted(() => vi.fn());
vi.mock('@/lib/httpJson', () => ({ httpJson }));

import { GET } from './route';

const get = (query: string) => GET(new Request(`https://example.test/api/region-dossier?${query}`));
const kenya = { display_name: 'Nairobi, Kenya', address: { state: 'Nairobi', country: 'Kenya', country_code: 'ke' } };
const facts = { results: { bindings: [{ capitalLabel: { value: 'Nairobi' }, population: { value: '53000000' }, leaderLabel: { value: 'A Leader' } }] } };

function answer({ geo = async () => kenya as unknown, wiki = async () => ({ title: 'Kenya', extract: 'A country' }) as unknown, wikidata = async () => facts as unknown }) {
  httpJson.mockImplementation((url: string) =>
    url.includes('nominatim') ? geo() : url.includes('wikipedia') ? wiki() : wikidata());
}

describe('GET /api/region-dossier', () => {
  beforeEach(() => { httpJson.mockReset(); });

  it('puts the place, the country and the article together', async () => {
    answer({});
    const res = await get('lat=-1.28637&lng=36.81722');
    const body = await res.json();
    expect(body.location).toMatchObject({ country: 'Kenya', country_code: 'KE' });
    expect(body.country).toMatchObject({ capital: 'Nairobi', population: 53000000 });
    expect(body.head_of_state.name).toBe('A Leader');
    expect(body.wikipedia.title).toBe('Kenya');
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=1800');
  });

  it('passes the place on without its exact position', async () => {
    answer({});
    await get('lat=-1.28637&lng=36.81722');
    expect(httpJson.mock.calls[0][0]).toContain('lat=-1.29&lon=36.82&');
  });

  it('answers within a second when a provider hangs, and lets nothing keep that', async () => {
    answer({ wikidata: () => new Promise(() => {}) });
    const started = Date.now();
    const res = await get('lat=-1.3&lng=36.8');
    expect(Date.now() - started).toBeLessThan(1000);
    expect(await res.json()).toMatchObject({ partial: true, country: null, wikipedia: { title: 'Kenya' } });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('keeps an answer a provider failed for only briefly', async () => {
    answer({ wikidata: async () => { throw new Error('down'); } });
    const res = await get('lat=-1.3&lng=36.8');
    expect((await res.json()).partial).toBe(true);
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=15');
  });

  it('treats open sea as an answer', async () => {
    answer({ geo: async () => ({ error: 'Unable to geocode' }) });
    const res = await get('lat=0&lng=-30');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ location: {}, country: null, partial: false });
    expect(httpJson).toHaveBeenCalledOnce();
  });

  it('reports a failed place lookup and bad coordinates as errors', async () => {
    answer({ geo: async () => { throw new Error('down'); } });
    const failed = await get('lat=1&lng=1');
    expect(failed.status).toBe(502);
    expect(failed.headers.get('Cache-Control')).toBeNull();
    for (const query of ['', 'lat=91&lng=0', 'lat=a&lng=1']) expect((await get(query)).status).toBe(400);
  });
});
