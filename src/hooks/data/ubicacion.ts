import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { listZones, saveMyLocation } from '@/api/endpoints';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/app-store';
import { isWithinServiceArea } from '@/utils/geo';
import { CATALOG, FRESH_SLOW_MS } from './shared';
import { listPending } from '@/offline/outbox';
import { uploadCompressed } from '@/utils/images';

// Foto de perfil: se lee y se guarda directo en public.users (RLS: solo la fila propia).
export function useMyAvatar() {
  const userId = useAppStore((s) => s.userId);
  return useQuery({
    queryKey: ['avatar', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from('users').select('avatar_url').eq('id', userId!).single();
      if (error) throw error;
      return (data?.avatar_url as string | null) ?? null;
    },
    staleTime: FRESH_SLOW_MS,
  });
}

// ponytail: cada cambio sube un archivo nuevo y el anterior queda en el bucket; borrarlo si el espacio importa.
export function useUpdateAvatar() {
  const qc = useQueryClient();
  const userId = useAppStore((s) => s.userId);
  return useMutation({
    mutationFn: async (uri: string) => {
      if (!userId) throw new Error('Inicia sesión para cambiar tu foto');
      const path = await uploadCompressed('avatars', uri, userId);
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      const { error } = await supabase.from('users').update({ avatar_url: url }).eq('id', userId);
      if (error) throw new Error('No se pudo guardar la foto en tu perfil');
      return url;
    },
    onSuccess: (url) => qc.setQueryData(['avatar', userId], url),
  });
}

export interface SavedUserLocation {
  lat: number;
  lng: number;
  address: string;
}

interface NominatimReversePayload {
  display_name?: string;
  address?: {
    road?: string;
    pedestrian?: string;
    house_number?: string;
    neighbourhood?: string;
    suburb?: string;
    quarter?: string;
    city_district?: string;
    town?: string;
    city?: string;
  };
}

export async function reverseGeocodeCoords(c: { lat: number; lng: number }): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${c.lat}&lon=${c.lng}&accept-language=es`;
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (res.ok) {
      const data = (await res.json()) as NominatimReversePayload;
      const addr = data.address;
      if (addr) {
        const calle = [addr.road || addr.pedestrian, addr.house_number].filter(Boolean).join(' ');
        const zona = addr.neighbourhood || addr.suburb || addr.quarter || addr.city_district;
        const ciudad = addr.town || addr.city || 'Catacaos';
        const parts = [calle, zona, ciudad].filter(
          (part, idx, arr) => Boolean(part) && arr.indexOf(part) === idx
        );
        if (parts.length > 0) return parts.join(', ');
      }
      if (data.display_name) {
        return data.display_name
          .split(',')
          .slice(0, 3)
          .map((s) => s.trim())
          .join(', ');
      }
    }
  } catch {
    // Fallback abajo
  }
  return `Catacaos, Piura (${c.lat.toFixed(4)}, ${c.lng.toFixed(4)})`;
}

export function useMySavedLocation() {
  const userId = useAppStore((s) => s.userId);
  const zoneId = useAppStore((s) => s.zoneId);

  return useQuery({
    queryKey: ['mySavedLocation', userId, zoneId],
    enabled: Boolean(userId),
    // Solo cambia con useSaveMyLocation, que invalida; incluye un viaje a Auth y a Nominatim.
    staleTime: FRESH_SLOW_MS,
    queryFn: async (): Promise<SavedUserLocation | null> => {
      // 1. Leer de Supabase Auth user_metadata (persistido en BD para cualquier usuario)
      const { data: authData } = await supabase.auth.getUser();
      const meta = authData.user?.user_metadata as
        | { location_lat?: number; location_lng?: number; location_address?: string }
        | undefined;

      const lat = typeof meta?.location_lat === 'number' ? meta.location_lat : null;
      const lng = typeof meta?.location_lng === 'number' ? meta.location_lng : null;
      let address = typeof meta?.location_address === 'string' ? meta.location_address.trim() : '';

      if (lat === null || lng === null) return null;

      if (!address) {
        address = await reverseGeocodeCoords({ lat, lng });
      }

      return { lat, lng, address };
    },
  });
}

export function useSaveMyLocation() {
  const qc = useQueryClient();
  const userId = useAppStore((s) => s.userId);
  const zoneId = useAppStore((s) => s.zoneId);

  return useMutation({
    mutationFn: async (input: { lat: number; lng: number; address: string }): Promise<SavedUserLocation> => {
      if (!userId) throw new Error('Tu sesión no está activa.');
      if (!isWithinServiceArea(input)) throw new Error('Tu ubicación debe estar dentro de Catacaos (o de otro distrito atendido).');
      const cleanAddress = input.address.trim() || (await reverseGeocodeCoords(input));

      // El backend valida el punto, lo guarda en la cuenta y, si cae en otro distrito, cambia la zona.
      const saved = await saveMyLocation({ lat: input.lat, lng: input.lng, address: cleanAddress });
      return { lat: saved.lat, lng: saved.lng, address: saved.address };
    },
    onSuccess: async (saved) => {
      // Si el punto está en otro distrito atendido, el backend mudó al vecino a esa zona.
      const { data: dbUser } = await supabase.from('users').select('zone_id').eq('id', userId!).maybeSingle();
      const st = useAppStore.getState();
      if (dbUser?.zone_id && dbUser.zone_id !== st.zoneId && st.token && st.userId) {
        st.setSession({ token: st.token, userId: st.userId, zoneId: dbUser.zone_id, userFullName: st.userFullName, userEmail: st.userEmail });
        qc.clear();
        return;
      }
      qc.setQueryData(['mySavedLocation', userId, zoneId], saved);
      qc.invalidateQueries({ queryKey: ['mySavedLocation'] });
      qc.invalidateQueries({ queryKey: ['zones'] });
    },
  });
}

export function useZones() {
  return useQuery({ queryKey: ['zones'], queryFn: listZones, ...CATALOG });
}

// Reportes guardados sin señal que esperan envío (lectura local de SQLite).
export function useOutboxPending() {
  const userId = useAppStore((s) => s.userId);
  const isOnline = useAppStore((s) => s.isOnline);
  return useQuery({
    queryKey: ['outboxPending', userId, isOnline],
    staleTime: 0,
    enabled: Boolean(userId),
    queryFn: () => listPending(),
  });
}
