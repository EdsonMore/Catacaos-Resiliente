export type UserStatus = 'active' | 'suspended' | 'deleted';
export type ServiceType = 'salud' | 'bomberos' | 'policia' | 'grupo_apoyo' | 'refugio' | 'otro';
export type ResourceType = 'agua' | 'medicinas' | 'generador' | 'transporte' | 'alimentos' | 'otro';
export type ResourceKind = 'pedido' | 'oferta';
export type ReportStatus = 'activo' | 'resuelto' | 'oculto';
// Mismos valores que los CHECK de vulnerability_reports (supabase/migrations/0001).
export type ReportCategory =
  | 'sos'
  | 'persona_atrapada'
  | 'vivienda_riesgo'
  | 'calle_inundada'
  | 'desague_colapsado'
  | 'sin_agua'
  | 'otro';
export type WaterLevel = 'bajo_rodilla' | 'rodilla' | 'cintura' | 'pecho';
export type AlertLevel = 'amarillo' | 'naranja' | 'rojo';
export type ShelterStatus = 'abierto' | 'lleno' | 'cerrado';
