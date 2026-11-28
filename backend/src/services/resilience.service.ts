import { supabaseAdmin } from '../config/supabase';
import { AppError, dbError } from '../middlewares/errorHandler';
import type { CreateRiverReadingDTO, CreateSupplyPointDTO, CreateWeatherAlertDTO } from '../utils/validators';
import { riverLevel } from '../utils/community';
import { sendPushToZone } from './push.service';
import { resolveUserZone } from './zoneAccess';

// Alertas tempranas, albergues y panel municipal de Catacaos-Resiliente (tablas de la migración 0040).
// El backend usa service_role, así que el filtro por zona se hace aquí, igual que en el resto de servicios.

const LEVEL_LABEL = { amarillo: 'Aviso amarillo', naranja: 'Alerta naranja', rojo: 'Alerta roja' } as const;

async function getRole(userId: string): Promise<{ isAdmin: boolean; isCommittee: boolean }> {
  const { data } = await supabaseAdmin.from('users').select('is_admin, emergency_role').eq('id', userId).maybeSingle();
  return { isAdmin: Boolean(data?.is_admin), isCommittee: Boolean(data?.is_admin || data?.emergency_role) };
}

/** Alertas vigentes de la zona del vecino y las regionales (zone_id NULL), la más grave primero. */
export async function listActiveAlerts(userId: string) {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const now = new Date().toISOString();
  const { data, error } = await supabaseAdmin
    .from('weather_alerts')
    .select('*')
    .or(`zone_id.eq.${zoneId},zone_id.is.null`)
    .lte('valid_from', now)
    .gt('valid_until', now)
    .order('created_at', { ascending: false });
  if (error) throw dbError('Error al consultar alertas', error);
  const peso = { rojo: 3, naranja: 2, amarillo: 1 };
  return (data ?? []).sort((a, b) => peso[b.level] - peso[a.level]);
}

/**
 * Publica una alerta (copiada del aviso oficial de SENAMHI). Solo comité o admin; regional solo admin.
 * El trigger de la base avisa dentro de la app si es naranja o roja; aquí se manda además el push.
 */
export async function createAlert(userId: string, dto: CreateWeatherAlertDTO) {
  const role = await getRole(userId);
  if (!role.isCommittee) throw new AppError('Solo el comité de emergencia puede publicar alertas', 403);
  if (dto.regional && !role.isAdmin) throw new AppError('Solo un administrador puede publicar alertas regionales', 403);
  if (new Date(dto.valid_until).getTime() <= Date.now()) {
    throw new AppError('La alerta debe estar vigente: valid_until tiene que ser futura', 400);
  }

  const zoneId = dto.regional ? null : await resolveUserZone(supabaseAdmin, userId);
  const { data, error } = await supabaseAdmin
    .from('weather_alerts')
    .insert({
      zone_id: zoneId,
      level: dto.level,
      title: dto.title,
      description: dto.description ?? null,
      source: dto.source,
      source_url: dto.source_url ?? null,
      valid_until: dto.valid_until,
      forecast_mm: dto.forecast_mm ?? null,
      observed_mm: dto.observed_mm ?? null,
      observed_station: dto.observed_station ?? null,
      observed_at: dto.observed_at ?? null,
      created_by_user_id: userId,
    })
    .select()
    .single();
  if (error) throw dbError('Error al publicar la alerta', error);

  const pushed =
    dto.level === 'amarillo'
      ? 0
      : await sendPushToZone(zoneId, {
          title: `${LEVEL_LABEL[dto.level]} · ${dto.source}`,
          body: dto.title,
          data: { kind: 'alerta_temprana', alert_id: data.id, url: '/albergues' },
        });
  return { ...data, pushed };
}

/** Albergues de la zona del vecino. */
export async function listShelters(userId: string) {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const { data, error } = await supabaseAdmin.from('shelters').select('*').eq('zone_id', zoneId).order('name');
  if (error) throw dbError('Error al consultar albergues', error);
  return data ?? [];
}

// Celdas de ~1 km (0.01°) para encontrar las zonas con más alertas.
const CELL = 0.01;

/**
 * Panel municipal: reportes activos con coordenadas (mapa de calor), voluntarios en camino, recursos,
 * albergues, alertas y zonas críticas. Comité: su zona. Admin: toda la región (escalable a más distritos).
 * Solo coordenadas aproximadas (~110 m) y nunca nombre ni dirección exacta de la persona afectada.
 */
export async function getDashboard(userId: string) {
  const role = await getRole(userId);
  if (!role.isCommittee) throw new AppError('El panel municipal es solo para el comité de emergencia', 403);
  const zoneId = role.isAdmin ? null : await resolveUserZone(supabaseAdmin, userId);
  const now = new Date().toISOString();

  let reportsQ = supabaseAdmin
    .from('vulnerability_reports')
    .select(
      'id, zone_id, approx_lat, approx_lng, description, needs, category, water_level, created_at, reported_at, escalated_at, help_requested_at, responders:report_responders(user_id)'
    )
    .eq('status', 'activo')
    .gt('expires_at', now);
  let resourcesQ = supabaseAdmin.from('critical_resources').select('kind, resource, quantity').eq('status', 'abierto');
  let sheltersQ = supabaseAdmin.from('shelters').select('*');
  let alertsQ = supabaseAdmin.from('weather_alerts').select('*').gt('valid_until', now);
  if (zoneId) {
    reportsQ = reportsQ.eq('zone_id', zoneId);
    resourcesQ = resourcesQ.eq('zone_id', zoneId);
    sheltersQ = sheltersQ.eq('zone_id', zoneId);
    alertsQ = alertsQ.or(`zone_id.eq.${zoneId},zone_id.is.null`);
  }

  const [reportsRes, resourcesRes, sheltersRes, alertsRes, zonesRes] = await Promise.all([
    // ponytail: tope de 1000 reportes activos por panel; paginar si una zona llega a tanto.
    reportsQ.order('created_at', { ascending: false }).limit(1000),
    resourcesQ,
    sheltersQ.order('name'),
    alertsQ,
    supabaseAdmin.from('zones').select('id, name, center_lat, center_lng').not('boundary', 'is', null),
  ]);
  for (const r of [reportsRes, resourcesRes, sheltersRes, alertsRes, zonesRes]) {
    if (r.error) throw dbError('Error al armar el panel municipal', r.error);
  }

  const reports = (reportsRes.data ?? []).map((r) => ({
    id: r.id,
    zone_id: r.zone_id,
    lat: r.approx_lat,
    lng: r.approx_lng,
    description: r.description,
    needs: r.needs,
    category: r.category,
    water_level: r.water_level,
    reported_at: r.reported_at ?? r.created_at,
    escalated_at: r.escalated_at,
    help_requested_at: r.help_requested_at,
    responders_count: (r.responders ?? []).length,
  }));

  const byCategory: Record<string, number> = {};
  const cells = new Map<string, { lat: number; lng: number; count: number; critical: number }>();
  for (const r of reports) {
    byCategory[r.category] = (byCategory[r.category] ?? 0) + 1;
    if (r.lat == null || r.lng == null) continue;
    const lat = Math.round(r.lat / CELL) * CELL;
    const lng = Math.round(r.lng / CELL) * CELL;
    const key = `${lat.toFixed(2)},${lng.toFixed(2)}`;
    const cell = cells.get(key) ?? { lat, lng, count: 0, critical: 0 };
    cell.count += 1;
    if (r.category === 'sos' || r.category === 'persona_atrapada' || r.category === 'vivienda_riesgo') cell.critical += 1;
    cells.set(key, cell);
  }

  const resources: Record<string, { pedido: number; oferta: number }> = {};
  for (const r of resourcesRes.data ?? []) {
    const slot = (resources[r.resource] ??= { pedido: 0, oferta: 0 });
    slot[r.kind] += r.quantity ?? 1;
  }

  const shelters = sheltersRes.data ?? [];
  return {
    scope: zoneId ? 'zona' : 'region',
    zones: zonesRes.data ?? [],
    generated_at: now,
    totals: {
      active: reports.length,
      escalated: reports.filter((r) => r.escalated_at).length,
      unattended: reports.filter((r) => r.responders_count === 0).length,
      responders_on_the_way: reports.reduce((n, r) => n + r.responders_count, 0),
      // Las capacidades vienen en unidades distintas (personas, carpas): no se suman.
      shelters_open: shelters.filter((s) => s.status === 'abierto').length,
      shelters_total: shelters.length,
      by_category: byCategory,
    },
    hotspots: [...cells.values()].sort((a, b) => b.critical - a.critical || b.count - a.count).slice(0, 8),
    reports,
    resources,
    shelters,
    alerts: alertsRes.data ?? [],
  };
}

/** Última lectura de cada río y quebrada (las lecturas son regionales: valen para todos). */
export async function listRivers() {
  // ponytail: trae las 200 lecturas más recientes y deja la última por nombre; un view con
  // DISTINCT ON si algún día hay cientos de estaciones.
  const { data, error } = await supabaseAdmin
    .from('river_readings')
    .select('*')
    .order('measured_at', { ascending: false })
    .limit(200);
  if (error) throw dbError('Error al consultar ríos', error);
  const ultima = new Map<string, (typeof data)[number]>();
  for (const r of data ?? []) if (!ultima.has(r.name)) ultima.set(r.name, r);
  const peso = { rojo: 3, naranja: 2, amarillo: 1, normal: 0 };
  return [...ultima.values()].sort((a, b) => peso[b.level] - peso[a.level] || a.name.localeCompare(b.name));
}

/**
 * Registra una lectura de ANA/SENAMHI (comité o admin). Si el río sube a naranja o rojo, el trigger
 * avisa dentro de la app y aquí se manda el push a toda la región.
 */
export async function createRiverReading(userId: string, dto: CreateRiverReadingDTO) {
  const role = await getRole(userId);
  if (!role.isCommittee) throw new AppError('Solo el comité de emergencia registra lecturas de ríos', 403);

  const anterior = (await listRivers()).find((r) => r.name === dto.name);
  const { data, error } = await supabaseAdmin
    .from('river_readings')
    .insert({ ...dto, level: riverLevel(dto.flow_m3s, dto.threshold_orange_m3s, dto.threshold_red_m3s, dto.level), created_by_user_id: userId })
    .select()
    .single();
  if (error) throw dbError('Error al registrar la lectura', error);

  const peso = { rojo: 3, naranja: 2, amarillo: 1, normal: 0 };
  const sube = (data.level === 'naranja' || data.level === 'rojo') && peso[data.level] > peso[anterior?.level ?? 'normal'];
  const pushed = sube
    ? await sendPushToZone(null, {
        title: `${data.level === 'rojo' ? 'ALERTA ROJA' : 'Alerta naranja'}: ${data.name}`,
        body: data.flow_m3s
          ? `Caudal de ${data.flow_m3s} m³/s${data.threshold_red_m3s ? ` (umbral rojo ${data.threshold_red_m3s})` : ''}. Aléjate de la ribera.`
          : `${data.notes ?? 'Riesgo de desborde o activación.'} Aléjate de cauces y riberas.`,
        data: { kind: 'alerta_crecida', reading_id: data.id, url: '/rios' },
      })
    : 0;
  return { ...data, pushed };
}

/** Puntos de acopio y cisternas activos de la zona del vecino. */
export async function listSupplyPoints(userId: string) {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const { data, error } = await supabaseAdmin
    .from('supply_points')
    .select('id, kind, name, address, lat, lng, schedule, notes, source, source_url, verified_at')
    .eq('zone_id', zoneId)
    .eq('active', true)
    .order('kind')
    .order('name');
  if (error) throw dbError('Error al consultar puntos de acopio', error);
  return data ?? [];
}

/** El comité publica un punto con su fuente oficial (municipalidad, EPS Grau, INDECI...). */
export async function createSupplyPoint(userId: string, dto: CreateSupplyPointDTO) {
  const role = await getRole(userId);
  if (!role.isCommittee) throw new AppError('Solo el comité publica puntos de acopio', 403);
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const { data, error } = await supabaseAdmin
    .from('supply_points')
    .upsert({ ...dto, zone_id: zoneId, active: true, verified_at: new Date().toISOString(), created_by_user_id: userId }, { onConflict: 'zone_id,name' })
    .select()
    .single();
  if (error) throw dbError('Error al publicar el punto', error);
  return data;
}

/** Cerrar (o reabrir) un punto cuando la municipalidad deja de atender ahí. */
export async function setSupplyPointActive(userId: string, id: string, active: boolean) {
  const role = await getRole(userId);
  if (!role.isCommittee) throw new AppError('Solo el comité modifica puntos de acopio', 403);
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const { data, error } = await supabaseAdmin
    .from('supply_points')
    .update({ active, verified_at: new Date().toISOString() })
    .eq('id', id)
    .eq('zone_id', zoneId)
    .select('id, active')
    .maybeSingle();
  if (error) throw dbError('Error al actualizar el punto', error);
  if (!data) throw new AppError('Punto no encontrado', 404);
  return data;
}
