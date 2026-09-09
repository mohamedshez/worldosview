import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import type { LayerPreferences, RecentSearch, SavedIntel } from '@/types/intel';

let databasePromise: Promise<SQLiteDatabase> | null = null;
let readyPromise: Promise<void> | null = null;

function database() {
  if (!databasePromise) databasePromise = openDatabaseAsync('worldosview.db');
  return databasePromise;
}

export function initializeDatabase() {
  if (readyPromise) return readyPromise;
  readyPromise = (async () => {
    const db = await database();
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS saved_intel (
        id TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        saved_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS recent_searches (
        id TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        searched_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS preferences (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS api_cache (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        fetched_at INTEGER NOT NULL
      );
    `);
  })();
  return readyPromise;
}

export async function listSavedIntel(): Promise<SavedIntel[]> {
  await initializeDatabase();
  const db = await database();
  const rows = await db.getAllAsync<{ value: string }>(
    'SELECT value FROM saved_intel ORDER BY saved_at DESC',
  );
  return rows.flatMap((row) => {
    try {
      return [JSON.parse(row.value) as SavedIntel];
    } catch {
      return [];
    }
  });
}

export async function upsertSavedIntel(item: SavedIntel) {
  await initializeDatabase();
  const db = await database();
  await db.runAsync(
    'INSERT OR REPLACE INTO saved_intel (id, value, saved_at) VALUES (?, ?, ?)',
    item.id,
    JSON.stringify(item),
    item.savedAt,
  );
}

export async function deleteSavedIntel(id: string) {
  await initializeDatabase();
  const db = await database();
  await db.runAsync('DELETE FROM saved_intel WHERE id = ?', id);
}

export async function listRecentSearches(): Promise<RecentSearch[]> {
  await initializeDatabase();
  const db = await database();
  const rows = await db.getAllAsync<{ value: string }>(
    'SELECT value FROM recent_searches ORDER BY searched_at DESC LIMIT 12',
  );
  return rows.flatMap((row) => {
    try {
      return [JSON.parse(row.value) as RecentSearch];
    } catch {
      return [];
    }
  });
}

export async function upsertRecentSearch(item: RecentSearch) {
  await initializeDatabase();
  const db = await database();
  await db.runAsync(
    'INSERT OR REPLACE INTO recent_searches (id, value, searched_at) VALUES (?, ?, ?)',
    item.id,
    JSON.stringify(item),
    item.searchedAt,
  );
  await db.runAsync(`
    DELETE FROM recent_searches WHERE id NOT IN (
      SELECT id FROM recent_searches ORDER BY searched_at DESC LIMIT 12
    )
  `);
}

export async function clearRecentSearches() {
  await initializeDatabase();
  const db = await database();
  await db.runAsync('DELETE FROM recent_searches');
}

export async function readLayerPreferences(): Promise<LayerPreferences | null> {
  await initializeDatabase();
  const db = await database();
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM preferences WHERE key = 'layers'",
  );
  if (!row) return null;
  try {
    return JSON.parse(row.value) as LayerPreferences;
  } catch {
    return null;
  }
}

export async function writeLayerPreferences(value: LayerPreferences) {
  await initializeDatabase();
  const db = await database();
  await db.runAsync(
    "INSERT OR REPLACE INTO preferences (key, value) VALUES ('layers', ?)",
    JSON.stringify(value),
  );
}

export async function writeApiCache(key: string, value: unknown, fetchedAt = Date.now()) {
  await initializeDatabase();
  const db = await database();
  await db.runAsync(
    'INSERT OR REPLACE INTO api_cache (key, value, fetched_at) VALUES (?, ?, ?)',
    key,
    JSON.stringify(value),
    fetchedAt,
  );
}

export async function readApiCache<T>(key: string): Promise<{ data: T; fetchedAt: number } | null> {
  await initializeDatabase();
  const db = await database();
  const row = await db.getFirstAsync<{ value: string; fetched_at: number }>(
    'SELECT value, fetched_at FROM api_cache WHERE key = ?',
    key,
  );
  if (!row) return null;
  try {
    return { data: JSON.parse(row.value) as T, fetchedAt: row.fetched_at };
  } catch {
    return null;
  }
}
