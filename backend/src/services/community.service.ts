import { supabaseAdmin } from '../config/supabase';
import { AppError, dbError } from '../middlewares/errorHandler';
import { makeInviteCode, normalizeInviteCode, roundCoord, stripLocations } from '../utils/community';
import type { ContentReportDTO, CreatePetReportDTO } from '../utils/validators';
import { resolveUserZone } from './zoneAccess';

// Grupos de apoyo, mascotas y moderación. Las tablas no tienen políticas RLS: solo este backend
// (service_role) las lee, así que aquí se aplican las reglas de privacidad y de pertenencia.

const firstName = (full: string | null | undefined) => (full ?? 'Vecino').trim().split(/\s+/)[0] || 'Vecino';

async function isCommittee(userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin.from('users').select('is_admin, emergency_role').eq('id', userId).maybeSingle();
  return Boolean(data?.is_admin || data?.emergency_role);
}

async function assertMember(groupId: string, userId: string) {
  const { data } = await supabaseAdmin
    .from('group_members')
    .select('role')
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .maybeSingle();
  // 404 y no 403: a quien no es integrante ni se le confirma que el grupo existe.
  if (!data) throw new AppError('Grupo no encontrado', 404);
  return data.role;
}

// =====================================================================
// GRUPOS DE APOYO
// =====================================================================

/** Mis grupos. El código de invitación solo lo ve quien ya es integrante. */
export async function listMyGroups(userId: string) {
  const { data, error } = await supabaseAdmin
    .from('group_members')
    .select('role, group:support_groups(id, name, sector, invite_code, created_at, members:group_members(count))')
    .eq('user_id', userId);
  if (error) throw dbError('Error al consultar tus grupos', error);
  return (data ?? [])
    .filter((m) => m.group)
    .map((m) => {
      const g = m.group as unknown as { id: string; name: string; sector: string | null; invite_code: string; created_at: string; members: { count: number }[] };
      return { id: g.id, name: g.name, sector: g.sector, invite_code: g.invite_code, role: m.role, members_count: g.members?.[0]?.count ?? 1 };
    });
}

export async function createGroup(userId: string, dto: { name: string; sector?: string | null }) {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const { count } = await supabaseAdmin
    .from('support_groups')
    .select('id', { count: 'exact', head: true })
    .eq('created_by_user_id', userId);
  if ((count ?? 0) >= 5) throw new AppError('Ya creaste 5 grupos; únete a uno existente con su código', 429);

  // Reintenta si el código aleatorio choca con uno existente (muy improbable).
  for (let intento = 0; intento < 3; intento++) {
    const { data, error } = await supabaseAdmin
      .from('support_groups')
      .insert({ zone_id: zoneId, name: dto.name, sector: dto.sector ?? null, invite_code: makeInviteCode(), created_by_user_id: userId })
      .select('id, name, sector, invite_code')
      .single();
    if (error?.code === '23505') continue;
    if (error) throw dbError('Error al crear el grupo', error);
    await supabaseAdmin.from('group_members').insert({ group_id: data.id, user_id: userId, role: 'coordinador' });
    return { ...data, role: 'coordinador', members_count: 1 };
  }
  throw new AppError('No se pudo generar un código de invitación; inténtalo de nuevo', 500);
}

/** Unirse con el código que compartió un integrante. Solo grupos de la propia zona. */
export async function joinGroup(userId: string, rawCode: string) {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const { data: group } = await supabaseAdmin
    .from('support_groups')
    .select('id, name, sector, invite_code, zone_id')
    .eq('invite_code', normalizeInviteCode(rawCode))
    .maybeSingle();
  if (!group || group.zone_id !== zoneId) throw new AppError('Código de invitación no válido', 404);

  const { error } = await supabaseAdmin.from('group_members').insert({ group_id: group.id, user_id: userId });
  if (error && error.code !== '23505') {
    if (error.code === '54000') throw new AppError('El grupo ya tiene 50 integrantes', 409);
    throw dbError('Error al unirte al grupo', error);
  }
  return { id: group.id, name: group.name, sector: group.sector };
}

export async function leaveGroup(userId: string, groupId: string) {
  await assertMember(groupId, userId);
  await supabaseAdmin.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId);
  // El último en salir borra el grupo y sus mensajes.
  const { count } = await supabaseAdmin.from('group_members').select('user_id', { count: 'exact', head: true }).eq('group_id', groupId);
  if (!count) await supabaseAdmin.from('support_groups').delete().eq('id', groupId);
  return { id: groupId };
}

type Perfil = { full_name: string; avatar_url: string | null };

/** Mensajes del grupo y sus integrantes (solo el primer nombre: nada de apellidos, teléfonos ni direcciones). */
export async function getGroupBoard(userId: string, groupId: string) {
  await assertMember(groupId, userId);
  const [posts, members] = await Promise.all([
    supabaseAdmin
      .from('group_posts')
      .select('id, body, created_at, author_user_id, author:users!group_posts_author_user_id_fkey(full_name, avatar_url)')
      .eq('group_id', groupId)
      .eq('hidden', false)
      .order('created_at', { ascending: false })
      .limit(100),
    supabaseAdmin.from('group_members').select('role, user:users(full_name, avatar_url)').eq('group_id', groupId),
  ]);
  if (posts.error) throw dbError('Error al consultar los mensajes', posts.error);
  if (members.error) throw dbError('Error al consultar los integrantes', members.error);
  return {
    posts: (posts.data ?? []).map((p) => ({
      id: p.id,
      body: p.body,
      created_at: p.created_at,
      is_mine: p.author_user_id === userId,
      author_name: firstName((p.author as unknown as Perfil | null)?.full_name),
      author_avatar_url: (p.author as unknown as Perfil | null)?.avatar_url ?? null,
    })),
    members: (members.data ?? []).map((m) => ({
      name: firstName((m.user as unknown as Perfil | null)?.full_name),
      avatar_url: (m.user as unknown as Perfil | null)?.avatar_url ?? null,
      role: m.role,
    })),
  };
}

export async function createGroupPost(userId: string, groupId: string, body: string) {
  await assertMember(groupId, userId);
  const { count } = await supabaseAdmin
    .from('group_posts')
    .select('id', { count: 'exact', head: true })
    .eq('author_user_id', userId)
    .gt('created_at', new Date(Date.now() - 60_000).toISOString());
  if ((count ?? 0) >= 5) throw new AppError('Escribiste muchos mensajes seguidos; espera un minuto', 429);

  const limpio = stripLocations(body);
  const { data, error } = await supabaseAdmin
    .from('group_posts')
    .insert({ group_id: groupId, author_user_id: userId, body: limpio.text })
    .select('id, body, created_at')
    .single();
  if (error) throw dbError('Error al publicar el mensaje', error);
  return { ...data, location_removed: limpio.removed };
}

// =====================================================================
// MASCOTAS PERDIDAS Y ENCONTRADAS
// =====================================================================

export async function listPets(userId: string, kind?: 'perdida' | 'encontrada') {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  let q = supabaseAdmin
    .from('pet_reports')
    .select('id, kind, species, description, sector, approx_lat, approx_lng, photo_url, contact_phone, status, created_at, reporter_user_id')
    .eq('zone_id', zoneId)
    .eq('status', 'activo')
    .eq('hidden', false)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(100);
  if (kind) q = q.eq('kind', kind);
  const { data, error } = await q;
  if (error) throw dbError('Error al consultar mascotas', error);
  return (data ?? []).map(({ reporter_user_id, ...p }) => ({ ...p, is_mine: reporter_user_id === userId }));
}

export async function createPet(userId: string, dto: CreatePetReportDTO) {
  const zoneId = await resolveUserZone(supabaseAdmin, userId);
  const { count } = await supabaseAdmin
    .from('pet_reports')
    .select('id', { count: 'exact', head: true })
    .eq('reporter_user_id', userId)
    .gt('created_at', new Date(Date.now() - 86_400_000).toISOString());
  if ((count ?? 0) >= 5) throw new AppError('Ya publicaste 5 avisos de mascotas hoy', 429);

  // Solo fotos subidas al bucket del proyecto, nunca enlaces externos.
  if (dto.photo_url && !dto.photo_url.includes('/storage/v1/object/public/pet-photos/')) {
    throw new AppError('La foto debe subirse desde la app', 400);
  }
  const { data, error } = await supabaseAdmin
    .from('pet_reports')
    .insert({
      zone_id: zoneId,
      reporter_user_id: userId,
      kind: dto.kind,
      species: dto.species,
      description: stripLocations(dto.description).text,
      sector: dto.sector ?? null,
      approx_lat: roundCoord(dto.lat),
      approx_lng: roundCoord(dto.lng),
      photo_url: dto.photo_url ?? null,
      contact_phone: dto.contact_phone ?? null,
    })
    .select()
    .single();
  if (error) throw dbError('Error al publicar la mascota', error);
  return data;
}

/** «Ya apareció» / «Ya está con su familia»: solo quien lo publicó. */
export async function resolvePet(userId: string, petId: string) {
  const { data, error } = await supabaseAdmin
    .from('pet_reports')
    .update({ status: 'resuelto' })
    .eq('id', petId)
    .eq('reporter_user_id', userId)
    .select('id')
    .maybeSingle();
  if (error) throw dbError('Error al cerrar el aviso', error);
  if (!data) throw new AppError('Aviso no encontrado', 404);
  return data;
}

// =====================================================================
// MODERACIÓN
// =====================================================================

/** Denunciar un mensaje de grupo o un aviso de mascota. Con 3 denuncias se oculta solo (trigger). */
export async function reportContent(userId: string, dto: ContentReportDTO) {
  if (dto.target_type === 'group_post') {
    const { data: post } = await supabaseAdmin.from('group_posts').select('group_id').eq('id', dto.target_id).maybeSingle();
    if (!post) throw new AppError('Contenido no encontrado', 404);
    await assertMember(post.group_id, userId);
  } else {
    const zoneId = await resolveUserZone(supabaseAdmin, userId);
    const { data: pet } = await supabaseAdmin.from('pet_reports').select('zone_id').eq('id', dto.target_id).maybeSingle();
    if (!pet || pet.zone_id !== zoneId) throw new AppError('Contenido no encontrado', 404);
  }
  const { error } = await supabaseAdmin.from('content_reports').insert({ ...dto, details: dto.details ?? null, reporter_user_id: userId });
  if (error && error.code !== '23505') throw dbError('Error al enviar la denuncia', error);
  return { reported: true };
}

/** Cola del comité: contenido denunciado y pendiente, con el texto para decidir. */
export async function listModerationQueue(userId: string) {
  if (!(await isCommittee(userId))) throw new AppError('Solo el comité modera contenido', 403);
  const { data, error } = await supabaseAdmin
    .from('content_reports')
    .select('target_type, target_id, reason, details, created_at')
    .eq('status', 'pendiente')
    .order('created_at', { ascending: true })
    .limit(200);
  if (error) throw dbError('Error al consultar la moderación', error);

  const items = new Map<string, { target_type: string; target_id: string; reasons: string[]; reports: number; first_at: string }>();
  for (const r of data ?? []) {
    const key = `${r.target_type}:${r.target_id}`;
    const it = items.get(key) ?? { target_type: r.target_type, target_id: r.target_id, reasons: [], reports: 0, first_at: r.created_at };
    it.reports += 1;
    if (!it.reasons.includes(r.reason)) it.reasons.push(r.reason);
    items.set(key, it);
  }
  const lista = [...items.values()];
  const postIds = lista.filter((i) => i.target_type === 'group_post').map((i) => i.target_id);
  const petIds = lista.filter((i) => i.target_type === 'pet_report').map((i) => i.target_id);
  const [posts, pets] = await Promise.all([
    postIds.length ? supabaseAdmin.from('group_posts').select('id, body, hidden').in('id', postIds) : { data: [] as { id: string; body: string; hidden: boolean }[] },
    petIds.length ? supabaseAdmin.from('pet_reports').select('id, description, hidden').in('id', petIds) : { data: [] as { id: string; description: string; hidden: boolean }[] },
  ]);
  const texto = new Map<string, { text: string; hidden: boolean }>();
  for (const p of posts.data ?? []) texto.set(p.id, { text: p.body, hidden: p.hidden });
  for (const p of pets.data ?? []) texto.set(p.id, { text: p.description, hidden: p.hidden });
  return lista
    .map((i) => ({ ...i, text: texto.get(i.target_id)?.text ?? '(ya eliminado)', hidden: texto.get(i.target_id)?.hidden ?? true }))
    .sort((a, b) => b.reports - a.reports);
}

/** Decisión del comité: mantener (se vuelve a mostrar) o retirar (queda oculto para siempre). */
export async function reviewContent(userId: string, targetType: 'group_post' | 'pet_report', targetId: string, decision: 'mantener' | 'retirar') {
  if (!(await isCommittee(userId))) throw new AppError('Solo el comité modera contenido', 403);
  const hidden = decision === 'retirar';
  const tabla = targetType === 'group_post' ? 'group_posts' : 'pet_reports';
  await supabaseAdmin.from(tabla).update({ hidden }).eq('id', targetId);
  await supabaseAdmin
    .from('content_reports')
    .update({ status: hidden ? 'retirado' : 'mantenido', reviewed_by_user_id: userId })
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('status', 'pendiente');
  return { target_id: targetId, hidden };
}
