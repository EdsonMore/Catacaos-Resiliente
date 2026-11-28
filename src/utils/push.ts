import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router } from 'expo-router';
import { savePushToken } from '@/api/endpoints';
import { useAppStore } from '@/store/app-store';
import { logger } from './logger';

// Push de alertas tempranas (SENAMHI) y emergencias, enviadas por el backend (push.service.ts).
// En web no hay push, y en Expo Go para Android tampoco (desde SDK 53): ahí solo quedan los avisos
// dentro de la app. Requiere un development build o un build de EAS.

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

async function registrar(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient') return; // Expo Go

  // Android 13+: el canal debe existir antes de pedir el token. Mismo id que usa el backend.
  await Notifications.setNotificationChannelAsync('alertas', {
    name: 'Alertas de emergencia',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 400, 200, 400],
  });

  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await savePushToken(token, Platform.OS === 'ios' ? 'ios' : 'android');
}

/** Registra el celular al iniciar sesión y abre la pantalla indicada al tocar un push. */
export function usePushRegistration() {
  const userId = useAppStore((s) => s.userId);

  useEffect(() => {
    if (!userId) return;
    registrar().catch((err) => logger.warn('PUSH', 'No se pudo registrar el push', err));
  }, [userId]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = r.notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/')) router.push(url as never);
    });
    return () => sub.remove();
  }, []);
}
