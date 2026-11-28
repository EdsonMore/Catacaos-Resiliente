import type {
  AlertLevel,
  ReportCategory,
  ResourceType,
  ServiceType,
  ShelterStatus,
  WaterLevel,
} from '@/types';
import type { IconName } from './icons';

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

// 'sos' no está en REPORT_CATEGORIES: solo lo crea el botón SOS, nunca el formulario.
export const reportCategoryLabel: Record<ReportCategory, string> = {
  sos: 'SOS · necesita ayuda ya',
  persona_atrapada: 'Persona atrapada',
  vivienda_riesgo: 'Vivienda colapsada o en riesgo',
  calle_inundada: 'Calle inundada',
  desague_colapsado: 'Colapso de desagüe',
  sin_agua: 'Falta de agua potable',
  otro: 'Vecino en riesgo / otro',
};

export const reportCategoryIcon: Record<ReportCategory, IconName> = {
  sos: 'megaphone-outline',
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
    case 'sos':
      return 3;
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
  naranja: { bg: '#8C3708', fg: '#FFFFFF' }, // 7.9:1
  rojo: { bg: '#8F1F17', fg: '#FFFFFF' }, // 8.8:1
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

// Capacidad de un albergue sin inventar datos: si la fuente no dio la ocupación, se dice.
export function shelterCapacityText(s: { capacity: number | null; capacity_unit: string; occupancy: number | null }): string | null {
  if (s.capacity == null) return null;
  if (s.occupancy == null) return `Capacidad: ${s.capacity} ${s.capacity_unit} · ocupación sin dato oficial`;
  return `${Math.max(s.capacity - s.occupancy, 0)} ${s.capacity_unit} libres de ${s.capacity}`;
}

// «Fuente: INDECI · 28 nov, 08:00»: todo dato oficial dice de dónde viene y de cuándo es.
export function sourceLine(source: string, iso: string): string {
  const d = new Date(iso);
  const cuando = Number.isNaN(d.getTime())
    ? ''
    : ` · ${d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}`;
  return `Fuente: ${source}${cuando}`;
}

export const riverLevelLabel: Record<'normal' | 'amarillo' | 'naranja' | 'rojo', string> = {
  normal: 'Normal',
  amarillo: 'Vigilancia (amarillo)',
  naranja: 'Alerta naranja',
  rojo: 'Alerta roja',
};

// Mismo criterio de contraste 7:1 que alertLevelColor.
export const riverLevelColor: Record<'normal' | 'amarillo' | 'naranja' | 'rojo', { bg: string; fg: string }> = {
  normal: { bg: '#E5F3EC', fg: '#1D5E40' },
  amarillo: { bg: '#FFF4CC', fg: '#5C4300' },
  naranja: { bg: '#8C3708', fg: '#FFFFFF' },
  rojo: { bg: '#8F1F17', fg: '#FFFFFF' },
};

export const contentReasonLabel: Record<'inapropiado' | 'falso' | 'datos_personales' | 'acoso' | 'spam' | 'otro', string> = {
  inapropiado: 'Contenido inapropiado',
  falso: 'Información falsa',
  datos_personales: 'Expone datos o ubicación de alguien',
  acoso: 'Acoso o amenaza',
  spam: 'Spam o estafa',
  otro: 'Otro motivo',
};
