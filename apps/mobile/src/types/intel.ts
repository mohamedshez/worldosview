export type IntelKind = 'earthquake' | 'fire' | 'volcano' | 'place';

export interface Earthquake {
  id: string;
  lat: number;
  lng: number;
  depth: number;
  /** The source gave no depth; `depth` is then 0. */
  depthUnknown?: boolean;
  source?: string;
  magnitude: number;
  place: string;
  time: number;
  url?: string;
  tsunami?: number;
  type?: string;
  felt?: number | null;
  alert?: string | null;
}
export interface Fire {
  lat: number;
  lng: number;
  brightness: number;
  confidence: string;
  date: string;
  time: string;
  frp: number;
  title?: string;
  type: 'fire' | 'volcano';
}

export interface EarthquakeResponse {
  /** A source was slow or failed; the rest may be there on the next request. */
  partial?: boolean;
  earthquakes: Earthquake[];
  total: number;
  timestamp: string;
  error?: string;
}

export interface FireResponse {
  /** A source was slow or failed; the rest may be there on the next request. */
  partial?: boolean;
  fires: Fire[];
  total: number;
  source: string;
  timestamp: string;
  error?: string;
}

export type FloodLevel = 'very low' | 'low' | 'medium' | 'high';

/** Hazard ratings of one Portuguese district or island, from ThinkHazard!. */
export interface HazardArea {
  id: number;
  name: string;
  region: string;
  lat: number;
  lng: number;
  hazards: Record<string, string>;
  /** The highest flood rating; null without data. */
  flood: FloodLevel | null;
  url: string;
}

export interface HazardAreasResponse {
  areas: HazardArea[];
}

export interface GeoResult {
  name: string;
  context: string;
  lat: number;
  lng: number;
  kind: string;
  source: 'photon' | 'nominatim';
}

export interface Dossier {
  /** A provider was slow or failed; the rest may be there on the next request. */
  partial?: boolean;
  coordinates: { lat: number; lng: number };
  location?: {
    city?: string;
    state?: string;
    country?: string;
    country_code?: string;
    display_name?: string;
  };
  country?: {
    name?: string;
    official_name?: string;
    capital?: string;
    population?: number;
    area?: number;
    region?: string;
    subregion?: string;
    languages?: string[];
    currencies?: string[];
    flag_url?: string;
    timezones?: string[];
  } | null;
  head_of_state?: { name: string; position: string } | null;
  wikipedia?: { title?: string; extract?: string; thumbnail?: string } | null;
  timestamp?: string;
  error?: string;
}

export interface IntelEvent {
  id: string;
  kind: Exclude<IntelKind, 'place'>;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  timestamp: number;
  severity: number;
  metricLabel: string;
  metricValue: string;
  sourceUrl?: string;
  raw: Earthquake | Fire;
}

export interface SavedIntel {
  id: string;
  kind: IntelKind;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  timestamp: number;
  savedAt: number;
  payload?: Record<string, unknown>;
}

export interface RecentSearch {
  id: string;
  query: string;
  name: string;
  context: string;
  lat: number;
  lng: number;
  searchedAt: number;
}

export interface LayerPreferences {
  earthquakes: boolean;
  fires: boolean;
  floodZones: boolean;
  location: boolean;
}

export interface MapFocus {
  lat: number;
  lng: number;
  label?: string;
  token: number;
}

export interface CachedResult<T> {
  data: T;
  cached: boolean;
  fetchedAt: number;
}
