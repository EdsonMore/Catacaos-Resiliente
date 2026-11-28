import { Alert, Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';

// SOS por SMS: funciona sin datos móviles, basta con señal de voz. Abre la app de mensajes con el
// texto listo; el vecino elige a quién enviarlo (familia, comité, un vecino) y lo envía él mismo.

export function buildSosMessage(opts: { need?: string | null; coords?: { lat: number; lng: number } | null; address?: string | null }): string {
  // Para un rescate sí se manda la posición exacta (5 decimales, ~1 m): la decide enviar el propio vecino.
  const lugar = [
    opts.address?.trim() || null,
    opts.coords ? `${opts.coords.lat.toFixed(5)}, ${opts.coords.lng.toFixed(5)} (https://maps.google.com/?q=${opts.coords.lat.toFixed(5)},${opts.coords.lng.toFixed(5)})` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return `SOS Catacaos. Estoy en: ${lugar || '[escribe tu dirección]'}. Necesito: ${opts.need?.trim() || 'ayuda urgente'}. Por favor, envíen ayuda.`;
}

/** Posición barata: la última conocida (no enciende el GPS). Null si no hay permiso o no existe. */
async function lastKnownCoords(): Promise<{ lat: number; lng: number } | null> {
  try {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const pos = await Location.getLastKnownPositionAsync();
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

export async function sendSosSms(opts: { need?: string | null; coords?: { lat: number; lng: number } | null; address?: string | null } = {}) {
  const coords = opts.coords ?? (await lastKnownCoords());
  const message = buildSosMessage({ ...opts, coords });
  try {
    if (Platform.OS !== 'web' && (await SMS.isAvailableAsync())) {
      await SMS.sendSMSAsync([], message);
      return;
    }
    // Web o dispositivo sin SMS: el enlace sms: abre la app de mensajes si existe.
    await Linking.openURL(`sms:?&body=${encodeURIComponent(message)}`);
  } catch {
    Alert.alert('No se pudo abrir los mensajes', `Copia este texto y envíalo por SMS:\n\n${message}`);
  }
}
