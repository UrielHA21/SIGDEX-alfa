import { getDatabase } from '../database/db';

// REEMPLAZA '192.168.100.165' POR LA IP IPv4 LOCAL DE TU RED WI-FI (Máquina de desarrollo)
const ENDPOINT_CATALOGOS = 'http://192.168.100.165:5001/demo-no-project/us-central1/api/catalogos/seed';

export interface Tecnico {
  id: string;
  uid_firebase: string;
  nombre: string;
  zona_asignada: string;
}

export interface Predio {
  id: string;
  no_inscripcion: string;
  nombre_predio: string;
  productor: string;
  estado_vigencia: string;
}

export interface Producto {
  id: string;
  tipo: string;
  nombre_comercial: string;
}

interface CatalogoResponse {
  tecnicos: Tecnico[];
  predios: Predio[];
  productos: Producto[];
}

export const syncCatalogosOffline = async (): Promise<void> => {
  try {
    // 1. Fetch al Backend
    const response = await fetch(ENDPOINT_CATALOGOS);

    if (!response.ok) {
      throw new Error(`Servidor respondió con status: ${response.status}`);
    }

    const data: CatalogoResponse = await response.json();

    // 2. Transacción Local
    const db = getDatabase();

    // Utilizamos withTransactionAsync de expo-sqlite (SDK 51) para garantizar integridad
    await db.withTransactionAsync(async () => {

      // Limpiamos las tablas locales antes de insertar (Refresh total)
      await db.execAsync(`
        DELETE FROM catalogo_tecnicos;
        DELETE FROM historial_predios;
        DELETE FROM catalogo_productos;
      `);

      // Inserción masiva de Técnicos
      if (data.tecnicos && data.tecnicos.length > 0) {
        const stmtTecnicos = await db.prepareAsync(
          'INSERT INTO catalogo_tecnicos (id, uid_firebase, nombre, zona_asignada) VALUES ($id, $uid_firebase, $nombre, $zona_asignada)'
        );
        for (const tecnico of data.tecnicos) {
          await stmtTecnicos.executeAsync({
            $id: tecnico.id,
            $uid_firebase: tecnico.uid_firebase,
            $nombre: tecnico.nombre,
            $zona_asignada: tecnico.zona_asignada
          });
        }
        await stmtTecnicos.finalizeAsync();
      }

      // Inserción masiva de Predios
      if (data.predios && data.predios.length > 0) {
        const stmtPredios = await db.prepareAsync(
          'INSERT INTO historial_predios (id, no_inscripcion, nombre_predio, productor, estado_vigencia) VALUES ($id, $no_inscripcion, $nombre_predio, $productor, $estado_vigencia)'
        );
        for (const predio of data.predios) {
          await stmtPredios.executeAsync({
            $id: predio.id,
            $no_inscripcion: predio.no_inscripcion,
            $nombre_predio: predio.nombre_predio,
            $productor: predio.productor,
            $estado_vigencia: predio.estado_vigencia
          });
        }
        await stmtPredios.finalizeAsync();
      }

      // Inserción masiva de Productos
      if (data.productos && data.productos.length > 0) {
        const stmtProductos = await db.prepareAsync(
          'INSERT INTO catalogo_productos (id, tipo, nombre_comercial) VALUES ($id, $tipo, $nombre_comercial)'
        );
        for (const producto of data.productos) {
          await stmtProductos.executeAsync({
            $id: producto.id,
            $tipo: producto.tipo,
            $nombre_comercial: producto.nombre_comercial
          });
        }
        await stmtProductos.finalizeAsync();
      }
    });

    console.log('Catálogos sincronizados y guardados exitosamente de forma local.');

  } catch (error) {
    console.error('Fallo al sincronizar catálogos:', error);
    // Lanzamos un error descriptivo para que la interfaz (ej. Pantalla de Login) lo capture
    throw new Error('No se pudieron descargar los catálogos, verifique su conexión al servidor.');
  }
};
