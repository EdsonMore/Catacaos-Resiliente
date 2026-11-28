import type { ReportReason } from '@/api/endpoints';
import type {
  AlertLevel,
  FavorStatus,
  FavorType,
  FavorUrgency,
  OficioCategory,
  ReportCategory,
  ResourceType,
  ServiceType,
  ShelterStatus,
  SyncStatus,
  WaterLevel,
} from '@/types';
import type { IconName } from './icons';

export const oficioLabel: Record<OficioCategory, string> = {
  gasfiteria: 'Gasfitería',
  carpinteria: 'Carpintería',
  electricidad: 'Electricidad',
  cerrajeria: 'Cerrajería',
  clases: 'Clases',
  paseador_mascotas: 'Paseador de mascotas',
  otro: 'Otro',
};

export const reportReasonLabel: Record<ReportReason, string> = {
  acoso: 'Acoso',
  spam: 'Spam',
  contenido_inapropiado: 'Contenido inapropiado',
  datos_falsos: 'Datos falsos',
  otro: 'Otro',
};

export const favorTypeLabel: Record<FavorType, string> = {
  herramienta: 'Préstamo de herramienta',
  ayuda_temporal: 'Ayuda temporal',
  donacion_materiales: 'Donación de materiales',
  intercambio_habilidades: 'Intercambio de habilidades',
  movilidad_solidaria: 'Movilidad solidaria',
  otros: 'Otros',
};

export const favorStatusLabel: Record<FavorStatus, string> = {
  abierta: 'Abierta',
  en_curso: 'En curso',
  cerrada: 'Cerrada',
  cancelada: 'Cancelada',
};

export const favorUrgencyLabel: Record<FavorUrgency, string> = {
  normal: 'Normal',
  urgente: 'Urgente',
  emergencia: 'Emergencia',
};

export const syncStatusLabel: Record<SyncStatus, string> = {
  pendiente: 'Pendiente de envío',
  enviado: 'Enviado',
  error: 'Error al enviar',
};

export const resourceLabel: Record<ResourceType, string> = {
  agua: 'Agua',
  medicinas: 'Medicinas',
  generador: 'Generador',
  transporte: 'Transporte',
  alimentos: 'Alimentos',
  otro: 'Otro',
};

export const serviceLabel: Record<ServiceType, string> = {
  salud: 'Salud',
  bomberos: 'Bomberos',
  policia: 'Policía',
  grupo_apoyo: 'Grupo de apoyo',
  refugio: 'Refugio',
  otro: 'Otro',
};

export const favorTypeBackground: Record<FavorType, string> = {
  herramienta: '#FFF7EC',
  ayuda_temporal: '#FFF7EC',
  donacion_materiales: '#FFF7EC',
  intercambio_habilidades: '#FFF7EC',
  movilidad_solidaria: '#FFF7EC',
  otros: '#FFF7EC',
};

// =====================================================================
// CATACAOS-RESILIENTE
// =====================================================================

// Orden = prioridad: lo que pone una vida en riesgo va primero.
export const REPORT_CATEGORIES: ReportCategory[] = [
  'persona_atrapada',
  'vivienda_riesgo',
  'calle_inundada',
  'desague_colapsado',
  'sin_agua',
  'otro',
];

export const reportCategoryLabel: Record<ReportCategory, string> = {
  persona_atrapada: 'Persona atrapada',
  vivienda_riesgo: 'Vivienda colapsada o en riesgo',
  calle_inundada: 'Calle inundada',
  desague_colapsado: 'Colapso de desagüe',
  sin_agua: 'Falta de agua potable',
  otro: 'Vecino en riesgo / otro',
};

export const reportCategoryIcon: Record<ReportCategory, IconName> = {
  persona_atrapada: 'body-outline',
  vivienda_riesgo: 'home-outline',
  calle_inundada: 'water-outline',
  desague_colapsado: 'warning-outline',
  sin_agua: 'beaker-outline',
  otro: 'alert-circle-outline',
};

export const WATER_LEVELS: WaterLevel[] = ['bajo_rodilla', 'rodilla', 'cintura', 'pecho'];

export const waterLevelLabel: Record<WaterLevel, string> = {
  bajo_rodilla: 'Bajo las rodillas',
  rodilla: 'A las rodillas',
  cintura: 'A la cintura',
  pecho: 'Al pecho o más',
};

// Minutos sin voluntarios antes de re-avisar a toda la zona. Espejo de
// public.fn_minutos_escalamiento (supabase/migrations/0040): si cambias uno, cambia el otro.
export function escalationMinutes(category: ReportCategory, waterLevel: WaterLevel | null): number {
  switch (category) {
    case 'persona_atrapada':
      return 5;
    case 'vivienda_riesgo':
      return 10;
    case 'calle_inundada':
      return waterLevel === 'cintura' || waterLevel === 'pecho' ? 15 : 45;
    case 'desague_colapsado':
      return 30;
    case 'sin_agua':
      return 60;
    default:
      return 15;
  }
}

export const alertLevelLabel: Record<AlertLevel, string> = {
  amarillo: 'Aviso amarillo',
  naranja: 'Alerta naranja',
  rojo: 'Alerta roja',
};

export const alertLevelColor: Record<AlertLevel, { bg: string; fg: string }> = {
  amarillo: { bg: '#FFF4CC', fg: '#6B4E00' },
  naranja: { bg: '#E8590C', fg: '#FFFFFF' },
  rojo: { bg: '#B3261E', fg: '#FFFFFF' },
};

export const shelterStatusLabel: Record<ShelterStatus, string> = {
  abierto: 'Abierto',
  lleno: 'Lleno',
  cerrado: 'Cerrado',
};

export const shelterServiceLabel: Record<string, string> = {
  agua: 'Agua',
  alimentos: 'Alimentos',
  primeros_auxilios: 'Primeros auxilios',
  camas: 'Camas',
  banos: 'Baños',
};
