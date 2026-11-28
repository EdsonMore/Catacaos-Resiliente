import type { Request, Response, NextFunction } from 'express';
import { z, ZodSchema } from 'zod';

/**
 * Middleware de orden superior para validar datos de la solicitud HTTP con esquemas Zod.
 * @param schema Esquema Zod a validar
 * @param source Origen de los datos ('body', 'query', 'params')
 */
export function validate<T>(
  schema: ZodSchema<T>,
  source: 'body' | 'query' | 'params' = 'body'
) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const dataToValidate = req[source];
      const parsed = schema.parse(dataToValidate);
      req[source] = parsed;
      next();
    } catch (error) {
      next(error);
    }
  };
}

// ============================================================================
// ESQUEMAS ENUM (Sincronizados con PostgreSQL)
// ============================================================================

export const emergencyStatusSchema = z.enum(['inactiva', 'activa']);

export const resourceTypeSchema = z.enum([
  'agua',
  'medicinas',
  'generador',
  'transporte',
  'alimentos',
  'otro',
]);

export const resourceKindSchema = z.enum(['pedido', 'oferta']);

// Coordenadas geográficas
export const latitudeSchema = z
  .number()
  .min(-90, 'Latitud mínima: -90')
  .max(90, 'Latitud máxima: 90');

export const longitudeSchema = z
  .number()
  .min(-180, 'Longitud mínima: -180')
  .max(180, 'Longitud máxima: 180');

// POST /sos: las coordenadas son opcionales (sin GPS se usa la ubicación guardada); nunca se rechaza por eso.
export const sosSchema = z.object({
  lat: latitudeSchema.nullable().optional(),
  lng: longitudeSchema.nullable().optional(),
  note: z.string().trim().max(200).nullable().optional(),
});
export type SosDTO = z.infer<typeof sosSchema>;

// GET /health-centers?lat=&lng=&radius_km= (query llega como texto).
export const healthCentersQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radius_km: z.coerce.number().min(0.5).max(30).default(5),
});

// ============================================================================
// DTOs PARA PERFIL Y AVISOS
// ============================================================================

export const saveMyLocationSchema = z.object({
  lat: latitudeSchema,
  lng: longitudeSchema,
  address: z.string().max(300, 'La dirección no puede exceder 300 caracteres').default(''),
});
export type SaveMyLocationDTO = z.infer<typeof saveMyLocationSchema>;

export const listNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  offset: z.coerce.number().int().min(0).default(0),
  unread: z.enum(['true', 'false']).optional(),
});
export type ListNotificationsQueryDTO = z.infer<typeof listNotificationsQuerySchema>;

export const notificationIdParamSchema = z.object({
  id: z.string().uuid('id debe ser un UUID válido'),
});

// ============================================================================
// DTOs PARA REPORTES DE VULNERABILIDAD Y EMERGENCIAS
// ============================================================================

export const createCriticalResourceSchema = z.object({
  zone_id: z.string().uuid('zone_id debe ser un UUID válido').nullable().optional(),
  kind: resourceKindSchema,
  resource: resourceTypeSchema,
  quantity: z.number().positive('La cantidad debe ser mayor a 0').nullable().optional(),
  notes: z.string().max(500, 'Las notas no pueden exceder 500 caracteres').nullable().optional(),
  status: z.enum(['abierto', 'cubierto', 'cancelado']).default('abierto'),
});
export type CreateCriticalResourceDTO = z.infer<typeof createCriticalResourceSchema>;

export const toggleEmergencyStateSchema = z.object({
  zone_id: z.string().uuid('zone_id debe ser un UUID válido'),
  status: emergencyStatusSchema,
  reason: z.string().min(5, 'Se requiere un motivo explicativo para la emergencia').max(500, 'El motivo no puede exceder 500 caracteres'),
});
export type ToggleEmergencyStateDTO = z.infer<typeof toggleEmergencyStateSchema>;

export const activateEmergencySchema = z.object({
  zone_id: z.string().uuid('zone_id debe ser un UUID válido'),
  reason: z.string().min(3, 'Se requiere un motivo explicativo para activar la emergencia').max(500, 'El motivo no puede exceder 500 caracteres'),
});
export type ActivateEmergencyDTO = z.infer<typeof activateEmergencySchema>;

export const deactivateEmergencySchema = z.object({
  zone_id: z.string().uuid('zone_id debe ser un UUID válido'),
  reason: z.string().max(500, 'El motivo no puede exceder 500 caracteres').optional(),
});
export type DeactivateEmergencyDTO = z.infer<typeof deactivateEmergencySchema>;

// Mismos valores que los CHECK de vulnerability_reports (supabase/migrations/0001).
export const reportCategorySchema = z.enum([
  'persona_atrapada',
  'vivienda_riesgo',
  'calle_inundada',
  'desague_colapsado',
  'sin_agua',
  'otro',
]);
export const waterLevelSchema = z.enum(['bajo_rodilla', 'rodilla', 'cintura', 'pecho']);

export const createWeatherAlertSchema = z.object({
  level: z.enum(['amarillo', 'naranja', 'rojo']),
  title: z.string().trim().min(5).max(140),
  description: z.string().trim().max(1000).nullable().optional(),
  source: z.string().trim().max(60).default('SENAMHI'),
  source_url: z.string().url().max(300).nullable().optional(),
  valid_until: z.string().datetime({ offset: true }),
  // true = para toda la región (solo admin); false = para la zona de quien la publica.
  regional: z.boolean().default(false),
  forecast_mm: z.number().min(0).max(2000).nullable().optional(),
  observed_mm: z.number().min(0).max(2000).nullable().optional(),
  observed_station: z.string().trim().max(80).nullable().optional(),
  observed_at: z.string().datetime({ offset: true }).nullable().optional(),
});
export type CreateWeatherAlertDTO = z.infer<typeof createWeatherAlertSchema>;

const sourceSchema = z.string().trim().min(3, 'Indica la fuente oficial (ANA, SENAMHI, INDECI...)').max(120);

export const createRiverReadingSchema = z.object({
  name: z.string().trim().min(3).max(80),
  kind: z.enum(['rio', 'quebrada']).default('rio'),
  station: z.string().trim().max(80).nullable().optional(),
  flow_m3s: z.number().min(0).max(100000).nullable().optional(),
  threshold_orange_m3s: z.number().positive().max(100000).nullable().optional(),
  threshold_red_m3s: z.number().positive().max(100000).nullable().optional(),
  level: z.enum(['normal', 'amarillo', 'naranja', 'rojo']).default('normal'),
  notes: z.string().trim().max(500).nullable().optional(),
  measured_at: z.string().datetime({ offset: true }),
  source: sourceSchema,
  source_url: z.string().url().max(300).nullable().optional(),
});
export type CreateRiverReadingDTO = z.infer<typeof createRiverReadingSchema>;

export const createGroupSchema = z.object({
  name: z.string().trim().min(3).max(60),
  sector: z.string().trim().max(60).nullable().optional(),
});
export const joinGroupSchema = z.object({ code: z.string().trim().min(8).max(12) });
export const createGroupPostSchema = z.object({ body: z.string().trim().min(1).max(500) });

export const createPetReportSchema = z.object({
  kind: z.enum(['perdida', 'encontrada']),
  species: z.enum(['perro', 'gato', 'otro']),
  description: z.string().trim().min(5).max(500),
  sector: z.string().trim().max(80).nullable().optional(),
  lat: latitudeSchema.nullable().optional(),
  lng: longitudeSchema.nullable().optional(),
  photo_url: z.string().url().max(400).nullable().optional(),
  contact_phone: z.string().trim().regex(/^[0-9 +]{6,15}$/, 'Teléfono no válido').nullable().optional(),
});
export type CreatePetReportDTO = z.infer<typeof createPetReportSchema>;

export const contentReportSchema = z.object({
  target_type: z.enum(['group_post', 'pet_report']),
  target_id: z.string().uuid(),
  reason: z.enum(['inapropiado', 'falso', 'datos_personales', 'acoso', 'spam', 'otro']),
  details: z.string().trim().max(300).nullable().optional(),
});
export type ContentReportDTO = z.infer<typeof contentReportSchema>;

export const reviewContentSchema = z.object({ decision: z.enum(['mantener', 'retirar']) });

export const createSupplyPointSchema = z.object({
  kind: z.enum(['cisterna', 'acopio', 'viveres']),
  name: z.string().trim().min(3).max(120),
  address: z.string().trim().min(3).max(200),
  lat: latitudeSchema.nullable().optional(),
  lng: longitudeSchema.nullable().optional(),
  schedule: z.string().trim().max(120).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
  source: sourceSchema,
  source_url: z.string().url().max(300).nullable().optional(),
});
export type CreateSupplyPointDTO = z.infer<typeof createSupplyPointSchema>;
export const updateSupplyPointSchema = z.object({ active: z.boolean() });

export const pushTokenSchema = z.object({
  token: z.string().trim().min(10).max(200),
  platform: z.enum(['ios', 'android']),
});

export const createEmergencyReportSchema = z.object({
  zone_id: z.string().uuid('zone_id debe ser un UUID válido').nullable().optional(),
  lat: latitudeSchema.nullable().optional(),
  lng: longitudeSchema.nullable().optional(),
  approx_lat: latitudeSchema.nullable().optional(),
  approx_lng: longitudeSchema.nullable().optional(),
  description: z.string().min(5, 'La descripción debe tener al menos 5 caracteres').max(1000, 'La descripción no puede exceder 1000 caracteres'),
  needs: z.array(z.string().max(50)).max(20).default([]),
  is_anonymous: z.boolean().default(false),
  affected_name: z.string().trim().max(100).nullable().optional(),
  location_detail: z.string().trim().max(200).nullable().optional(),
  category: reportCategorySchema.optional(),
  water_level: waterLevelSchema.nullable().optional(),
  // Hora en que el vecino lo capturó (reportes guardados sin señal). La base la acota a las últimas 6 h.
  reported_at: z.string().datetime({ offset: true }).nullable().optional(),
  // Ruta en el bucket privado report-photos: "<id del vecino>/<uuid>.jpg".
  photo_path: z
    .string()
    .regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/, 'Ruta de foto no válida')
    .nullable()
    .optional(),
});
export type CreateEmergencyReportDTO = z.infer<typeof createEmergencyReportSchema>;

// ============================================================================
// DTOs PARA SINCRONIZACIÓN OFFLINE
// ============================================================================

export const syncOperationSchema = z.object({
  client_id: z.string().uuid('client_id debe ser un UUID válido'),
  operation: z.string().min(1, 'operation es requerida').max(50),
  payload: z.record(z.string(), z.unknown()),
});
export type SyncOperationDTO = z.infer<typeof syncOperationSchema>;

// Tope por envio: cada operacion hace consultas a la base. La app manda bloques de 50.
export const MAX_SYNC_OPERATIONS = 200;
export const syncBatchSchema = z.union([
  z.array(syncOperationSchema).max(MAX_SYNC_OPERATIONS),
  z.object({
    operations: z.array(syncOperationSchema).max(MAX_SYNC_OPERATIONS),
  }),
]);
export type SyncBatchDTO = z.infer<typeof syncBatchSchema>;

