import { Platform } from 'react-native';
import { getDb } from './db';

// Guarda la última respuesta buena de datos críticos (alertas, albergues) para mostrarla sin señal.
// SQLite en el celular, localStorage en web.
const WEB_PREFIX = 'catacaos_cache_v1:';

export async function writeCache(key: string, value: unknown): Promise<void> {
  const json = JSON.stringify(value);
  try {
    if (Platform.OS === 'web') {
      window.localStorage?.setItem(WEB_PREFIX + key, json);
      return;
    }
    const db = await getDb();
    await db.runAsync(
      'INSERT OR REPLACE INTO cache (key, value, saved_at) VALUES (?, ?, ?)',
      key,
      json,
      new Date().toISOString(),
    );
  } catch {
    // Sin caché no se pierde nada: solo no habrá copia para cuando falte la señal.
  }
}

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    if (Platform.OS === 'web') {
      const raw = window.localStorage?.getItem(WEB_PREFIX + key);
      return raw ? (JSON.parse(raw) as T) : null;
    }
    const db = await getDb();
    const row = await db.getFirstAsync<{ value: string }>('SELECT value FROM cache WHERE key = ?', key);
    return row ? (JSON.parse(row.value) as T) : null;
  } catch {
    return null;
  }
}
