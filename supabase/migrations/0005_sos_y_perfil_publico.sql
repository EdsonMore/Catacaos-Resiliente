-- =====================================================================
-- SOS de un toque y perfil público (nombre + foto) de los vecinos.
-- =====================================================================

-- 1. Categoría 'sos': la más urgente. Solo la crea POST /api/v1/sos (no está en el formulario).
ALTER TABLE public.vulnerability_reports DROP CONSTRAINT IF EXISTS vulnerability_reports_category_check;
ALTER TABLE public.vulnerability_reports ADD CONSTRAINT vulnerability_reports_category_check CHECK (
  category = ANY (ARRAY['sos', 'persona_atrapada', 'vivienda_riesgo', 'calle_inundada', 'desague_colapsado', 'sin_agua', 'otro'])
);

-- Un SOS sin voluntarios se re-avisa a toda la zona a los 3 minutos.
-- Espejo de escalationMinutes() en src/i18n/labels.ts.
CREATE OR REPLACE FUNCTION public.fn_minutos_escalamiento(p_category text, p_water_level text) RETURNS integer
    LANGUAGE sql IMMUTABLE
    AS $$
  SELECT CASE p_category
    WHEN 'sos' THEN 3
    WHEN 'persona_atrapada' THEN 5
    WHEN 'vivienda_riesgo' THEN 10
    WHEN 'calle_inundada' THEN CASE WHEN p_water_level IN ('cintura', 'pecho') THEN 15 ELSE 45 END
    WHEN 'desague_colapsado' THEN 30
    WHEN 'sin_agua' THEN 60
    ELSE 15
  END;
$$;

-- Un SOS real nunca se bloquea por el límite de 3 reportes por hora.
CREATE OR REPLACE FUNCTION public.fn_limitar_reportes() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.category <> 'sos' AND NEW.reporter_user_id IS NOT NULL AND (
       SELECT count(*) FROM public.vulnerability_reports r
        WHERE r.reporter_user_id = NEW.reporter_user_id AND r.category <> 'sos'
          AND r.created_at > now() - interval '1 hour') >= 3 THEN
    RAISE EXCEPTION 'Enviaste demasiados reportes seguidos; espera un poco antes de enviar otro' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END $$;

-- El aviso dentro de la app a la zona marca el SOS como urgente para todos.
CREATE OR REPLACE FUNCTION public.fn_notificar_nuevo_reporte() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.status = 'activo' AND NEW.zone_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'reporte_emergencia',
           jsonb_build_object('report_id', NEW.id, 'description', left(NEW.description, 140),
                              'needs', to_jsonb(NEW.needs), 'category', NEW.category, 'water_level', NEW.water_level,
                              'urgent', (u.emergency_role OR u.is_admin OR NEW.category IN ('sos', 'persona_atrapada', 'vivienda_riesgo')))
      FROM public.users u
     WHERE u.zone_id = NEW.zone_id AND u.id IS DISTINCT FROM NEW.reporter_user_id;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo notificar el reporte %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

-- 2. Destinatarios del push de un SOS: vecinos cuya ubicación guardada (auth.users.raw_user_meta_data,
-- la escribe PATCH /profiles/me/location) está a menos de p_radio_m (Haversine), el comité de la zona
-- y los administradores. Sin coordenadas (p_lat NULL) solo comité y administradores.
-- ponytail: recorre todos los vecinos; con decenas de miles, mover la ubicación a una columna con índice PostGIS.
CREATE OR REPLACE FUNCTION public.fn_destinatarios_sos(
  p_lat double precision, p_lng double precision, p_radio_m double precision, p_zone uuid, p_excluir uuid
) RETURNS TABLE (user_id uuid, cercano boolean)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
  WITH v AS (
    SELECT u.id, u.is_admin, u.emergency_role, u.zone_id,
           CASE WHEN a.raw_user_meta_data->>'location_lat' ~ '^-?[0-9]+(\.[0-9]+)?$'
                 AND a.raw_user_meta_data->>'location_lng' ~ '^-?[0-9]+(\.[0-9]+)?$'
                THEN (a.raw_user_meta_data->>'location_lat')::double precision END AS lat,
           CASE WHEN a.raw_user_meta_data->>'location_lng' ~ '^-?[0-9]+(\.[0-9]+)?$'
                THEN (a.raw_user_meta_data->>'location_lng')::double precision END AS lng
      FROM public.users u
      JOIN auth.users a ON a.id = u.id
     WHERE u.status = 'active' AND u.id IS DISTINCT FROM p_excluir
  ), d AS (
    SELECT v.*, CASE WHEN p_lat IS NULL OR p_lng IS NULL OR v.lat IS NULL OR v.lng IS NULL THEN NULL ELSE
             2 * 6371000 * asin(sqrt(
               power(sin(radians(v.lat - p_lat) / 2), 2) +
               cos(radians(p_lat)) * cos(radians(v.lat)) * power(sin(radians(v.lng - p_lng) / 2), 2)))
           END AS metros
      FROM v
  )
  SELECT d.id, COALESCE(d.metros <= p_radio_m, false)
    FROM d
   WHERE d.metros <= p_radio_m OR d.is_admin OR (d.emergency_role AND d.zone_id = p_zone);
$$;
REVOKE ALL ON FUNCTION public.fn_destinatarios_sos(double precision, double precision, double precision, uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fn_destinatarios_sos(double precision, double precision, double precision, uuid, uuid) TO service_role;

-- 3. Perfil público: nombre y foto de cualquier vecino activo, para todo usuario con sesión.
-- Es una vista y no una política sobre public.users, porque esa política abriría también is_admin,
-- emergency_role, status y suspended_until de todos. La vista corre con los permisos de su dueño
-- (como el resto de funciones SECURITY DEFINER): solo expone estas tres columnas.
CREATE OR REPLACE VIEW public.perfiles_publicos AS
  SELECT id, full_name, avatar_url FROM public.users WHERE status = 'active';
REVOKE ALL ON public.perfiles_publicos FROM PUBLIC, anon;
GRANT SELECT ON public.perfiles_publicos TO authenticated, service_role;
