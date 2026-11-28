import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';
import { useAppStore } from '@/store/app-store';

// Un solo reintento: si el backend no responde, el error aparece rápido en pantalla.
// Cada hook de useData.ts ajusta staleTime y gcTime según cuánto cambian sus datos.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, gcTime: 5 * 60_000 },
    mutations: { retry: 0 },
  },
});

// React Native no avisa solo a TanStack Query: sin esto el polling sigue con la app en segundo plano.
// onlineManager queda sin conectar a propósito: pausaría las consultas sin red, y alertas y albergues
// necesitan correr para devolver su copia guardada (src/offline/cache.ts).
if (Platform.OS !== 'web') {
  // Con batería baja la app se trata como "en segundo plano": TanStack pausa los refetchInterval
  // (alertas, ríos, reportes) y solo se consulta al abrir una pantalla.
  const sync = () => focusManager.setFocused(AppState.currentState === 'active' && !useAppStore.getState().batterySaver);
  AppState.addEventListener('change', sync);
  useAppStore.subscribe((s, prev) => {
    if (s.batterySaver !== prev.batterySaver) sync();
  });
}
