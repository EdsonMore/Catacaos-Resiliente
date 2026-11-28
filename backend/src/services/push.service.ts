import { supabaseAdmin } from '../config/supabase';
import { logger } from '../utils/logger';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const MAX_PER_REQUEST = 100; // límite del servicio de Expo

type PushMessage = { title: string; body: string; data?: Record<string, unknown> };

/** Guarda (o mueve a este vecino) el token Expo de su celular. */
export async function savePushToken(userId: string, token: string, platform: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from('push_tokens')
    .upsert({ user_id: userId, token, platform, last_seen_at: new Date().toISOString() }, { onConflict: 'token' });
  if (error) throw error;
}

/**
 * Push a todos los celulares de una zona (null = toda la región). Nunca lanza: el aviso dentro de
 * la app (tabla notifications) ya quedó guardado, el push es un refuerzo para quien tiene la app cerrada.
 */
export async function sendPushToZone(zoneId: string | null, message: PushMessage): Promise<number> {
  try {
    let query = supabaseAdmin.from('push_tokens').select('token, user:users!inner(zone_id)');
    if (zoneId) query = query.eq('user.zone_id', zoneId);
    const { data, error } = await query;
    if (error) throw error;
    return await sendToTokens((data ?? []).map((r) => r.token), message);
  } catch (err) {
    logger.warn('No se pudo enviar el push', { error: (err as Error).message });
    return 0;
  }
}

/** Push a vecinos concretos (p. ej. los cercanos a un SOS). Nunca lanza, igual que sendPushToZone. */
export async function sendPushToUsers(userIds: string[], message: PushMessage): Promise<number> {
  if (!userIds.length) return 0;
  try {
    const { data, error } = await supabaseAdmin.from('push_tokens').select('token').in('user_id', userIds);
    if (error) throw error;
    return await sendToTokens((data ?? []).map((r) => r.token), message);
  } catch (err) {
    logger.warn('No se pudo enviar el push', { error: (err as Error).message });
    return 0;
  }
}

async function sendToTokens(tokens: string[], message: PushMessage): Promise<number> {
  let sent = 0;
  for (let i = 0; i < tokens.length; i += MAX_PER_REQUEST) {
    const chunk = tokens.slice(i, i + MAX_PER_REQUEST);
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify(chunk.map((to) => ({ to, ...message, priority: 'high', sound: 'default', channelId: 'alertas' }))),
    });
    if (!res.ok) {
      logger.warn(`Expo push respondió ${res.status}`);
      continue;
    }
    const { data: tickets } = (await res.json()) as {
      data: { status: 'ok' | 'error'; details?: { error?: string } }[];
    };
    // Celulares que desinstalaron la app: se borran para no seguir enviándoles.
    const muertos = chunk.filter((_, k) => tickets[k]?.details?.error === 'DeviceNotRegistered');
    if (muertos.length) await supabaseAdmin.from('push_tokens').delete().in('token', muertos);
    sent += tickets.filter((t) => t.status === 'ok').length;
  }
  return sent;
}
