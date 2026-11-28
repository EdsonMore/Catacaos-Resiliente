import { type BackendReport, type BackendResource, type BackendService } from '@/api/endpoints';
import type { CriticalResource, ResourceType, SupportService, VulnerabilityReport } from '@/types';
import { RESOURCE_TYPES } from './shared';

export function mapService(s: BackendService): SupportService {
  return {
    id: s.id,
    name: s.name,
    type: s.type,
    phone: s.phone ?? '',
    addressSummary: s.address_summary ?? '',
    hours: s.hours,
    isVerified: s.is_verified,
  };
}

export function mapReport(r: BackendReport): VulnerabilityReport {
  return {
    id: r.id,
    zoneId: r.zone_id ?? '',
    approxLat: r.approx_lat ?? 0,
    approxLng: r.approx_lng ?? 0,
    description: r.description,
    needs: (r.needs ?? []).filter((n): n is ResourceType => RESOURCE_TYPES.includes(n as ResourceType)),
    status: r.status,
    isAnonymous: r.is_anonymous,
    reporterName: r.is_anonymous ? null : (r.reporter?.full_name ?? null),
    reporterAvatarUrl: r.is_anonymous ? null : (r.reporter?.avatar_url ?? null),
    createdAt: r.created_at,
    resolvedAt: r.resolved_at,
    expiresAt: r.expires_at ?? null,
    affectedName: r.affected_name ?? null,
    locationDetail: r.location_detail ?? null,
    detailHidden: Boolean(r.detail_hidden),
    isMine: Boolean(r.is_mine),
    responders: (r.responders ?? []).map((x) => ({
      id: x.user_id,
      name: x.user?.full_name ?? 'Un vecino',
      avatarUrl: x.user?.avatar_url ?? null,
    })),
    helpRequestedAt: r.help_requested_at ?? null,
    escalatedAt: r.escalated_at ?? null,
    category: r.category ?? 'otro',
    waterLevel: r.water_level ?? null,
    reportedAt: r.reported_at ?? r.created_at,
    photoUrl: r.photo_url ?? null,
    hasPhoto: Boolean(r.has_photo),
  };
}

export function mapResource(r: BackendResource): CriticalResource {
  return {
    id: r.id,
    kind: r.kind,
    resource: r.resource,
    quantity: r.quantity,
    notes: r.notes,
    status: r.status,
  };
}
