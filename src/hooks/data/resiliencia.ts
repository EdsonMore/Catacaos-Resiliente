import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRiverReading,
  createWeatherAlert,
  getDashboard,
  listModeration,
  listRivers,
  listShelters,
  listSupplyPoints,
  createSupplyPoint,
  listWeatherAlerts,
  reviewContent,
  type BackendWeatherAlert,
  type ContentTarget,
} from '@/api/endpoints';
import { readCache, writeCache } from '@/offline/cache';
import { useAppStore } from '@/store/app-store';
import { FRESH_LIVE_MS, FRESH_SLOW_MS, KEEP_LONG_MS, isNetworkError } from './shared';

// Catacaos-Resiliente: alertas tempranas (SENAMHI), albergues y panel municipal.

// Sin señal se devuelve la última copia guardada: en una inundación es justo cuando más se necesita.
async function conCopiaOffline<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const data = await fetcher();
    void writeCache(key, data);
    return data;
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    const copia = await readCache<T>(key);
    if (copia) return copia;
    throw error;
  }
}

export const isSevereAlert = (a: BackendWeatherAlert) => a.level === 'naranja' || a.level === 'rojo';

export function useWeatherAlerts() {
  const zoneId = useAppStore((s) => s.zoneId);
  const token = useAppStore((s) => s.token);
  return useQuery({
    queryKey: ['alerts', zoneId],
    enabled: Boolean(zoneId && token),
    queryFn: () => conCopiaOffline(`alerts:${zoneId}`, listWeatherAlerts),
    // La copia offline puede traer alertas ya vencidas.
    select: (list) => list.filter((a) => new Date(a.valid_until).getTime() > Date.now()),
    refetchInterval: 60_000,
    staleTime: FRESH_LIVE_MS,
    gcTime: KEEP_LONG_MS,
  });
}

export function useShelters() {
  const zoneId = useAppStore((s) => s.zoneId);
  const token = useAppStore((s) => s.token);
  return useQuery({
    queryKey: ['shelters', zoneId],
    enabled: Boolean(zoneId && token),
    queryFn: () => conCopiaOffline(`shelters:${zoneId}`, listShelters),
    staleTime: FRESH_SLOW_MS,
    gcTime: KEEP_LONG_MS,
  });
}

// ponytail: el panel refresca cada 15 s por consulta; pasar a Supabase Realtime si hace falta menos espera.
export function useDashboard() {
  const token = useAppStore((s) => s.token);
  return useQuery({
    queryKey: ['dashboard'],
    enabled: Boolean(token),
    queryFn: getDashboard,
    refetchInterval: 15_000,
    staleTime: 10_000,
    retry: false,
  });
}

export function usePublishAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createWeatherAlert,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['alerts'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

// Ríos y quebradas: regionales, se refrescan cada 5 min y se ven sin señal (copia en SQLite).
export function useRivers() {
  const token = useAppStore((s) => s.token);
  return useQuery({
    queryKey: ['rivers'],
    enabled: Boolean(token),
    queryFn: () => conCopiaOffline('rivers', listRivers),
    refetchInterval: 5 * 60_000,
    staleTime: 60_000,
    gcTime: KEEP_LONG_MS,
  });
}

export function usePublishRiverReading() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: createRiverReading,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rivers'] }),
  });
}

export function useModerationQueue(enabled: boolean) {
  return useQuery({ queryKey: ['moderation'], enabled, queryFn: listModeration, refetchInterval: 60_000, retry: false });
}

export function useReviewContent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { type: ContentTarget; id: string; decision: 'mantener' | 'retirar' }) => reviewContent(v.type, v.id, v.decision),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['moderation'] }),
  });
}

// Puntos de acopio y cisternas: se guardan en el celular para verlos en modo avión.
export function useSupplyPoints() {
  const zoneId = useAppStore((s) => s.zoneId);
  const token = useAppStore((s) => s.token);
  return useQuery({
    queryKey: ['supplyPoints', zoneId],
    enabled: Boolean(zoneId && token),
    queryFn: () => conCopiaOffline(`supply:${zoneId}`, listSupplyPoints),
    staleTime: FRESH_SLOW_MS,
    gcTime: KEEP_LONG_MS,
  });
}

export function usePublishSupplyPoint() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: createSupplyPoint, onSuccess: () => qc.invalidateQueries({ queryKey: ['supplyPoints'] }) });
}

/**
 * Al iniciar sesión (y cada vez que vuelve la red) se descargan alertas, albergues, ríos y acopio:
 * así quedan guardados ANTES de que se caiga la señal, aunque el vecino nunca haya abierto esas pantallas.
 */
export function usePrefetchCriticalData() {
  const qc = useQueryClient();
  const zoneId = useAppStore((s) => s.zoneId);
  const isOnline = useAppStore((s) => s.isOnline);
  useEffect(() => {
    if (!zoneId || !isOnline) return;
    void qc.prefetchQuery({ queryKey: ['alerts', zoneId], queryFn: () => conCopiaOffline(`alerts:${zoneId}`, listWeatherAlerts) });
    void qc.prefetchQuery({ queryKey: ['shelters', zoneId], queryFn: () => conCopiaOffline(`shelters:${zoneId}`, listShelters) });
    void qc.prefetchQuery({ queryKey: ['rivers'], queryFn: () => conCopiaOffline('rivers', listRivers) });
    void qc.prefetchQuery({ queryKey: ['supplyPoints', zoneId], queryFn: () => conCopiaOffline(`supply:${zoneId}`, listSupplyPoints) });
  }, [qc, zoneId, isOnline]);
}
