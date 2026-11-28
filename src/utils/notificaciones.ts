import type { BackendNotification } from '@/api/endpoints';
import type { IconName } from '@/i18n/icons';
import { reportCategoryLabel } from '@/i18n/labels';
import type { ReportCategory } from '@/types';

const str = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);

// Tipos de aviso de la emergencia. Cualquier otro (filas antiguas en la base) se muestra como aviso genérico.
const notificationIcon: Partial<Record<BackendNotification['type'], IconName>> = {
  reporte_actualizado: 'checkmark-circle-outline',
  emergencia_activada: 'alert-circle-outline',
  reporte_emergencia: 'alert-circle-outline',
  reporte_atendido: 'shield-checkmark-outline',
  reporte_escalado: 'warning-outline',
  reporte_refuerzo: 'people-outline',
  sistema: 'notifications-outline',
};

// Los avisos de tipo 'sistema' dicen qué son en payload.kind.
const iconoPorKind: Record<string, IconName> = {
  alerta_temprana: 'rainy-outline',
  alerta_crecida: 'water-outline',
  emergencia_finalizada: 'checkmark-circle-outline',
  cuenta_suspendida: 'warning-outline',
  cuenta_baneada: 'ban-outline',
  cuenta_reactivada: 'checkmark-circle-outline',
};

export function iconForNotification(n: BackendNotification): IconName {
  const kind = str(n.payload.kind);
  if (n.type === 'sistema' && kind && iconoPorKind[kind]) return iconoPorKind[kind];
  return notificationIcon[n.type] ?? 'notifications-outline';
}

function describeSistema(n: BackendNotification): { title: string; detail: string | null } {
  switch (str(n.payload.kind)) {
    case 'alerta_temprana': {
      const nivel = n.payload.level === 'rojo' ? 'Alerta roja' : n.payload.level === 'naranja' ? 'Alerta naranja' : 'Aviso';
      return { title: `${nivel} de ${str(n.payload.source) ?? 'SENAMHI'}`, detail: str(n.payload.title) };
    }
    case 'alerta_crecida': {
      const nivel = n.payload.level === 'rojo' ? 'ALERTA ROJA' : 'Alerta naranja';
      const caudal = typeof n.payload.flow_m3s === 'number' ? `Caudal ${n.payload.flow_m3s} m³/s. ` : '';
      return { title: `${nivel}: ${str(n.payload.name) ?? 'crecida'}`, detail: `${caudal}Aléjate de riberas y cauces.` };
    }
    case 'emergencia_finalizada':
      return { title: 'La emergencia en tu zona terminó', detail: str(n.payload.reason) };
    case 'cuenta_suspendida':
      return { title: 'Tu cuenta está suspendida', detail: null };
    case 'cuenta_baneada':
      return { title: 'Tu cuenta fue bloqueada', detail: null };
    case 'cuenta_reactivada':
      return { title: 'Tu cuenta volvió a estar activa', detail: null };
    default:
      return { title: 'Aviso de Catacaos Resiliente', detail: null };
  }
}

export function describeNotification(n: BackendNotification): { title: string; detail: string | null } {
  switch (n.type) {
    case 'reporte_actualizado':
      return {
        title: 'El reporte de emergencia fue resuelto',
        detail: str(n.payload.resolved_by_name) ? `Lo cerró ${str(n.payload.resolved_by_name)}` : null,
      };
    case 'emergencia_activada':
      return { title: 'Se activó una emergencia en tu zona', detail: str(n.payload.reason) };
    case 'reporte_emergencia': {
      const categoria = str(n.payload.category);
      const que =
        categoria && categoria !== 'otro' ? reportCategoryLabel[categoria as ReportCategory] : 'Un vecino necesita ayuda';
      return { title: n.payload.urgent ? `URGENTE: ${que}` : que, detail: str(n.payload.description) };
    }
    case 'reporte_atendido': {
      const quien = str(n.payload.attendant_name) ?? 'Un vecino';
      const total = Number(n.payload.responders_count) || 0;
      return {
        title: n.payload.joined ? `${quien} también va a ayudar` : `${quien} va a ayudar`,
        detail: total > 1 ? `Ya son ${total} vecinos acudiendo` : null,
      };
    }
    case 'reporte_refuerzo':
      return { title: `${str(n.payload.requester_name) ?? 'Un vecino'} pide más ayuda en el lugar`, detail: str(n.payload.description) };
    case 'reporte_escalado':
      return { title: 'Reporte sin atender: se necesita ayuda ya', detail: str(n.payload.description) };
    case 'sistema':
      return describeSistema(n);
    default:
      return { title: 'Aviso de Catacaos Resiliente', detail: null };
  }
}

// Ruta a la que lleva un aviso al tocarlo. Si no hay una más específica, se abre la lista de avisos.
export function notificationRoute(n: BackendNotification): string {
  const kind = str(n.payload.kind);
  if (str(n.payload.report_id)) return '/emergencia';
  if (kind === 'alerta_temprana') return '/albergues';
  if (kind === 'alerta_crecida') return '/rios';
  if (n.type === 'emergencia_activada' || kind === 'emergencia_finalizada') return '/emergencia';
  if (kind && kind.startsWith('cuenta_')) return '/(tabs)/seguridad';
  return '/avisos';
}
