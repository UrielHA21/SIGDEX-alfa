"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SyncPayloadSchema = exports.BitacoraControlFocoSchema = exports.ReporteMonitoreoSchema = exports.BitacoraExploracionSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
// Transformadores básicos
const dateStringSchema = zod_1.z.string().transform((str) => new Date(str));
const optionalDateStringSchema = zod_1.z.string().transform((str) => new Date(str)).optional().nullable();
// Transformador para Prisma.Decimal requerido por reglas de arquitectura
const optionalDecimalSchema = zod_1.z.union([zod_1.z.number(), zod_1.z.string()]).transform((val) => new client_1.Prisma.Decimal(val)).optional().nullable();
// Esquemas de validación por cada tipo de bitácora
exports.BitacoraExploracionSchema = zod_1.z.object({
    id: zod_1.z.string().uuid(),
    folio_fisico: zod_1.z.string().nullable().optional(),
    id_historial_predio: zod_1.z.string(),
    id_tecnico: zod_1.z.string(),
    fecha_exploracion: dateStringSchema,
    etapa_fenologica: zod_1.z.string(),
    vigencia_exploracion: zod_1.z.string(),
    estatus_area_explorada: zod_1.z.string(),
    no_plantas_exploradas: zod_1.z.number().int(),
    no_plantas_infectadas: zod_1.z.number().int(),
    toma_muestra_diagnostico: zod_1.z.boolean(),
    observaciones: zod_1.z.string().nullable().optional(),
    firma_timestamp: optionalDateStringSchema,
    firma_evidencia: zod_1.z.string().nullable().optional(),
});
exports.ReporteMonitoreoSchema = zod_1.z.object({
    id: zod_1.z.string().uuid(),
    folio_fisico: zod_1.z.string().nullable().optional(),
    id_historial_predio: zod_1.z.string(),
    id_tecnico: zod_1.z.string(),
    fecha_monitoreo: dateStringSchema,
    plaga_objetivo: zod_1.z.string(),
    tipo_trampa: zod_1.z.string().nullable().optional(),
    trampas_revisadas: zod_1.z.number().int().nullable().optional(),
    capturas_totales: zod_1.z.number().int(),
    observaciones: zod_1.z.string().nullable().optional(),
    firma_timestamp: optionalDateStringSchema,
    firma_evidencia: zod_1.z.string().nullable().optional(),
});
// Sub-esquemas para relaciones anidadas de BitacoraControlFoco
const ControlFocoCoordenadaSchema = zod_1.z.object({
    id: zod_1.z.string().uuid(),
    latitud: optionalDecimalSchema,
    longitud: optionalDecimalSchema,
    etapa_fenologica: zod_1.z.string(),
});
const ControlFocoProductoSchema = zod_1.z.object({
    id: zod_1.z.string().uuid(),
    id_producto: zod_1.z.string(),
    dosis: zod_1.z.string(),
});
const ControlFocoInsumoSchema = zod_1.z.object({
    id: zod_1.z.string().uuid(),
    id_producto: zod_1.z.string(),
    cantidad: zod_1.z.number().int(),
});
// Transformamos los arreglos anidados a la estructura de "create" esperada por Prisma
exports.BitacoraControlFocoSchema = zod_1.z.object({
    id: zod_1.z.string().uuid(),
    folio_fisico: zod_1.z.string().nullable().optional(),
    id_historial_predio: zod_1.z.string(),
    id_tecnico: zod_1.z.string(),
    fecha_actividad: dateStringSchema,
    observaciones: zod_1.z.string().nullable().optional(),
    firma_timestamp: optionalDateStringSchema,
    firma_evidencia: zod_1.z.string().nullable().optional(),
    // Relaciones anidadas opcionales
    coordenadas: zod_1.z.array(ControlFocoCoordenadaSchema).optional(),
    productos: zod_1.z.array(ControlFocoProductoSchema).optional(),
    insumos: zod_1.z.array(ControlFocoInsumoSchema).optional(),
}).transform((data) => {
    const { coordenadas, productos, insumos, ...rest } = data;
    return {
        ...rest,
        ...(coordenadas && coordenadas.length > 0 ? { coordenadas: { create: coordenadas } } : {}),
        ...(productos && productos.length > 0 ? { productos: { create: productos } } : {}),
        ...(insumos && insumos.length > 0 ? { insumos: { create: insumos } } : {})
    };
});
// Schema principal del payload
exports.SyncPayloadSchema = zod_1.z.object({
    bitacorasExploracion: zod_1.z.array(exports.BitacoraExploracionSchema).default([]),
    bitacorasControlFocos: zod_1.z.array(exports.BitacoraControlFocoSchema).default([]),
    reportesMonitoreo: zod_1.z.array(exports.ReporteMonitoreoSchema).default([]),
});
//# sourceMappingURL=schemas.js.map