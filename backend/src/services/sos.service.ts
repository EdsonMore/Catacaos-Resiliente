import { supabaseAdmin } from '../config/supabase';
import { AppError } from '../middlewares/errorHandler';
import { logger } from '../utils/logger';
import type { SosDTO } from '../utils/validators';
import { resolveUserZone } from './zoneAccess';
import { sendPushToUsers } from './push.service';

export const SOS_RADIUS_M = 200;
const SOS_DEDUP_MS = 10 * 60_000; // un segundo toque en 10 min reenvía el aviso, no crea otro caso

// ~110 m: el SOS nunca guarda la casa exacta (misma regla que los reportes).
export const roundCoord = (n: number | null | undefined) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null;

/**
 * SOS de un toque: crea un reporte 'sos' (el trigger avisa dentro de la app a toda la zona) y manda push
 * a los vecinos a menos de 200 m de su ubicación guardada, al comité de la zona y a los administradores.
 * Sin GPS usa la ubicación guardada del perfil; sin ninguna, igual se envía al comité.
 */
export async function sendSos(userId: string, dto: SosDTO) {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);

  let lat = roundCoord(dto.lat);
  let lng = roundCoord(dto.lng);
  if (lat == null || lng == null) {
    const { data } = await supabaseAdmin.auth.admin.getUserById(userId);
    const meta = data.user?.user_metadata ?? {};
    lat = roundCoord(Number(meta.location_lat));
    lng = roundCoord(Number(meta.location_lng));
  }

  const { data: previo } = await supabaseAdmin
    .from('vulnerability_reports')
    .select('id')
    .eq('reporter_user_id', userId)
    .eq('category', 'sos')
    .eq('status', 'activo')
    .gt('created_at', new Date(Date.now() - SOS_DEDUP_MS).toISOString())
    .limit(1)
    .maybeSingle();

  let reportId = previo?.id as string | undefined;
  if (!reportId) {
    const { data, error } = await supabaseAdmin
      .from('vulnerability_reports')
      .insert({
        reporter_user_id: userId,
        zone_id: zoneId,
        approx_lat: lat,
        approx_lng: lng,
        description: dto.note?.trim() ? `SOS: ${dto.note.trim()}` : 'SOS: vecino en peligro, necesita ayuda inmediata',
        needs: [],
        status: 'activo',
        is_anonymous: false, // quien acude necesita saber a quién busca
        category: 'sos',
      })
      .select('id')
      .single();
    if (error) throw new AppError('No se pudo registrar el SOS. Llama al 105 o al 116.', 500);
    reportId = data.id as string;
  }

  const { data: destinatarios, error: rpcError } = await supabaseAdmin.rpc('fn_destinatarios_sos', {
    p_lat: lat,
    p_lng: lng,
    p_radio_m: SOS_RADIUS_M,
    p_zone: zoneId,
    p_excluir: userId,
  });
  if (rpcError) logger.warn('SOS: no se pudo calcular los vecinos cercanos', { error: rpcError.message });
  const lista = destinatarios ?? [];
  const ids = lista.map((d) => d.user_id);

  const pushed = await sendPushToUsers(ids, {
    title: '🆘 SOS: un vecino necesita ayuda YA',
    body:
      lat != null
        ? 'Está a menos de 200 m de tu casa o en tu zona. Abre la app para ver dónde y avisar que vas.'
        : 'Un vecino de tu zona pidió ayuda urgente. Abre la app para ver el caso.',
    data: { kind: 'sos', report_id: reportId, urgent: true },
  });

  return {
    report_id: reportId,
    repeated: Boolean(previo),
    has_location: lat != null,
    nearby_neighbors: lista.filter((d) => d.cercano).length,
    notified: ids.length,
    pushed,
  };
}
