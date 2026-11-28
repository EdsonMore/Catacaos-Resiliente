import { useEffect } from 'react';
import { LogBox, View } from 'react-native';
import { Stack } from 'expo-router';
import { NotificationHost } from '@/components/NotificationHost';
import { Wordmark } from '@/components/Wordmark';
import { SaverOverlay } from '@/components/SaverOverlay';
import { useBatterySaverWatch } from '@/hooks/useBatterySaver';
import { usePrefetchCriticalData } from '@/hooks/useData';
import { cargarUrlBackend } from '@/api/client';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import type { Session } from '@supabase/supabase-js';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
  useFonts,
} from '@expo-google-fonts/instrument-sans';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit';
import { Ionicons } from '@expo/vector-icons';
import { usePalette } from '@/hooks/usePalette';
import { useOfflineSync } from '@/offline/sync';
import { usePushRegistration } from '@/utils/push';
import { supabase } from '@/lib/supabase';
import { queryClient } from '@/lib/queryClient';
import { useAppStore } from '@/store/app-store';
import { colors, fonts } from '@/theme';

// Los errores de API ya se muestran en pantalla; en desarrollo no deben tapar la demo con avisos rojos.
LogBox.ignoreLogs(['[API_CLIENT]']);

// Publica la sesión con la mejor zona que ya se conoce, sin esperar a la red. Así cualquier ruta
// abierta directamente (recargar /mapa, /emergencia...) encuentra token y zona desde el primer render.
function publicarSesion(session: Session): string {
  const zoneId = session.user.user_metadata?.zone_id || useAppStore.getState().zoneId || '';
  useAppStore.getState().setSession({
    token: session.access_token,
    userId: session.user.id,
    zoneId,
    userFullName: session.user.user_metadata?.full_name as string | undefined,
    userEmail: session.user.email,
  });
  return zoneId;
}

// La metadata de Auth (session.user.user_metadata.zone_id) es solo la zona elegida al registrarse y
// no se actualiza después. public.users.zone_id es la fuente real (la misma que usa el backend para
// autorizar), así que se relee desde ahí y se corrige lo publicado si no coincide.
async function refinarZona(session: Session, zonaPublicada: string) {
  let zoneId = zonaPublicada;
  let userFullName = session.user.user_metadata?.full_name as string | undefined;

  try {
    const { data: dbUser } = await supabase
      .from('users')
      .select('zone_id, full_name')
      .eq('id', session.user.id)
      .maybeSingle();
    if (dbUser?.zone_id) zoneId = dbUser.zone_id;
    if (dbUser?.full_name) userFullName = dbUser.full_name;
  } catch {
    // Sin red: se mantiene la zona ya publicada en vez de bloquear la sesión.
  }

  useAppStore.getState().setSession({
    token: useAppStore.getState().token ?? session.access_token,
    userId: session.user.id,
    zoneId,
    userFullName,
    userEmail: session.user.email,
  });

  // Si la zona real difiere de la publicada, se descarta la caché para que nadie quede viendo
  // datos de la zona equivocada.
  if (zonaPublicada && zoneId !== zonaPublicada) {
    queryClient.clear();
  }
}

// Dentro del QueryClientProvider: guarda en el celular los datos críticos apenas hay red y vigila la
// batería para activar el Modo Súper Ahorro.
function Resiliencia() {
  usePrefetchCriticalData();
  const level = useBatterySaverWatch();
  return <SaverOverlay level={level} />;
}

export default function RootLayout() {
  const p = usePalette();
  const hydrated = useAppStore((s) => s.hydrated);
  useOfflineSync();
  usePushRegistration();

  const [fontsLoaded] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    Outfit_600SemiBold,
    ...Ionicons.font, // Asegura que la fuente vectorial de Ionicons esté cargada antes de renderizar
  });

  useEffect(() => {
    const { setHydrated, clearSession } = useAppStore.getState();

    cargarUrlBackend()
      .then(() => supabase.auth.getSession())
      .then(async ({ data: { session } }) => {
        if (session?.user && session.access_token) {
          const zonaPublicada = publicarSesion(session);
          setHydrated();
          await refinarZona(session, zonaPublicada);
        }
      })
      .finally(setHydrated);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user && session.access_token) {
        void refinarZona(session, publicarSesion(session));
      } else if (!session) {
        clearSession();
        queryClient.clear();
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  if (!fontsLoaded || !hydrated) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.fondo }}>
        <Wordmark />
      </View>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerShown: false,
            headerBackVisible: true,
            contentStyle: { backgroundColor: p.background },
            headerStyle: { backgroundColor: p.background },
            headerShadowVisible: false,
            headerTitleStyle: {
              fontFamily: fonts.semiBold,
              fontSize: 20,
              color: p.text,
            },
            headerTintColor: p.primary,
          }}
        >
          <Stack.Screen name="welcome" options={{ headerShown: false }} />
          <Stack.Screen name="register" options={{ headerShown: true, title: 'Mi cuenta', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="emergencia" options={{ headerShown: true, title: 'Emergencia Catacaos' }} />
          {/* En el Stack y no en las pestañas: así push('/reportar') abre el formulario desde cualquier pantalla. */}
          <Stack.Screen name="reportar" options={{ headerShown: true, title: '', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="recursos" options={{ headerShown: true, title: 'Recursos críticos', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="mis-reportes" options={{ headerShown: true, title: 'Mis reportes', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="albergues" options={{ headerShown: true, title: 'Albergues', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="panel" options={{ headerShown: true, title: 'Panel municipal', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="acopio" options={{ headerShown: true, title: 'Agua, víveres y acopio', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="rios" options={{ headerShown: true, title: 'Ríos y quebradas', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="grupos/index" options={{ headerShown: true, title: 'Grupos de apoyo', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="grupos/[id]" options={{ headerShown: true, title: 'Grupo', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="mascotas/index" options={{ headerShown: true, title: 'Mascotas', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="mascotas/nueva" options={{ headerShown: true, title: 'Publicar mascota', headerBackTitle: 'Atrás' }} />
          <Stack.Screen name="ubicacion" options={{ headerShown: true, title: 'Mi ubicación' }} />
          <Stack.Screen name="avisos" options={{ headerShown: true, title: 'Avisos', headerBackTitle: 'Atrás' }} />
        </Stack>
        <NotificationHost />
        <Resiliencia />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
