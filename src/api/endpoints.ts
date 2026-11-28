import { api } from './client';
import type {
  AlertLevel,
  ReportCategory,
  ResourceKind,
  ResourceType,
  ServiceType,
  ShelterStatus,
  WaterLevel,
} from '@/types';

// ============================================================================
// TIPOS DE RESPUESTA DEL BACKEND (claves snake_case de Postgres)
// ============================================================================

export interface BackendZone {
  id: string;
  name: string;
  city: string;
  center_lat: number | null;
  center_lng: number | null;
}

export interface BackendEmergencyState {
  status: 'activa' | 'inactiva';
  reason: string | null;
  activated_at: string | null;
}

export interface BackendService {
  id: string;
  name: string;
  type: ServiceType;
  phone: string | null;
  address_summary: string | null;
  hours: string | null;
  is_verified: boolean;
}

export interface BackendReport {
  id: string;
  zone_id: string | null;
  approx_lat: number | null;
  approx_lng: number | null;
  description: string;
  needs: string[];
  status: 'activo' | 'resuelto' | 'oculto';
  is_anonymous: boolean;
  created_at: string;
  resolved_at: string | null;
  expires_at?: string | null;
  help_requested_at?: string | null;
  escalated_at?: string | null;
  reporter?: { id: string; full_name: string } | null;
  // Solo llegan a quien reportó, a los voluntarios y al comité; el resto recibe detail_hidden.
  affected_name?: string | null;
  location_detail?: string | null;
  detail_hidden?: boolean;
  is_mine?: boolean;
  responders?: { user_id: string; user?: { id: string; full_name: string } | null }[];
  category?: ReportCategory;
  water_level?: WaterLevel | null;
  reported_at?: string | null;
}

export interface BackendResource {
  id: string;
  kind: ResourceKind;
  resource: ResourceType;
  quantity: number | null;
  notes: string | null;
  status: 'abierto' | 'cubierto' | 'cancelado';
  user?: { id: string; full_name: string } | null;
}

// ============================================================================
// ZONAS (pública, la usa el registro)
// ============================================================================

export const listZones = () => api.get<BackendZone[]>('/zones');

// ============================================================================
// PERFIL: ubicación del vecino (decide su zona y lo guía al albergue más cercano)
// ============================================================================

export interface SaveMyLocationPayload {
  lat: number;
  lng: number;
  address: string;
}

export const saveMyLocation = (payload: SaveMyLocationPayload) =>
  api.patch<SaveMyLocationPayload>('/profiles/me/location', payload);

// ============================================================================
// NOTIFICACIONES
// ============================================================================

export type BackendNotificationType =
  | 'reporte_actualizado'
  | 'emergencia_activada'
  | 'sistema'
  | 'reporte_emergencia'
  | 'reporte_atendido'
  | 'reporte_escalado'
  | 'reporte_refuerzo';

export interface BackendNotification {
  id: string;
  user_id: string;
  type: BackendNotificationType;
  // Depende del tipo: los de reportes traen report_id; los de sistema, kind (ej. alerta_temprana).
  payload: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
  updated_at?: string;
}

export const listNotifications = (limit = 30, offset = 0) =>
  api.get<BackendNotification[]>(`/notifications?limit=${limit}&offset=${offset}`);

export const getUnreadNotificationCount = () =>
  api.get<{ count: number }>('/notifications/unread-count');

export const markNotificationRead = (id: string) =>
  api.patch<BackendNotification>(`/notifications/${id}/read`);

export const deleteNotification = (id: string) => api.delete<{ id: string }>(`/notifications/${id}`);

export const deleteReadNotifications = () => api.delete<{ deleted: number }>('/notifications/read');

// ============================================================================
// EMERGENCIA
// ============================================================================

export const getEmergencyState = (zoneId: string) =>
  api.get<BackendEmergencyState>(`/emergency?zone_id=${zoneId}`);

export const listServices = (zoneId: string) =>
  api.get<BackendService[]>(`/emergency/services?zone_id=${zoneId}`);

export interface ReportsPage {
  items: BackendReport[];
  total: number;
  can_resolve: boolean;
}

export const listReports = (zoneId: string, limit = 10, offset = 0) =>
  api.get<ReportsPage>(`/emergency/reports?zone_id=${zoneId}&limit=${limit}&offset=${offset}`);

// "Voy a ayudar": se suma a quienes acuden (pueden ser varios) / deja de acudir.
export const attendReport = (id: string) =>
  api.post<{ report_id: string; responders_count: number }>(`/emergency/reports/${id}/attend`);

// "Necesito más ayuda": solo quien ya acude; avisa al resto de la zona (429 si fue hace menos de 5 min).
export const requestBackup = (id: string) =>
  api.post<{ report_id: string; responders_count: number }>(`/emergency/reports/${id}/request-help`);

export const releaseReport = (id: string) => api.delete<{ id: string }>(`/emergency/reports/${id}/attend`);

export const resolveReport = (id: string) =>
  api.patch<{ id: string; status: string }>(`/emergency/reports/${id}/resolve`);

export interface CreateReportPayload {
  zone_id: string;
  lat?: number | null;
  lng?: number | null;
  description: string;
  needs: ResourceType[];
  is_anonymous: boolean;
  affected_name?: string | null;
  location_detail?: string | null;
  category: ReportCategory;
  water_level?: WaterLevel | null;
  // Hora de captura en el celular: así un reporte enviado sin señal escala según cuándo pasó.
  reported_at?: string | null;
}

export const createReport = (payload: CreateReportPayload) =>
  api.post<BackendReport>('/emergency/reports', payload);

export const listResources = (zoneId: string) =>
  api.get<BackendResource[]>(`/resources?zoneId=${zoneId}`);

export const createResource = (payload: { kind: ResourceKind; resource: ResourceType; quantity?: number | null; notes?: string | null }) =>
  api.post<BackendResource>('/resources', payload);

// =====================================================================
// CATACAOS-RESILIENTE: ALERTAS, ALBERGUES, PANEL MUNICIPAL, PUSH
// =====================================================================

export interface BackendWeatherAlert {
  id: string;
  zone_id: string | null;
  level: AlertLevel;
  title: string;
  description: string | null;
  source: string;
  source_url: string | null;
  valid_from: string;
  valid_until: string;
}

export interface BackendShelter {
  id: string;
  zone_id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  capacity: number | null;
  occupancy: number;
  status: ShelterStatus;
  services: string[];
  phone: string | null;
  is_simulated: boolean;
  updated_at: string;
}

export interface DashboardReport {
  id: string;
  zone_id: string | null;
  lat: number | null;
  lng: number | null;
  description: string;
  needs: string[];
  category: ReportCategory;
  water_level: WaterLevel | null;
  reported_at: string;
  escalated_at: string | null;
  help_requested_at: string | null;
  responders_count: number;
}

export interface Dashboard {
  scope: 'zona' | 'region';
  zones: BackendZone[];
  generated_at: string;
  totals: {
    active: number;
    escalated: number;
    unattended: number;
    responders_on_the_way: number;
    shelter_capacity: number;
    shelter_occupancy: number;
    by_category: Partial<Record<ReportCategory, number>>;
  };
  hotspots: { lat: number; lng: number; count: number; critical: number }[];
  reports: DashboardReport[];
  resources: Partial<Record<ResourceType, { pedido: number; oferta: number }>>;
  shelters: BackendShelter[];
  alerts: BackendWeatherAlert[];
}

export const listWeatherAlerts = () => api.get<BackendWeatherAlert[]>('/alerts');

export const createWeatherAlert = (payload: {
  level: AlertLevel;
  title: string;
  description?: string | null;
  source?: string;
  valid_until: string;
  regional?: boolean;
}) => api.post<BackendWeatherAlert & { pushed: number }>('/alerts', payload);

export const listShelters = () => api.get<BackendShelter[]>('/shelters');

export const getDashboard = () => api.get<Dashboard>('/dashboard');

export const savePushToken = (token: string, platform: 'ios' | 'android') =>
  api.post<{ saved: boolean }>('/push-tokens', { token, platform });

// ============================================================================
// SINCRONIZACIÓN OFFLINE
// ============================================================================

export interface SyncOperation {
  client_id: string;
  operation: 'create_vulnerability_report';
  payload: Record<string, unknown>;
}

export interface SyncResult {
  client_id: string;
  operation: string;
  status: 'enviado' | 'error';
  ignored?: boolean;
  error?: string;
}

export const sendSyncBatch = (operations: SyncOperation[]) =>
  api.post<{ total: number; processed: number; results: SyncResult[] }>('/sync', operations);
