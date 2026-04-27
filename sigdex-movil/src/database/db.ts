import * as SQLite from 'expo-sqlite';

// Definimos el nombre de la base de datos local
const DATABASE_NAME = 'sigdex_offline.db';

// Tipado estricto para los estados de la cola de sincronización
export type SyncEstado = 'PENDIENTE' | 'SUBIENDO_FOTO' | 'SINCRONIZANDO' | 'ERROR_RETRY';

/**
 * Singleton de la instancia de base de datos.
 * Se asigna UNA sola vez en initLocalDatabase() y se reutiliza en getDatabase().
 * Evita el NullPointerException en NativeDatabase.prepareAsync que ocurre cuando
 * se llama a openDatabaseSync() en múltiples puntos del código.
 */
let _db: SQLite.SQLiteDatabase | null = null;

/**
 * Inicializa la base de datos y crea todas las tablas necesarias
 * utilizando la nueva API síncrona/asíncrona de expo-sqlite (SDK 51+)
 */
export const initLocalDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  try {
    // Abrir una sola vez y guardar en el singleton de módulo
    _db = SQLite.openDatabaseSync(DATABASE_NAME);

    // Utilizamos execAsync para ejecutar múltiples sentencias DDL en un solo bloque transaccional
    await _db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      -- Tabla de Lectura: Catálogo de Técnicos
      CREATE TABLE IF NOT EXISTS catalogo_tecnicos (
        id TEXT PRIMARY KEY,
        uid_firebase TEXT,
        nombre TEXT,
        zona_asignada TEXT
      );

      -- Tabla de Lectura: Historial de Predios
      CREATE TABLE IF NOT EXISTS historial_predios (
        id TEXT PRIMARY KEY,
        no_inscripcion TEXT,
        nombre_predio TEXT,
        productor TEXT,
        estado_vigencia TEXT
      );

      -- Tabla de Lectura: Catálogo de Productos/Insumos
      CREATE TABLE IF NOT EXISTS catalogo_productos (
        id TEXT PRIMARY KEY,
        tipo TEXT,
        nombre_comercial TEXT
      );

      -- Tabla Core: Cola de Sincronización (Transaccional)
      CREATE TABLE IF NOT EXISTS sync_queue (
        local_uuid TEXT PRIMARY KEY,
        tipo_registro TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        estado TEXT NOT NULL CHECK(estado IN ('PENDIENTE', 'SUBIENDO_FOTO', 'SINCRONIZANDO', 'ERROR_RETRY')),
        reintentos INTEGER DEFAULT 0,
        fecha_creacion DATETIME DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Base de datos local (SQLite) inicializada correctamente bajo SDK 54.0.0');
    return _db;
  } catch (error) {
    console.error('Error inicializando la base de datos local:', error);
    throw error;
  }
};

/**
 * Retorna el singleton de la base de datos local.
 * SIEMPRE llama a initLocalDatabase() desde App.tsx antes de usar esta función.
 * Lanza un error descriptivo si se llama antes de la inicialización.
 */
export const getDatabase = (): SQLite.SQLiteDatabase => {
  if (!_db) {
    throw new Error(
      '[SIGDEX] La base de datos no está inicializada. Asegúrate de llamar initLocalDatabase() en App.tsx antes de renderizar cualquier pantalla.'
    );
  }
  return _db;
};

/**
 * Helper: Inserta un registro en la sync_queue de forma atómica.
 * Garantiza idempotencia y trazabilidad para el paradigma Offline-First.
 */
export const insertSyncQueue = async (
  local_uuid: string,
  tipo_registro: string,
  payload: Record<string, unknown>
): Promise<void> => {
  const db = getDatabase();
  await db.runAsync(
    `INSERT INTO sync_queue (local_uuid, tipo_registro, payload_json, estado)
     VALUES (?, ?, ?, 'PENDIENTE')`,
    [local_uuid, tipo_registro, JSON.stringify(payload)]
  );
};
