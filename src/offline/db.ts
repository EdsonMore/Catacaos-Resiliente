import * as SQLite from 'expo-sqlite';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export function getDb() {
  if (!dbPromise) {
    // Nombre heredado a propósito: renombrarlo dejaría huérfanos los reportes pendientes ya guardados.
    dbPromise = SQLite.openDatabaseAsync('barrio.db').then(async (db) => {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS outbox (
          client_id TEXT PRIMARY KEY NOT NULL,
          operation TEXT NOT NULL,
          payload TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'pendiente',
          attempts INTEGER NOT NULL DEFAULT 0,
          last_error TEXT,
          created_at TEXT NOT NULL,
          user_id TEXT
        );
        -- Últimas respuestas buenas (alertas, albergues) para mostrarlas sin señal.
        CREATE TABLE IF NOT EXISTS cache (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL,
          saved_at TEXT NOT NULL
        );
      `);
      // Bases creadas antes de existir user_id: se agrega la columna si falta.
      // Esas filas quedan sin dueño y no se envían (no se sabe a qué vecino pertenecen).
      const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(outbox)');
      if (!columns.some((c) => c.name === 'user_id')) {
        await db.execAsync('ALTER TABLE outbox ADD COLUMN user_id TEXT');
      }
      return db;
    });
  }
  return dbPromise;
}
