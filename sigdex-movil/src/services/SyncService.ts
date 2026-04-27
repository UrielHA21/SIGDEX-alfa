import { getDatabase } from '../database/db';
import { auth } from '../firebase/config';

// REEMPLAZA con tu ID de proyecto Firebase
const SYNC_ENDPOINT = 'http://192.168.100.165:5001/demo-no-project/us-central1/api/sync/up';

interface SyncQueueRow {
  local_uuid: string;
  tipo_registro: 'EXPLORACION' | 'FOCO' | 'MONITOREO';
  payload_json: string;
  estado: string;
  reintentos: number;
}

/**
 * Procesa la cola de sincronización local (sync_queue) y sube los registros
 * pendientes al backend via POST. Ejecuta de forma idempotente: si falla por
 * red, no hace nada y el registro permanece en la cola para el próximo intento.
 * 
 * Nota de diseño: Los registros exitosos se ELIMINAN de la cola (no se actualizan).
 * Esto mantiene la tabla pequeña y evita conflictos con el CHECK constraint de 'estado'.
 */
export const processSyncQueue = async (): Promise<void> => {
  const db = getDatabase();

  // 1. Consultar registros pendientes o en reintento
  const pendientes = await db.getAllAsync<SyncQueueRow>(
    `SELECT * FROM sync_queue WHERE estado = 'PENDIENTE' OR estado = 'ERROR_RETRY'`
  );

  if (pendientes.length === 0) {
    console.log('SyncService: Cola vacía, nada que sincronizar.');
    return;
  }

  console.log(`SyncService: Procesando ${pendientes.length} registros...`);

  // 2. Obtener el token de autenticación del usuario activo
  const currentUser = auth.currentUser;
  if (!currentUser) {
    console.warn('SyncService: No hay usuario autenticado, abortando sync.');
    return;
  }

  let token: string;
  try {
    // Forzamos el refresco del token (true) para asegurar que no esté expirado,
    // ya que la sincronización puede ocurrir horas después del login
    token = await currentUser.getIdToken(true);
  } catch {
    console.error('SyncService: No se pudo obtener el token de Firebase.');
    return;
  }

  // 3. Clasificar registros por tipo para construir el payload del backend
  const bitacorasExploracion: object[] = [];
  const bitacorasControlFocos: object[] = [];
  const reportesMonitoreo: object[] = [];

  for (const row of pendientes) {
    try {
      const payload = JSON.parse(row.payload_json);
      if (row.tipo_registro === 'EXPLORACION') {
        bitacorasExploracion.push(payload);
      } else if (row.tipo_registro === 'FOCO') {
        bitacorasControlFocos.push(payload);
      } else if (row.tipo_registro === 'MONITOREO') {
        reportesMonitoreo.push(payload);
      }
    } catch (e) {
      console.error(`SyncService: JSON inválido en local_uuid=${row.local_uuid}`);
    }
  }

  // 4. Enviar lote al backend
  let response: Response;
  try {
    response = await fetch(SYNC_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({
        bitacorasExploracion,
        bitacorasControlFocos,
        reportesMonitoreo,
      }),
    });
  } catch (networkError) {
    // Error de red: no hacer nada, se reintentará en la próxima reconexión
    console.warn('SyncService: Error de red, se reintentará más tarde.', networkError);
    return;
  }

  // 5. Procesar respuesta del servidor
  if (response.ok) {
    // Eliminar registros exitosos de la cola (patrón "fire and forget" limpio)
    const uuidsExitosos = pendientes.map((r) => r.local_uuid);
    const placeholders = uuidsExitosos.map(() => '?').join(', ');
    await db.runAsync(
      `DELETE FROM sync_queue WHERE local_uuid IN (${placeholders})`,
      uuidsExitosos
    );
    console.log(`SyncService: ${uuidsExitosos.length} registros sincronizados y eliminados de la cola.`);
  } else {
    // Error del servidor: incrementar reintentos e ir a ERROR_RETRY
    const errorBody = await response.text();
    console.error(`SyncService: Servidor respondió ${response.status}:`, errorBody);

    for (const row of pendientes) {
      await db.runAsync(
        `UPDATE sync_queue SET estado = 'ERROR_RETRY', reintentos = reintentos + 1
         WHERE local_uuid = ?`,
        [row.local_uuid]
      );
    }
  }
};
