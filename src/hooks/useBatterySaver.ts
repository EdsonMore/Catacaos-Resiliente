import { useEffect } from 'react';
import { useBatteryLevel, useLowPowerMode } from 'expo-battery';
import { useAppStore } from '@/store/app-store';

// Batería bajo 15% (o modo ahorro del sistema) activa el Modo Súper Ahorro. -1 = nivel desconocido
// (web sin soporte, simulador): no se activa.
export function useBatterySaverWatch() {
  const level = useBatteryLevel();
  const lowPower = useLowPowerMode();
  useEffect(() => {
    useAppStore.getState().setBatterySaver((level >= 0 && level < 0.15) || lowPower);
  }, [level, lowPower]);
  return level;
}
