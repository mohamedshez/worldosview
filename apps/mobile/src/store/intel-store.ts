import { create } from 'zustand';

import {
  clearRecentSearches,
  deleteSavedIntel,
  initializeDatabase,
  listRecentSearches,
  listSavedIntel,
  readLayerPreferences,
  upsertRecentSearch,
  upsertSavedIntel,
  writeLayerPreferences,
} from '@/store/database';
import type {
  GeoResult,
  LayerPreferences,
  MapFocus,
  RecentSearch,
  SavedIntel,
} from '@/types/intel';

const defaultLayers: LayerPreferences = {
  earthquakes: true,
  fires: true,
  floodZones: false,
  location: false,
};

interface IntelState {
  hydrated: boolean;
  saved: SavedIntel[];
  recentSearches: RecentSearch[];
  layers: LayerPreferences;
  mapFocus: MapFocus | null;
  hydrate: () => Promise<void>;
  setLayer: (layer: keyof LayerPreferences, enabled: boolean) => Promise<void>;
  save: (item: Omit<SavedIntel, 'savedAt'>) => Promise<void>;
  removeSaved: (id: string) => Promise<void>;
  addRecentSearch: (query: string, result: GeoResult) => Promise<void>;
  clearRecent: () => Promise<void>;
  focusMap: (focus: Omit<MapFocus, 'token'>) => void;
}

let hydration: Promise<void> | null = null;

export const useIntelStore = create<IntelState>((set, get) => ({
  hydrated: false,
  saved: [],
  recentSearches: [],
  layers: defaultLayers,
  mapFocus: null,
  hydrate: async () => {
    if (get().hydrated) return;
    if (!hydration) {
      hydration = (async () => {
        try {
          await initializeDatabase();
          const [saved, recentSearches, layers] = await Promise.all([
            listSavedIntel(),
            listRecentSearches(),
            readLayerPreferences(),
          ]);
          set({ saved, recentSearches, layers: { ...defaultLayers, ...layers }, hydrated: true });
        } catch {
          // Keep the live client usable if a device cannot open its local database.
          set({ hydrated: true });
        }
      })();
    }
    await hydration;
  },
  setLayer: async (layer, enabled) => {
    const layers = { ...get().layers, [layer]: enabled };
    set({ layers });
    try {
      await writeLayerPreferences(layers);
    } catch {
      // The in-memory setting still applies for this session.
    }
  },
  save: async (item) => {
    const savedItem: SavedIntel = { ...item, savedAt: Date.now() };
    set({ saved: [savedItem, ...get().saved.filter((entry) => entry.id !== item.id)] });
    try {
      await upsertSavedIntel(savedItem);
    } catch {
      // Preserve the item in memory even if persistence is temporarily unavailable.
    }
  },
  removeSaved: async (id) => {
    set({ saved: get().saved.filter((entry) => entry.id !== id) });
    try {
      await deleteSavedIntel(id);
    } catch {
      // The item is still removed from the current session.
    }
  },
  addRecentSearch: async (query, result) => {
    const item: RecentSearch = {
      id: `${result.lat.toFixed(5)},${result.lng.toFixed(5)}`,
      query,
      name: result.name,
      context: result.context,
      lat: result.lat,
      lng: result.lng,
      searchedAt: Date.now(),
    };
    set({
      recentSearches: [item, ...get().recentSearches.filter((entry) => entry.id !== item.id)].slice(
        0,
        12,
      ),
    });
    try {
      await upsertRecentSearch(item);
    } catch {
      // Recent history still works for the current session.
    }
  },
  clearRecent: async () => {
    set({ recentSearches: [] });
    try {
      await clearRecentSearches();
    } catch {
      // The visible session is already cleared.
    }
  },
  focusMap: (focus) => set({ mapFocus: { ...focus, token: Date.now() } }),
}));
