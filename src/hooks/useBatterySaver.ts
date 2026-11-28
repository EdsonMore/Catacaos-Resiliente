import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useBatteryLevel, useLowPowerMode } from 'expo-battery';
import { useAppStore } from '@/store/app-store';

// Batería bajo 15% (o modo ahorro del sistema) activa el Modo Súper Ahorro. -1 = nivel desconocido
// (web sin soporte, simulador): no se activa.
function useNativeBatterySaverWatch() {
  const level = useBatteryLevel();
  const lowPower = useLowPowerMode();
  useEffect(() => {
    useAppStore.getState().setBatterySaver((level >= 0 && level < 0.15) || lowPower);
  }, [level, lowPower]);
  return level;
}

// En web expo-battery no tiene addListener: sus hooks revientan al montar. La plataforma no cambia
// en ejecución, así que elegir el hook una sola vez al cargar el módulo respeta las reglas de hooks.
export const useBatterySaverWatch: () => number =
  Platform.OS === 'web' ? () => -1 : useNativeBatterySaverWatch;
