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
  reporter?: { id: string; full_name: string; avatar_url?: string | null } | null;
  // Solo llegan a quien reportó, a los voluntarios y al comité; el resto recibe detail_hidden.
  affected_name?: string | null;
  location_detail?: string | null;
  detail_hidden?: boolean;
  is_mine?: boolean;
  responders?: { user_id: string; user?: { id: string; full_name: string; avatar_url?: string | null } | null }[];
  category?: ReportCategory;
  water_level?: WaterLevel | null;
  reported_at?: string | null;
  // Enlace firmado (1 h) solo para quien puede ver el detalle; has_photo avisa al resto que existe.
  photo_url?: string | null;
  has_photo?: boolean;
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
// Mis reportes y SOS de los últimos 30 días; /emergency/reports ya no incluye los propios.
export const listMyReports = () => api.get<BackendReport[]>('/emergency/reports/mine');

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
  // Ruta en el bucket privado report-photos (la app sube la foto comprimida antes).
  photo_path?: string | null;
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
  // Pronóstico y lluvia observada del boletín (opcionales).
  forecast_mm: number | null;
  observed_mm: number | null;
  observed_station: string | null;
  observed_at: string | null;
}

export interface BackendShelter {
  id: string;
  zone_id: string;
  name: string;
  address: string | null;
  lat: number;
  lng: number;
  capacity: number | null;
  capacity_unit: 'personas' | 'carpas' | 'familias';
  // null = la fuente no informó la ocupación (no se inventan cupos libres).
  occupancy: number | null;
  status: ShelterStatus;
  services: string[];
  phone: string | null;
  source: string;
  source_url: string | null;
  verified_at: string;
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
    shelters_open: number;
    shelters_total: number;
    by_category: Partial<Record<ReportCategory, number>>;
  };
  hotspots: { lat: number; lng: number; count: number; critical: number }[];
  reports: DashboardReport[];
  resources: Partial<Record<ResourceType, { pedido: number; oferta: number }>>;
  shelters: BackendShelter[];
  alerts: BackendWeatherAlert[];
}

export const listWeatherAlerts = () => api.get<BackendWeatherAlert[]>('/alerts');

// Ríos y quebradas (lecturas de ANA / SENAMHI). Una por nombre: la más reciente.
export type RiverLevel = 'normal' | 'amarillo' | 'naranja' | 'rojo';
export interface BackendRiverReading {
  id: string;
  name: string;
  kind: 'rio' | 'quebrada';
  station: string | null;
  flow_m3s: number | null;
  threshold_orange_m3s: number | null;
  threshold_red_m3s: number | null;
  level: RiverLevel;
  notes: string | null;
  measured_at: string;
  source: string;
  source_url: string | null;
}

export const listRivers = () => api.get<BackendRiverReading[]>('/rivers');

export const createRiverReading = (payload: {
  name: string;
  kind: 'rio' | 'quebrada';
  station?: string | null;
  flow_m3s?: number | null;
  threshold_orange_m3s?: number | null;
  threshold_red_m3s?: number | null;
  level?: RiverLevel;
  notes?: string | null;
  measured_at: string;
  source: string;
  source_url?: string | null;
}) => api.post<BackendRiverReading & { pushed: number }>('/rivers', payload);

// =====================================================================
// GRUPOS DE APOYO, MASCOTAS Y MODERACIÓN
// =====================================================================

export interface BackendGroup {
  id: string;
  name: string;
  sector: string | null;
  invite_code: string;
  role: 'coordinador' | 'miembro';
  members_count: number;
}

export interface GroupBoard {
  posts: { id: string; body: string; created_at: string; is_mine: boolean; author_name: string; author_avatar_url: string | null }[];
  members: { name: string; avatar_url: string | null; role: 'coordinador' | 'miembro' }[];
}

export const listMyGroups = () => api.get<BackendGroup[]>('/groups');
export const createGroup = (payload: { name: string; sector?: string | null }) => api.post<BackendGroup>('/groups', payload);
export const joinGroup = (code: string) => api.post<{ id: string; name: string }>('/groups/join', { code });
export const getGroupBoard = (id: string) => api.get<GroupBoard>(`/groups/${id}`);
export const createGroupPost = (id: string, body: string) =>
  api.post<{ id: string; location_removed: boolean }>(`/groups/${id}/posts`, { body });
export const leaveGroup = (id: string) => api.delete<{ id: string }>(`/groups/${id}/members/me`);

export interface BackendPet {
  id: string;
  kind: 'perdida' | 'encontrada';
  species: 'perro' | 'gato' | 'otro';
  description: string;
  sector: string | null;
  approx_lat: number | null;
  approx_lng: number | null;
  photo_url: string | null;
  contact_phone: string | null;
  status: 'activo' | 'resuelto';
  created_at: string;
  is_mine: boolean;
}

export const listPets = () => api.get<BackendPet[]>('/pets');
export const createPet = (payload: {
  kind: 'perdida' | 'encontrada';
  species: 'perro' | 'gato' | 'otro';
  description: string;
  sector?: string | null;
  lat?: number | null;
  lng?: number | null;
  photo_url?: string | null;
  contact_phone?: string | null;
}) => api.post<BackendPet>('/pets', payload);
export const resolvePet = (id: string) => api.patch<{ id: string }>(`/pets/${id}/resolve`);

export type ContentTarget = 'group_post' | 'pet_report';
export type ContentReason = 'inapropiado' | 'falso' | 'datos_personales' | 'acoso' | 'spam' | 'otro';
export const reportContent = (payload: { target_type: ContentTarget; target_id: string; reason: ContentReason; details?: string | null }) =>
  api.post<{ reported: boolean }>('/content-reports', payload);

export interface ModerationItem {
  target_type: ContentTarget;
  target_id: string;
  reasons: ContentReason[];
  reports: number;
  text: string;
  hidden: boolean;
}
export const listModeration = () => api.get<ModerationItem[]>('/moderation');
export const reviewContent = (type: ContentTarget, id: string, decision: 'mantener' | 'retirar') =>
  api.patch<{ hidden: boolean }>(`/moderation/${type}/${id}`, { decision });

export const createWeatherAlert = (payload: {
  level: AlertLevel;
  title: string;
  description?: string | null;
  source?: string;
  source_url?: string | null;
  valid_until: string;
  regional?: boolean;
  forecast_mm?: number | null;
  observed_mm?: number | null;
  observed_station?: string | null;
}) => api.post<BackendWeatherAlert & { pushed: number }>('/alerts', payload);

export const listShelters = () => api.get<BackendShelter[]>('/shelters');

// SOS de un toque: push a vecinos a menos de 200 m, al comité y a los administradores.
export interface SosResult {
  report_id: string;
  repeated: boolean;
  has_location: boolean;
  nearby_neighbors: number;
  notified: number;
  pushed: number;
}
export const sendSos = (payload: { lat?: number | null; lng?: number | null; note?: string | null }) =>
  api.post<SosResult>('/sos', payload);

// Avisos vigentes leídos de senamhi.gob.pe por el backend. live=false: SENAMHI no respondió (datos de ejemplo).
export interface SenamhiAviso {
  number: string;
  title: string;
  level: AlertLevel;
  issued_on: string;
  valid_from: string;
  valid_until: string;
  duration: string;
  url: string;
  affects_piura: boolean;
}
export interface SenamhiFeed {
  live: boolean;
  fetched_at: string;
  source_url: string;
  forecast_url: string;
  avisos: SenamhiAviso[];
}
export const getSenamhiFeed = () => api.get<SenamhiFeed>('/senamhi/avisos');

// Establecimientos de salud (RENIPRESS) ordenados por distancia.
export interface HealthCenter {
  code: string;
  name: string;
  kind: 'hospital' | 'centro' | 'posta';
  category: string | null;
  institution: string;
  district: string;
  address: string | null;
  phone: string | null;
  schedule: string | null;
  lat: number;
  lng: number;
  distance_m: number;
}
export const listHealthCenters = (lat: number, lng: number, radiusKm = 5) =>
  api.get<HealthCenter[]>(`/health-centers?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`);

export type SupplyKind = 'cisterna' | 'acopio' | 'viveres';
export interface BackendSupplyPoint {
  id: string;
  kind: SupplyKind;
  name: string;
  address: string;
  lat: number | null;
  lng: number | null;
  schedule: string | null;
  notes: string | null;
  source: string;
  source_url: string | null;
  verified_at: string;
}

export const listSupplyPoints = () => api.get<BackendSupplyPoint[]>('/supply-points');
export const createSupplyPoint = (payload: Omit<BackendSupplyPoint, 'id' | 'verified_at'>) =>
  api.post<BackendSupplyPoint>('/supply-points', payload);
export const setSupplyPointActive = (id: string, active: boolean) => api.patch<{ id: string }>(`/supply-points/${id}`, { active });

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
