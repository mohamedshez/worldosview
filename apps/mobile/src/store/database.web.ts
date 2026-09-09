import type { LayerPreferences, RecentSearch, SavedIntel } from '@/types/intel';

interface WebDatabase {
  savedIntel: SavedIntel[];
  recentSearches: RecentSearch[];
  layerPreferences: LayerPreferences | null;
  apiCache: Record<string, { data: unknown; fetchedAt: number }>;
}

const STORAGE_KEY = 'worldosview.database.v1';
const emptyDatabase = (): WebDatabase => ({
  savedIntel: [],
  recentSearches: [],
  layerPreferences: null,
  apiCache: {},
});

let state: WebDatabase | null = null;

function loadDatabase(): WebDatabase {
  if (state) return state;

  const fallback = emptyDatabase();
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (!raw) return (state = fallback);

    const parsed = JSON.parse(raw) as Partial<WebDatabase> | null;
    if (!parsed || typeof parsed !== 'object') return (state = fallback);

    state = {
      savedIntel: Array.isArray(parsed.savedIntel) ? parsed.savedIntel : [],
      recentSearches: Array.isArray(parsed.recentSearches) ? parsed.recentSearches : [],
      layerPreferences:
        parsed.layerPreferences && typeof parsed.layerPreferences === 'object'
          ? parsed.layerPreferences
          : null,
      apiCache:
        parsed.apiCache && typeof parsed.apiCache === 'object' && !Array.isArray(parsed.apiCache)
          ? parsed.apiCache
          : {},
    };
  } catch {
    state = fallback;
  }
  return state;
}

function persistDatabase() {
  const current = loadDatabase();
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Keep the in-memory database usable when storage is unavailable or full.
  }
}

export async function initializeDatabase(): Promise<void> {
  loadDatabase();
}

export async function listSavedIntel(): Promise<SavedIntel[]> {
  return [...loadDatabase().savedIntel].sort((a, b) => b.savedAt - a.savedAt);
}

export async function upsertSavedIntel(item: SavedIntel) {
  const database = loadDatabase();
  database.savedIntel = [item, ...database.savedIntel.filter((saved) => saved.id !== item.id)];
  persistDatabase();
}

export async function deleteSavedIntel(id: string) {
  const database = loadDatabase();
  database.savedIntel = database.savedIntel.filter((item) => item.id !== id);
  persistDatabase();
}

export async function listRecentSearches(): Promise<RecentSearch[]> {
  return [...loadDatabase().recentSearches]
    .sort((a, b) => b.searchedAt - a.searchedAt)
    .slice(0, 12);
}

export async function upsertRecentSearch(item: RecentSearch) {
  const database = loadDatabase();
  database.recentSearches = [
    item,
    ...database.recentSearches.filter((search) => search.id !== item.id),
  ]
    .sort((a, b) => b.searchedAt - a.searchedAt)
    .slice(0, 12);
  persistDatabase();
}

export async function clearRecentSearches() {
  loadDatabase().recentSearches = [];
  persistDatabase();
}

export async function readLayerPreferences(): Promise<LayerPreferences | null> {
  return loadDatabase().layerPreferences;
}

export async function writeLayerPreferences(value: LayerPreferences) {
  loadDatabase().layerPreferences = value;
  persistDatabase();
}

export async function writeApiCache(key: string, value: unknown, fetchedAt = Date.now()) {
  loadDatabase().apiCache[key] = { data: value, fetchedAt };
  persistDatabase();
}

export async function readApiCache<T>(
  key: string,
): Promise<{ data: T; fetchedAt: number } | null> {
  const cached = loadDatabase().apiCache[key];
  if (!cached || !Number.isFinite(cached.fetchedAt)) return null;
  return { data: cached.data as T, fetchedAt: cached.fetchedAt };
}
