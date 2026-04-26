"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.api = void 0;
const functions = __importStar(require("firebase-functions"));
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
// Asume que la importación es correcta según el entorno (ajusta la ruta si utils está en otra raíz)
const prisma_1 = __importDefault(require("../../utils/prisma"));
const schemas_1 = require("./schemas");
const app = (0, express_1.default)();
// Middlewares
app.use((0, cors_1.default)({ origin: true }));
app.use(express_1.default.json());
// Endpoint 1: Healthcheck
app.get('/health', async (req, res) => {
    try {
        // Consulta ligera con Prisma para validar si la base de datos está activa
        await prisma_1.default.$queryRawUnsafe('SELECT 1');
        res.status(200).json({
            status: 'ok',
            database: 'connected',
            timestamp: new Date().toISOString()
        });
    }
    catch (error) {
        console.error('Error en healthcheck de base de datos:', error);
        res.status(500).json({
            status: 'error',
            message: 'Fallo al conectar con la base de datos',
            error: error instanceof Error ? error.message : String(error)
        });
    }
});
// Endpoint 2: Catálogos para Seed Offline-First
app.get('/api/catalogos/seed', async (req, res) => {
    try {
        // Uso estricto de Promise.all() para ejecutar paralelamente las tres consultas sin bloquear el event loop
        const [tecnicos, predios, productos] = await Promise.all([
            prisma_1.default.tecnico.findMany(),
            prisma_1.default.historialPredio.findMany(),
            prisma_1.default.catalogoProducto.findMany()
        ]);
        res.status(200).json({
            tecnicos,
            predios,
            productos
        });
    }
    catch (error) {
        console.error('Error al descargar los catálogos (Offline-First):', error);
        res.status(500).json({
            status: 'error',
            message: 'Hubo un fallo generando el payload de seed (error interno en servidor).',
            error: error instanceof Error ? error.message : String(error)
        });
    }
});
// Endpoint 3: Sincronización UP (Recibe registros del móvil)
app.post('/api/sync/up', async (req, res) => {
    try {
        // 1. Validación estricta del payload entrante usando Zod (convierte strings a Date/Prisma.Decimal automáticamente)
        const payload = schemas_1.SyncPayloadSchema.parse(req.body);
        // Contadores y registros de auditoría de errores
        const results = {
            bitacorasExploracion: { success: 0, failed: [] },
            bitacorasControlFocos: { success: 0, failed: [] },
            reportesMonitoreo: { success: 0, failed: [] },
        };
        // 2. Procesar BitacorasExploracion (Idempotencia)
        for (const item of payload.bitacorasExploracion) {
            try {
                await prisma_1.default.bitacoraExploracion.upsert({
                    where: { id: item.id },
                    update: {}, // No sobreescribir si ya existe (regla Offline-First estricta)
                    create: item,
                });
                results.bitacorasExploracion.success++;
            }
            catch (err) {
                console.error(`Fallo al sincronizar BitacoraExploracion [${item.id}]:`, err);
                results.bitacorasExploracion.failed.push(item.id);
            }
        }
        // 3. Procesar BitacorasControlFoco con sus relaciones
        for (const item of payload.bitacorasControlFocos) {
            try {
                await prisma_1.default.bitacoraControlFoco.upsert({
                    where: { id: item.id },
                    update: {},
                    create: item,
                });
                results.bitacorasControlFocos.success++;
            }
            catch (err) {
                console.error(`Fallo al sincronizar BitacoraControlFoco [${item.id}]:`, err);
                results.bitacorasControlFocos.failed.push(item.id);
            }
        }
        // 4. Procesar ReportesMonitoreo
        for (const item of payload.reportesMonitoreo) {
            try {
                await prisma_1.default.reporteMonitoreo.upsert({
                    where: { id: item.id },
                    update: {},
                    create: item,
                });
                results.reportesMonitoreo.success++;
            }
            catch (err) {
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
    }
    catch (error) {
        console.error('Error de validación o ejecución general en /api/sync/up:', error);
        res.status(400).json({
            status: 'error',
            message: 'Payload inválido o fallo estructural en la sincronización',
            error: error instanceof Error ? error.message : String(error)
        });
    }
    finally {
        // Protección del pool de MySQL en Laragon (cerrar conexión explícita)
        await prisma_1.default.$disconnect();
    }
});
// Nota: Nunca se invoca a prisma.$disconnect(), dejando a Prisma la óptima gestión por Pooling (en Singleton) para Cloud Functions
// Exportación mediante el SDK de Firebase
exports.api = functions.https.onRequest(app);
//# sourceMappingURL=index.js.map