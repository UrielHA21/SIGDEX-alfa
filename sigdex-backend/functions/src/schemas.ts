import { z } from 'zod';
import { Prisma } from '@prisma/client';

// Transformadores básicos
const dateStringSchema = z.string().transform((str) => new Date(str));
const optionalDateStringSchema = z.string().transform((str) => new Date(str)).optional().nullable();

// Transformador para Prisma.Decimal requerido por reglas de arquitectura
const optionalDecimalSchema = z.union([z.number(), z.string()]).transform((val) => new Prisma.Decimal(val)).optional().nullable();

// Esquemas de validación por cada tipo de bitácora
export const BitacoraExploracionSchema = z.object({
  id: z.string().uuid(),
  folio_fisico: z.string().nullable().optional(),
  id_historial_predio: z.string(),
  id_tecnico: z.string(),
  fecha_exploracion: dateStringSchema,
  etapa_fenologica: z.string(),
  vigencia_exploracion: z.string(),
  estatus_area_explorada: z.string(),
  no_plantas_exploradas: z.number().int(),
  no_plantas_infectadas: z.number().int(),
  toma_muestra_diagnostico: z.boolean(),
  observaciones: z.string().nullable().optional(),
  firma_timestamp: optionalDateStringSchema,
  firma_evidencia: z.string().nullable().optional(),
});

export const ReporteMonitoreoSchema = z.object({
  id: z.string().uuid(),
  folio_fisico: z.string().nullable().optional(),
  id_historial_predio: z.string(),
  id_tecnico: z.string(),
  fecha_monitoreo: dateStringSchema,
  plaga_objetivo: z.string(),
  tipo_trampa: z.string().nullable().optional(),
  trampas_revisadas: z.number().int().nullable().optional(),
  capturas_totales: z.number().int(),
  observaciones: z.string().nullable().optional(),
  firma_timestamp: optionalDateStringSchema,
  firma_evidencia: z.string().nullable().optional(),
});

// Sub-esquemas para relaciones anidadas de BitacoraControlFoco
const ControlFocoCoordenadaSchema = z.object({
  id: z.string().uuid(),
  latitud: optionalDecimalSchema,
  longitud: optionalDecimalSchema,
  etapa_fenologica: z.string(),
});

const ControlFocoProductoSchema = z.object({
  id: z.string().uuid(),
  id_producto: z.string(),
  dosis: z.string(),
});

const ControlFocoInsumoSchema = z.object({
  id: z.string().uuid(),
  id_producto: z.string(),
  cantidad: z.number().int(),
});

// Transformamos los arreglos anidados a la estructura de "create" esperada por Prisma
export const BitacoraControlFocoSchema = z.object({
  id: z.string().uuid(),
  folio_fisico: z.string().nullable().optional(),
  id_historial_predio: z.string(),
  id_tecnico: z.string(),
  fecha_actividad: dateStringSchema,
  observaciones: z.string().nullable().optional(),
  firma_timestamp: optionalDateStringSchema,
  firma_evidencia: z.string().nullable().optional(),
  
  // Relaciones anidadas opcionales
  coordenadas: z.array(ControlFocoCoordenadaSchema).optional(),
  productos: z.array(ControlFocoProductoSchema).optional(),
  insumos: z.array(ControlFocoInsumoSchema).optional(),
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
export const SyncPayloadSchema = z.object({
  bitacorasExploracion: z.array(BitacoraExploracionSchema).default([]),
  bitacorasControlFocos: z.array(BitacoraControlFocoSchema).default([]),
  reportesMonitoreo: z.array(ReporteMonitoreoSchema).default([]),
});
