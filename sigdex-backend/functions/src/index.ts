import * as functions from 'firebase-functions';
import express, { Request, Response } from 'express';
import cors from 'cors';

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
app.get('/api/catalogos/seed', async (req: Request, res: Response) => {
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
app.post('/api/sync/up', async (req: Request, res: Response) => {
  try {
    // 1. Validación estricta del payload entrante usando Zod (convierte strings a Date/Prisma.Decimal automáticamente)
    const payload = SyncPayloadSchema.parse(req.body);

    // Contadores y registros de auditoría de errores
    const results = {
      bitacorasExploracion: { success: 0, failed: [] as string[] },
      bitacorasControlFocos: { success: 0, failed: [] as string[] },
      reportesMonitoreo: { success: 0, failed: [] as string[] },
    };

    // 2. Procesar BitacorasExploracion (Idempotencia)
    for (const item of payload.bitacorasExploracion) {
      try {
        await prisma.bitacoraExploracion.upsert({
          where: { id: item.id },
          update: {}, // No sobreescribir si ya existe (regla Offline-First estricta)
          create: item,
        });
        results.bitacorasExploracion.success++;
      } catch (err) {
        console.error(`Fallo al sincronizar BitacoraExploracion [${item.id}]:`, err);
        results.bitacorasExploracion.failed.push(item.id);
      }
    }

    // 3. Procesar BitacorasControlFoco con sus relaciones
    for (const item of payload.bitacorasControlFocos) {
      try {
        await prisma.bitacoraControlFoco.upsert({
          where: { id: item.id },
          update: {},
          create: item,
        });
        results.bitacorasControlFocos.success++;
      } catch (err) {
        console.error(`Fallo al sincronizar BitacoraControlFoco [${item.id}]:`, err);
        results.bitacorasControlFocos.failed.push(item.id);
      }
    }

    // 4. Procesar ReportesMonitoreo
    for (const item of payload.reportesMonitoreo) {
      try {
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

    // 5. Devolver resultados de la sincronización
    res.status(200).json({
      status: 'success',
      message: 'Sincronización procesada',
      results
    });
  } catch (error) {
    console.error('Error de validación o ejecución general en /api/sync/up:', error);
    res.status(400).json({
      status: 'error',
      message: 'Payload inválido o fallo estructural en la sincronización',
      error: error instanceof Error ? error.message : String(error)
    });
  } finally {
    // Protección del pool de MySQL en Laragon (cerrar conexión explícita)
    await prisma.$disconnect();
  }
});

// Nota: Nunca se invoca a prisma.$disconnect(), dejando a Prisma la óptima gestión por Pooling (en Singleton) para Cloud Functions

// Exportación mediante el SDK de Firebase
export const api = functions.https.onRequest(app);
