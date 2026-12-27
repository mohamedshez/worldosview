import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeQuakes, parseIpma, type Earthquake } from './earthquakes';

vi.mock('next/cache', () => ({ unstable_cache: (fn: unknown) => fn }));
vi.mock('next/server', async original => ({ ...await original<object>(), after: vi.fn() }));

const now = Date.parse('2026-12-27T12:00:00Z');
const quake = (over: Partial<Earthquake>): Earthquake => ({
  id: 'x', lat: 38.5, lng: -28.7, depth: 5, magnitude: 3, place: 'Faial', time: now - 3_600_000,
  url: '', source: 'USGS', ...over,
});

describe('parseIpma', () => {
  const event = { time: '2026-12-27T10:00:00', lat: '38.5', lon: '-28.7', depth: 8, magnitud: '2.4', obsRegion: 'W Faial', sismoId: '' };

  it('reads the text fields as numbers and the time as UTC', () => {
    expect(parseIpma({ data: [event] })).toEqual([expect.objectContaining({
      lat: 38.5, lng: -28.7, depth: 8, magnitude: 2.4, place: 'W Faial', source: 'IPMA', time: Date.parse('2026-12-27T10:00:00Z'),
    })]);
  });

  it('marks a missing depth but still sends a number, which installed phone apps need', () => {
    expect(parseIpma({ data: [{ ...event, depth: -99 }] })).toEqual([expect.objectContaining({ depth: 0, depthUnknown: true })]);
  });

  it('drops unknown (-99) and very small magnitudes, bad positions and repeats', () => {
    expect(parseIpma({ data: [
      { ...event, magnitud: '-99.0' }, { ...event, magnitud: '1.2' }, { ...event, lat: '' }, event, event,
    ] })).toHaveLength(1);
    expect(parseIpma({})).toEqual([]);
  });

  it('gives different events different ids although sismoId is empty', () => {
    const ids = parseIpma({ data: [event, { ...event, time: '2026-12-27T10:00:05' }] }).map(q => q.id);
    expect(new Set(ids).size).toBe(2);
  });
});

describe('mergeQuakes', () => {
  it('keeps a quake that both agencies report once', () => {
    const usgs = quake({ id: 'us1' });
    const same = quake({ id: 'ipma-1', source: 'IPMA', lat: 38.9, time: usgs.time + 20_000 });
    expect(mergeQuakes([usgs], [same], now)).toEqual([usgs]);
  });

  it('keeps quakes that are apart in time or place, newest first, up to 7 days old', () => {
    const usgs = quake({ id: 'us1' });
    const later = quake({ id: 'later', source: 'IPMA', time: usgs.time + 600_000 });
    const far = quake({ id: 'far', source: 'IPMA', lng: -9, time: usgs.time - 1000 });
    const old = quake({ id: 'old', source: 'IPMA', time: now - 8 * 86_400_000 });
    expect(mergeQuakes([usgs], [old, far, later], now).map(q => q.id)).toEqual(['later', 'us1', 'far']);
  });
});

describe('loadEarthquakes', () => {
  beforeEach(() => { vi.resetModules(); vi.spyOn(console, 'warn').mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  const usgsFeed = { features: [{ id: 'us1', geometry: { coordinates: [10, 20, 30] }, properties: { mag: 5, place: 'Sea', time: now } }] };

  it('still returns USGS when IPMA is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.includes('usgs')
      ? Response.json(usgsFeed) : new Response('', { status: 503 })));
    const { loadEarthquakes } = await import('./earthquakes');
    const result = await loadEarthquakes(500);
    expect(result.earthquakes.map(q => q.id)).toEqual(['us1']);
    expect(result).toMatchObject({ partial: true, late: false, failed: false });
  });

  it('says so when every source is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const { loadEarthquakes } = await import('./earthquakes');
    expect(await loadEarthquakes(500)).toEqual({ earthquakes: [], partial: true, late: false, failed: true });
  });
});
