import { create } from 'zustand';

export interface UserSession {
  token: string;
  userId: string;
  zoneId: string;
  userFullName?: string | null;
  userEmail?: string | null;
}

type AppState = {
  token: string | null;
  userId: string | null;
  zoneId: string | null;
  userFullName: string | null;
  userEmail: string | null;
  // true cuando ya se intentó restaurar la sesión guardada; evita redirigir antes de tiempo.
  hydrated: boolean;
  // Estado real de la zona según el backend.
  serverEmergency: boolean;
  // Modo Catacaos: emergencia por defecto mientras dure la temporada de lluvias. Perfil puede apagarlo.
  simulatedEmergency: boolean;
  emergencyReason: string;
  // Interruptor para simular modo sin señal (offline) durante la presentación.
  simulatedOffline: boolean;
  isOnline: boolean;
  // Red celular 2G/3G según NetInfo.
  cellularSlow: boolean;
  // Última vez que una petición tardó demasiado o venció el timeout (null = la red responde bien).
  lastSlowAt: number | null;
  // Batería bajo 15% o modo ahorro del sistema.
  batterySaver: boolean;
  // El vecino eligió ver la app completa aunque haya poca batería (solo esta sesión).
  saverDismissed: boolean;
  setSession: (session: UserSession) => void;
  clearSession: () => void;
  setHydrated: () => void;
  setServerEmergency: (active: boolean) => void;
  setSimulatedEmergency: (active: boolean) => void;
  setEmergencyReason: (reason: string) => void;
  setSimulatedOffline: (offline: boolean) => void;
  setOnline: (online: boolean) => void;
  setCellularSlow: (slow: boolean) => void;
  reportLatency: (ms: number, timedOut?: boolean) => void;
  setBatterySaver: (on: boolean) => void;
  dismissSaver: () => void;
};

export const useAppStore = create<AppState>((set) => ({
  token: null,
  userId: null,
  zoneId: null,
  userFullName: null,
  userEmail: null,
  hydrated: false,
  serverEmergency: false,
  simulatedEmergency: true,
  emergencyReason: 'Lluvias intensas e inundaciones en Catacaos',
  simulatedOffline: false,
  isOnline: true,
  cellularSlow: false,
  lastSlowAt: null,
  batterySaver: false,
  saverDismissed: false,
  setSession: ({ token, userId, zoneId, userFullName = null, userEmail = null }) =>
    set({ token, userId, zoneId, userFullName, userEmail }),
  clearSession: () =>
    set({
      token: null,
      userId: null,
      zoneId: null,
      userFullName: null,
      userEmail: null,
      serverEmergency: false,
    }),
  setHydrated: () => set({ hydrated: true }),
  setServerEmergency: (active) => set({ serverEmergency: active }),
  setSimulatedEmergency: (active) => set({ simulatedEmergency: active }),
  setEmergencyReason: (reason) => set({ emergencyReason: reason }),
  setSimulatedOffline: (offline) =>
    set({
      simulatedOffline: offline,
      isOnline: !offline,
    }),
  setOnline: (online) =>
    set((s) => ({
      isOnline: s.simulatedOffline ? false : online,
    })),
  setCellularSlow: (slow) => set((s) => (s.cellularSlow === slow ? s : { cellularSlow: slow })),
  // Más de 2,5 s (o timeout) = red saturada; menos de 1,2 s = la red se recuperó.
  reportLatency: (ms, timedOut = false) =>
    set((s) => {
      if (timedOut || ms > 2500) return { lastSlowAt: Date.now() };
      if (ms < 1200 && s.lastSlowAt !== null) return { lastSlowAt: null };
      return s;
    }),
  setBatterySaver: (on) => set((s) => (s.batterySaver === on ? s : { batterySaver: on, saverDismissed: on ? s.saverDismissed : false })),
  dismissSaver: () => set({ saverDismissed: true }),
}));

export type NetQuality = 'good' | 'weak' | 'offline';

// Semáforo de señal: rojo sin conexión, amarillo con 2G/3G o con la red respondiendo lento.
export const selectNetQuality = (s: AppState): NetQuality => {
  if (!s.isOnline) return 'offline';
  if (s.cellularSlow || s.lastSlowAt !== null) return 'weak';
  return 'good';
};

export const selectEmergencyActive = (s: AppState) => s.serverEmergency || s.simulatedEmergency;
