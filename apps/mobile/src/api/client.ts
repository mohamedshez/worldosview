import { z } from 'zod';

import { readApiCache, writeApiCache } from '@/store/database';
import type {
  CachedResult,
  Dossier,
  EarthquakeResponse,
  FireResponse,
  GeoResult,
  HazardAreasResponse,
  IntelEvent,
} from '@/types/intel';

export const API_BASE_URL = (
  process.env.EXPO_PUBLIC_API_BASE_URL || 'https://osint.shez.app'
).replace(/\/+$/, '');

const earthquakeSchema = z.object({
  id: z.string(),
  lat: z.number(),
  lng: z.number(),
  depth: z.number(),
  depthUnknown: z.boolean().optional(),
  source: z.string().optional(),
  magnitude: z.number(),
  place: z.string(),
  time: z.number(),
  url: z.string().optional(),
  tsunami: z.number().optional(),
  type: z.string().optional(),
  felt: z.number().nullable().optional(),
  alert: z.string().nullable().optional(),
});

const earthquakesSchema = z.object({
  partial: z.boolean().optional(),
  earthquakes: z.array(earthquakeSchema),
  total: z.number().default(0),
  timestamp: z.string().default(''),
  error: z.string().optional(),
});

const fireSchema = z.object({
  lat: z.number(),
  lng: z.number(),
  brightness: z.number().default(0),
  confidence: z.string().default('unknown'),
  date: z.string().default(''),
  time: z.string().default(''),
  frp: z.number().default(0),
  title: z.string().optional(),
  type: z.enum(['fire', 'volcano']).default('fire'),
});

const firesSchema = z.object({
  partial: z.boolean().optional(),
  fires: z.array(fireSchema),
  total: z.number().default(0),
  source: z.string().default('NASA'),
  timestamp: z.string().default(''),
  error: z.string().optional(),
});

const hazardAreasSchema = z.object({
  areas: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      region: z.string(),
      lat: z.number(),
      lng: z.number(),
      hazards: z.record(z.string(), z.string()),
      flood: z.enum(['very low', 'low', 'medium', 'high']).nullable(),
      url: z.string(),
    }),
  ),
});

const geoResultSchema = z.object({
  name: z.string(),
  context: z.string().default(''),
  lat: z.number(),
  lng: z.number(),
  kind: z.string().default('place'),
  source: z.enum(['photon', 'nominatim']).default('photon'),
});

const geosearchSchema = z.object({
  results: z.array(geoResultSchema).default([]),
  error: z.string().optional(),
});

const dossierSchema = z.object({
  partial: z.boolean().optional(),
  coordinates: z.object({ lat: z.number(), lng: z.number() }),
  location: z
    .object({
      city: z.string().optional(),
      state: z.string().optional(),
      country: z.string().optional(),
      country_code: z.string().optional(),
      display_name: z.string().optional(),
    })
    .optional(),
  country: z
    .object({
      name: z.string().optional(),
      official_name: z.string().optional(),
      capital: z.string().optional(),
      population: z.number().optional(),
      area: z.number().optional(),
      region: z.string().optional(),
      subregion: z.string().optional(),
      languages: z.array(z.string()).optional(),
      currencies: z.array(z.string()).optional(),
      flag_url: z.string().optional(),
      timezones: z.array(z.string()).optional(),
    })
    .nullable()
    .optional(),
  head_of_state: z
    .object({ name: z.string(), position: z.string() })
    .nullable()
    .optional(),
  wikipedia: z
    .object({
      title: z.string().optional(),
      extract: z.string().optional(),
      thumbnail: z.string().optional(),
    })
    .nullable()
    .optional(),
  timestamp: z.string().optional(),
  error: z.string().optional(),
});

async function requestJson(path: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16_000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const json = (await response.json()) as unknown;
    if (!response.ok) {
      const message =
        typeof json === 'object' && json && 'error' in json && typeof json.error === 'string'
          ? json.error
          : `Request failed (${response.status})`;
      throw new Error(message);
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

async function cachedRequest<T>(
  path: string,
  key: string,
  schema: z.ZodType<T>,
): Promise<CachedResult<T>> {
  try {
    const data = schema.parse(await requestJson(path));
    if (
      typeof data === 'object' &&
      data !== null &&
      'error' in data &&
      typeof data.error === 'string' &&
      data.error.trim()
    ) {
      throw new Error(data.error);
    }
    const fetchedAt = Date.now();
    try {
      // An incomplete answer must not replace a saved one that may be complete.
      const partial = typeof data === 'object' && data !== null && 'partial' in data && data.partial;
      if (!partial || !(await readApiCache<unknown>(key))) await writeApiCache(key, data, fetchedAt);
    } catch {
      // A successful network response remains usable when best-effort persistence fails.
    }
    return { data, cached: false, fetchedAt };
  } catch (error) {
    try {
      const cached = await readApiCache<unknown>(key);
      if (cached) {
        const parsed = schema.safeParse(cached.data);
        if (
          parsed.success &&
          !(
            typeof parsed.data === 'object' &&
            parsed.data !== null &&
            'error' in parsed.data &&
            typeof parsed.data.error === 'string' &&
            parsed.data.error.trim()
          )
        ) {
          return { data: parsed.data, cached: true, fetchedAt: cached.fetchedAt };
        }
      }
    } catch {
      // Cache reads are best effort and must not replace the original request error.
    }
    throw error;
  }
}

export function fetchEarthquakes(): Promise<CachedResult<EarthquakeResponse>> {
  return cachedRequest('/api/earthquakes', 'earthquakes', earthquakesSchema);
}

export function fetchFires(): Promise<CachedResult<FireResponse>> {
  return cachedRequest('/api/fires', 'fires', firesSchema);
}

export function fetchHazardAreas(): Promise<CachedResult<HazardAreasResponse>> {
  return cachedRequest('/api/portugal-hazards', 'portugal-hazards', hazardAreasSchema);
}

export async function searchPlaces(query: string): Promise<CachedResult<GeoResult[]>> {
  const normalized = query.trim();
  const result = await cachedRequest(
    `/api/geosearch?q=${encodeURIComponent(normalized)}`,
    `geosearch:${normalized.toLowerCase()}`,
    geosearchSchema,
  );
  return { ...result, data: result.data.results };
}

export function fetchRegionDossier(lat: number, lng: number): Promise<CachedResult<Dossier>> {
  // The answer describes the country, so the server only gets the place to about
  // a kilometre. That also lets nearby requests share one cached answer.
  const place = { lat: lat.toFixed(2), lng: lng.toFixed(2) };
  return cachedRequest(
    `/api/region-dossier?lat=${place.lat}&lng=${place.lng}`,
    `dossier:${place.lat},${place.lng}`,
    dossierSchema,
  );
}

function fireTimestamp(date: string, time: string) {
  if (!date) return Date.now();
  const padded = time.padStart(4, '0');
  const value = Date.parse(`${date}T${padded.slice(0, 2)}:${padded.slice(2)}:00Z`);
  return Number.isFinite(value) ? value : Date.parse(date) || Date.now();
}

export function toIntelEvents(
  earthquakes: EarthquakeResponse | undefined,
  fires: FireResponse | undefined,
): IntelEvent[] {
  const quakeEvents: IntelEvent[] = (earthquakes?.earthquakes ?? []).map((item) => ({
    id: `earthquake:${item.id}`,
    kind: 'earthquake',
    title: `M${item.magnitude.toFixed(1)} earthquake`,
    subtitle: item.source === 'IPMA' ? `${item.place} · IPMA` : item.place,
    lat: item.lat,
    lng: item.lng,
    timestamp: item.time,
    severity: Math.min(1, Math.max(0.1, item.magnitude / 8)),
    metricLabel: 'DEPTH',
    metricValue: item.depthUnknown ? 'unknown' : `${item.depth.toFixed(1)} km`,
    sourceUrl: item.url,
    raw: item,
  }));

  const fireEvents: IntelEvent[] = (fires?.fires ?? []).map((item, index) => ({
    id: `${item.type}:${item.lat.toFixed(3)}:${item.lng.toFixed(3)}:${item.date}:${item.time}:${index}`,
    kind: item.type,
    title: item.title || (item.type === 'volcano' ? 'Active volcano' : 'Thermal anomaly'),
    subtitle: `${item.lat.toFixed(3)}, ${item.lng.toFixed(3)} · ${item.confidence} confidence`,
    lat: item.lat,
    lng: item.lng,
    timestamp: fireTimestamp(item.date, item.time),
    severity: Math.min(1, Math.max(0.15, item.frp / 150)),
    metricLabel: item.type === 'volcano' ? 'SIGNAL' : 'FRP',
    metricValue: item.type === 'volcano' ? 'EONET' : `${item.frp.toFixed(1)} MW`,
    raw: item,
  }));

  return [...quakeEvents, ...fireEvents].sort((a, b) => b.timestamp - a.timestamp);
}
