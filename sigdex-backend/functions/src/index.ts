import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';

// Inicializar Firebase Admin SDK (usa credenciales del entorno del emulador automáticamente)
if (!admin.apps.length) {
  admin.initializeApp();
}

// Asume que la importación es correcta según el entorno (ajusta la ruta si utils está en otra raíz)
import prisma from '../../utils/prisma';
import { SyncPayloadSchema } from './schemas';

const app = express();

// Middlewares
app.use(cors({ origin: true }));
app.use(express.json());

// Endpoint 1: Healthcheck
app.get('/health', async (req: Request, res: Response) => {
  try {
    // Consulta ligera con Prisma para validar si la base de datos está activa
    await prisma.$queryRawUnsafe('SELECT 1');

    res.status(200).json({
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error en healthcheck de base de datos:', error);
    res.status(500).json({
      status: 'error',
      message: 'Fallo al conectar con la base de datos',
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

// Endpoint 2: Catálogos para Seed Offline-First
app.get('/catalogos/seed', async (req: Request, res: Response) => {
  try {
    // Uso estricto de Promise.all() para ejecutar paralelamente las tres consultas sin bloquear el event loop
    const [tecnicos, predios, productos] = await Promise.all([
      prisma.tecnico.findMany(),
      prisma.historialPredio.findMany(),
      prisma.catalogoProducto.findMany()
    ]);

    res.status(200).json({
      tecnicos,
      predios,
      productos
    });
  } catch (error) {
    console.error('Error al descargar los catálogos (Offline-First):', error);
    res.status(500).json({
      status: 'error',
      message: 'Hubo un fallo generando el payload de seed (error interno en servidor).',
      error: error instanceof Error ? error.message : String(error)
    });
  }
});

// Endpoint 3: Sincronización UP (Recibe registros del móvil)
app.post('/sync/up', async (req: Request, res: Response): Promise<void> => {
  // ── 1. Verificación del Token Bearer ────────────────────────────────────
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ status: 'error', message: 'Token de autenticación no proporcionado.' });
    return;
  }

  const idToken = authHeader.split('Bearer ')[1];
  let decodedToken: admin.auth.DecodedIdToken;
  try {
    decodedToken = await admin.auth().verifyIdToken(idToken);
  } catch (err) {
    res.status(403).json({ status: 'error', message: 'Token inválido o expirado.' });
    return;
  }

  // ── 2. Resolución de Identidad: uid_firebase → id interno (UUID) ─────────
  const tecnico = await prisma.tecnico.findUnique({
    where: { uid_firebase: decodedToken.uid },
  });
  if (!tecnico) {
    res.status(404).json({
      status: 'error',
      message: `Técnico con uid_firebase='${decodedToken.uid}' no encontrado en la base de datos.`,
    });
    return;
  }

  try {
    // ── 3. Validación del payload con Zod ─────────────────────────────────
    const payload = SyncPayloadSchema.parse(req.body);

    const results = {
      bitacorasExploracion: { success: 0, failed: [] as string[] },
      bitacorasControlFocos: { success: 0, failed: [] as string[] },
      reportesMonitoreo: { success: 0, failed: [] as string[] },
    };

    // ── 4. BitacorasExploracion: inyectar id_tecnico real e idempotencia ──
    for (const item of payload.bitacorasExploracion) {
      try {
        // Sobreescribir con el UUID interno resuelto del técnico
        item.id_tecnico = tecnico.id;

        await prisma.bitacoraExploracion.upsert({
          where: { id: item.id },
          update: {},
          create: item,
        });
        results.bitacorasExploracion.success++;
      } catch (err) {
        console.error(`Fallo al sincronizar BitacoraExploracion [${item.id}]:`, err);
        results.bitacorasExploracion.failed.push(item.id);
      }
    }

    // ── 5. BitacorasControlFoco: Nested Write con coordenadas y productos ──
    for (const item of payload.bitacorasControlFocos) {
      try {
        // Construir el create anidado desde el payload plano del móvil
        const createData: any = {
          id: item.id,
          id_historial_predio: item.id_historial_predio,
          id_tecnico: tecnico.id,                       // UUID real resuelto del token
          fecha_actividad: item.fecha_actividad,         // Ya convertido a Date por Zod
          observaciones: item.observaciones ?? null,
          folio_fisico: item.folio_fisico ?? null,
        };

        // ── Coordenadas GPS (payload plano del móvil) ─────────────────────
        if (item.latitud !== undefined && item.longitud !== undefined) {
          createData.coordenadas = {
            create: {
              id: randomUUID(),
              latitud: new Prisma.Decimal(item.latitud),
              longitud: new Prisma.Decimal(item.longitud),
              etapa_fenologica: item.etapa_fenologica ?? 'N/A',
            },
          };
        }

        // ── Producto aplicado (payload plano del móvil) ───────────────────
        if (item.id_producto_aplicado && item.dosis_aplicada) {
          createData.productos = {
            create: {
              id: randomUUID(),
              id_producto: item.id_producto_aplicado,
              dosis: item.dosis_aplicada,
            },
          };
        }

        // ── Relaciones anidadas legacy (si vienen del formato antiguo) ────
        if (item.coordenadas && item.coordenadas.length > 0) {
          createData.coordenadas = { create: item.coordenadas };
        }
        if (item.productos && item.productos.length > 0) {
          createData.productos = { create: item.productos };
        }
        if (item.insumos && item.insumos.length > 0) {
          createData.insumos = { create: item.insumos };
        }

        console.log(`[DEBUG] BitacoraControlFoco create payload [${item.id}]:`, JSON.stringify(createData, null, 2));

        await prisma.bitacoraControlFoco.upsert({
          where: { id: item.id },
          update: {},            // Idempotente: no sobreescribir si ya existe
          create: createData,
        });
        results.bitacorasControlFocos.success++;
      } catch (err) {
        console.error(`Fallo al sincronizar BitacoraControlFoco [${item.id}]:`, err);
        results.bitacorasControlFocos.failed.push(item.id);
      }
    }

    // ── 6. ReportesMonitoreo: inyectar id_tecnico real ───────────────────
    for (const item of payload.reportesMonitoreo) {
      try {
        item.id_tecnico = tecnico.id;

        await prisma.reporteMonitoreo.upsert({
          where: { id: item.id },
          update: {},
          create: item,
        });
        results.reportesMonitoreo.success++;
      } catch (err) {
        console.error(`Fallo al sincronizar ReporteMonitoreo [${item.id}]:`, err);
        results.reportesMonitoreo.failed.push(item.id);
      }
    }

    res.status(200).json({
      status: 'success',
      message: 'Sincronización procesada',
      tecnico_resuelto: tecnico.nombre,
      results,
    });
  } catch (error) {
    console.error('Error de validación o ejecución general en /sync/up:', error);
    res.status(400).json({
      status: 'error',
      message: 'Payload inválido o fallo estructural en la sincronización',
      error: error instanceof Error ? error.message : String(error),
    });
  } finally {
    await prisma.$disconnect();
  }
});

// Nota: Nunca se invoca a prisma.$disconnect(), dejando a Prisma la óptima gestión por Pooling (en Singleton) para Cloud Functions

// Exportación mediante el SDK de Firebase
export const api = functions.https.onRequest(app);
