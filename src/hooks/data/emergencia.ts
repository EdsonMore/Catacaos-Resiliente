import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  attendReport,
  createReport,
  createResource,
  getEmergencyState,
  listReports,
  listResources,
  listServices,
  releaseReport,
  requestBackup,
  resolveReport,
  sendSos,
  listMyReports,
} from '@/api/endpoints';
import { enqueue } from '@/offline/outbox';
import { flushOutbox } from '@/offline/sync';
import { selectNetQuality, useAppStore } from '@/store/app-store';
import { uploadCompressed } from '@/utils/images';
import type { ReportCategory, ResourceType, VulnerabilityReport, WaterLevel } from '@/types';
import { generateUUID } from '@/utils/uuid';
import { FRESH_LIVE_MS, FRESH_SLOW_MS, KEEP_LONG_MS, isNetworkError } from './shared';
import { mapService, mapReport, mapResource } from './mappers';

// =====================================================================// EMERGENCIA
// =====================================================================
export function useEmergencyState() {
  const zoneId = useAppStore((s) => s.zoneId);
  const token = useAppStore((s) => s.token);
  return useQuery({
    queryKey: ['emergency', zoneId],
    enabled: Boolean(zoneId && token),
    queryFn: () => getEmergencyState(zoneId!),
    refetchInterval: 30_000,
    staleTime: FRESH_LIVE_MS,
  });
}

export function useServices() {
  const zoneId = useAppStore((s) => s.zoneId);
  return useQuery({
    queryKey: ['services', zoneId],
    staleTime: FRESH_SLOW_MS,
    gcTime: KEEP_LONG_MS,
    enabled: Boolean(zoneId),
    queryFn: async () => (await listServices(zoneId!)).map(mapService),
  });
}

/** Un reporte con expires_at ya pasado no se muestra aunque el servidor aún no lo archive. */
export const isReportExpired = (r: VulnerabilityReport, now = Date.now()) =>
  r.expiresAt != null && new Date(r.expiresAt).getTime() <= now;

// Mapa: basta con los 100 más recientes de la zona.
export function useReports() {
  const zoneId = useAppStore((s) => s.zoneId);
  return useQuery({
    queryKey: ['reports', zoneId],
    enabled: Boolean(zoneId),
    queryFn: async () =>
      (await listReports(zoneId!, 100)).items.map(mapReport).filter((r) => !isReportExpired(r)),
  });
}

// Mis reportes y SOS (activos y resueltos). La clave empieza por 'reports': se refresca junto con el resto.
export function useMyReports() {
  const userId = useAppStore((s) => s.userId);
  return useQuery({
    queryKey: ['reports', 'mine', userId],
    enabled: Boolean(userId),
    queryFn: async () => (await listMyReports()).map(mapReport),
  });
}

const REPORTS_PAGE = 10;

// Pantalla de emergencia: scroll infinito de 10 en 10.
export function useInfiniteReports() {
  const zoneId = useAppStore((s) => s.zoneId);
  return useInfiniteQuery({
    queryKey: ['reports', zoneId, 'infinite'],
    enabled: Boolean(zoneId),
    initialPageParam: 0,
    queryFn: ({ pageParam }) => listReports(zoneId!, REPORTS_PAGE, pageParam),
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.items.length, 0);
      return last.items.length && loaded < last.total ? loaded : undefined;
    },
    select: (data) => {
      const last = data.pages[data.pages.length - 1];
      return {
        items: data.pages.flatMap((p) => p.items.map(mapReport)).filter((r) => !isReportExpired(r)),
        total: last?.total ?? 0,
        canResolve: Boolean(last?.can_resolve),
      };
    },
  });
}

// "Voy a ayudar" / "Ya no puedo ir". Siempre refresca: si otro vecino se adelantó (409), la lista lo muestra.
export function useAttendReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => attendReport(id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['reports'] }),
  });
}

export function useReleaseReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => releaseReport(id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['reports'] }),
  });
}

export function useRequestBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => requestBackup(id),
    onSettled: () => qc.invalidateQueries({ queryKey: ['reports'] }),
  });
}

export function useSendSos() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: sendSos, onSettled: () => qc.invalidateQueries({ queryKey: ['reports'] }) });
}

export function useResolveReport() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => resolveReport(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reports'] }),
  });
}

export function useResources() {
  const zoneId = useAppStore((s) => s.zoneId);
  return useQuery({
    queryKey: ['resources', zoneId],
    enabled: Boolean(zoneId),
    queryFn: async () => (await listResources(zoneId!)).map(mapResource),
  });
}

export function useCreateResource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createResource,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['resources'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useCreateReport() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      description: string;
      needs: ResourceType[];
      isAnonymous: boolean;
      affectedName?: string;
      locationDetail?: string;
      location?: { lat: number; lng: number } | null;
      category: ReportCategory;
      waterLevel?: WaterLevel | null;
      photoUri?: string | null;
    }) => {
      const state = useAppStore.getState();
      const { zoneId, isOnline, userId } = state;
      if (!zoneId) throw new Error('Tu cuenta no tiene zona asignada.');

      // La foto nunca demora un pedido de ayuda: solo se sube con buena señal y con tope de 15 s.
      // Con señal débil, sin red o si falla, el reporte sale igual, sin foto.
      let photo_path: string | null = null;
      let photoSkipped = false;
      if (input.photoUri) {
        if (selectNetQuality(state) === 'good' && userId) {
          const tope = new Promise<null>((r) => setTimeout(() => r(null), 15_000));
          photo_path = await Promise.race([uploadCompressed('report-photos', input.photoUri, userId), tope]).catch(() => null);
        }
        photoSkipped = !photo_path;
      }

      const payload = {
        zone_id: zoneId,
        lat: input.location?.lat ?? null,
        lng: input.location?.lng ?? null,
        description: input.description,
        needs: input.needs,
        is_anonymous: input.isAnonymous,
        affected_name: input.affectedName?.trim() || null,
        location_detail: input.locationDetail?.trim() || null,
        category: input.category,
        water_level: input.category === 'calle_inundada' ? (input.waterLevel ?? null) : null,
        // Se fija al capturar, no al sincronizar: el escalamiento cuenta desde que pasó.
        reported_at: new Date().toISOString(),
        photo_path,
      };

      if (isOnline) {
        try {
          await createReport(payload);
          return { queued: false, photoSkipped };
        } catch (error) {
          if (!isNetworkError(error)) throw error;
        }
      }

      await enqueue(generateUUID(), 'create_vulnerability_report', payload);
      return { queued: true, photoSkipped };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['reports'] });
      qc.invalidateQueries({ queryKey: ['outboxPending'] });
      void flushOutbox();
    },
  });
}
