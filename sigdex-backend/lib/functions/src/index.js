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
const admin = __importStar(require("firebase-admin"));
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const crypto_1 = require("crypto");
const client_1 = require("@prisma/client");
// Inicializar Firebase Admin SDK (usa credenciales del entorno del emulador automáticamente)
if (!admin.apps.length) {
    admin.initializeApp();
}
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
app.get('/catalogos/seed', async (req, res) => {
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
app.post('/sync/up', async (req, res) => {
    // ── 1. Verificación del Token Bearer ────────────────────────────────────
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.status(401).json({ status: 'error', message: 'Token de autenticación no proporcionado.' });
        return;
    }
    const idToken = authHeader.split('Bearer ')[1];
    let decodedToken;
    try {
        decodedToken = await admin.auth().verifyIdToken(idToken);
    }
    catch (err) {
        res.status(403).json({ status: 'error', message: 'Token inválido o expirado.' });
        return;
    }
    // ── 2. Resolución de Identidad: uid_firebase → id interno (UUID) ─────────
    const tecnico = await prisma_1.default.tecnico.findUnique({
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
        const payload = schemas_1.SyncPayloadSchema.parse(req.body);
        const results = {
            bitacorasExploracion: { success: 0, failed: [] },
            bitacorasControlFocos: { success: 0, failed: [] },
            reportesMonitoreo: { success: 0, failed: [] },
        };
        // ── 4. BitacorasExploracion: inyectar id_tecnico real e idempotencia ──
        for (const item of payload.bitacorasExploracion) {
            try {
                // Sobreescribir con el UUID interno resuelto del técnico
                item.id_tecnico = tecnico.id;
                await prisma_1.default.bitacoraExploracion.upsert({
                    where: { id: item.id },
                    update: {},
                    create: item,
                });
                results.bitacorasExploracion.success++;
            }
            catch (err) {
                console.error(`Fallo al sincronizar BitacoraExploracion [${item.id}]:`, err);
                results.bitacorasExploracion.failed.push(item.id);
            }
        }
        // ── 5. BitacorasControlFoco: Nested Write con coordenadas y productos ──
        for (const item of payload.bitacorasControlFocos) {
            try {
                // Construir el create anidado desde el payload plano del móvil
                const createData = {
                    id: item.id,
                    id_historial_predio: item.id_historial_predio,
                    id_tecnico: tecnico.id, // UUID real resuelto del token
                    fecha_actividad: item.fecha_actividad, // Ya convertido a Date por Zod
                    observaciones: item.observaciones ?? null,
                    folio_fisico: item.folio_fisico ?? null,
                };
                // ── Coordenadas GPS (payload plano del móvil) ─────────────────────
                if (item.latitud !== undefined && item.longitud !== undefined) {
                    createData.coordenadas = {
                        create: {
                            id: (0, crypto_1.randomUUID)(),
                            latitud: new client_1.Prisma.Decimal(item.latitud),
                            longitud: new client_1.Prisma.Decimal(item.longitud),
                            etapa_fenologica: item.etapa_fenologica ?? 'N/A',
                        },
                    };
                }
                // ── Producto aplicado (payload plano del móvil) ───────────────────
                if (item.id_producto_aplicado && item.dosis_aplicada) {
                    createData.productos = {
                        create: {
                            id: (0, crypto_1.randomUUID)(),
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
                await prisma_1.default.bitacoraControlFoco.upsert({
                    where: { id: item.id },
                    update: {}, // Idempotente: no sobreescribir si ya existe
                    create: createData,
                });
                results.bitacorasControlFocos.success++;
            }
            catch (err) {
                console.error(`Fallo al sincronizar BitacoraControlFoco [${item.id}]:`, err);
                results.bitacorasControlFocos.failed.push(item.id);
            }
        }
        // ── 6. ReportesMonitoreo: inyectar id_tecnico real ───────────────────
        for (const item of payload.reportesMonitoreo) {
            try {
                item.id_tecnico = tecnico.id;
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
        res.status(200).json({
            status: 'success',
            message: 'Sincronización procesada',
            tecnico_resuelto: tecnico.nombre,
            results,
        });
    }
    catch (error) {
        console.error('Error de validación o ejecución general en /sync/up:', error);
        res.status(400).json({
            status: 'error',
            message: 'Payload inválido o fallo estructural en la sincronización',
            error: error instanceof Error ? error.message : String(error),
        });
    }
    finally {
        await prisma_1.default.$disconnect();
    }
});
// Nota: Nunca se invoca a prisma.$disconnect(), dejando a Prisma la óptima gestión por Pooling (en Singleton) para Cloud Functions
// Exportación mediante el SDK de Firebase
exports.api = functions.https.onRequest(app);
//# sourceMappingURL=index.js.map