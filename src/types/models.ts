import type * as E from './enums';

export interface Zone {
  id: string;
  name: string;
  city: string;
  centerLat: number;
  centerLng: number;
}

export interface User {
  id: string;
  fullName: string;
  avatarUrl: string | null;
  zoneId: string;
  status: E.UserStatus;
  emergencyRole: boolean;
  isAnonymousByDefault: boolean;
}

export interface SupportService {
  id: string;
  name: string;
  type: E.ServiceType;
  phone: string;
  addressSummary: string;
  distanceKm?: number;
  hours: string | null;
  isVerified: boolean;
}

export interface VulnerabilityReport {
  id: string;
  zoneId: string;
  approxLat: number;
  approxLng: number;
  description: string;
  needs: E.ResourceType[];
  status: E.ReportStatus;
  isAnonymous: boolean;
  reporterName: string | null;
  reporterAvatarUrl: string | null;
  createdAt: string;
  resolvedAt: string | null;
  expiresAt: string | null;
  affectedName: string | null;
  locationDetail: string | null;
  // true si hay nombre/dirección pero este vecino aún no puede verlos (debe sumarse como voluntario).
  detailHidden: boolean;
  // true si el reporte lo envió este mismo vecino (también cuando es anónimo).
  isMine: boolean;
  responders: { id: string; name: string; avatarUrl: string | null }[];
  helpRequestedAt: string | null;
  escalatedAt: string | null;
  category: E.ReportCategory;
  waterLevel: E.WaterLevel | null;
  // Cuándo lo capturó el vecino (antes que createdAt si se envió sin señal).
  reportedAt: string;
  photoUrl: string | null;
  hasPhoto: boolean;
}

export interface CriticalResource {
  id: string;
  kind: E.ResourceKind;
  resource: E.ResourceType;
  quantity: number | null;
  notes: string | null;
  status: 'abierto' | 'cubierto' | 'cancelado';
  distanceKm?: number;
}
