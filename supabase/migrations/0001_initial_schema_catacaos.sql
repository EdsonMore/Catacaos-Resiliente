-- =============================================================================
-- Catacaos-Resiliente · Esquema inicial consolidado
-- =============================================================================
-- Reemplaza a las 40 migraciones históricas (hoy en supabase/_legacy_migrations/). Contiene solo lo
-- que usa la plataforma de emergencias: zonas con contorno, vecinos, reportes priorizados y sus
-- voluntarios, alertas tempranas (SENAMHI), albergues, recursos críticos, avisos, tokens push,
-- sincronización offline y configuración de la app.
--
-- Para un proyecto Supabase NUEVO: ejecútalo completo en el SQL Editor (o `npm run reset-db`).
-- Un proyecto que ya corrió las migraciones históricas NO lo necesita: ya tiene esta estructura
-- (más las tablas viejas de Barrio, que el código ya no usa).
--
-- Generado desde una base con las 40 migraciones aplicadas, purgada de favores, oficios, chat,
-- avales y denuncias, y exportada con pg_dump. Requiere los esquemas auth de Supabase.

SET check_function_bodies = false;
SET client_min_messages = warning;
SELECT pg_catalog.set_config('search_path', '', false);

-- =============================================================================
-- 1. ESTRUCTURA (tipos, funciones, tablas, índices, triggers, RLS y permisos)
-- =============================================================================

CREATE TYPE public.emergency_status AS ENUM (
    'inactiva',
    'activa'
);

CREATE TYPE public.notification_type AS ENUM (
    'reporte_actualizado',
    'emergencia_activada',
    'sistema',
    'reporte_emergencia',
    'reporte_atendido',
    'reporte_escalado',
    'reporte_refuerzo'
);

CREATE TYPE public.report_status AS ENUM (
    'activo',
    'resuelto',
    'oculto'
);

CREATE TYPE public.resource_kind AS ENUM (
    'pedido',
    'oferta'
);

CREATE TYPE public.resource_type AS ENUM (
    'agua',
    'medicinas',
    'generador',
    'transporte',
    'alimentos',
    'otro'
);

CREATE TYPE public.service_type AS ENUM (
    'salud',
    'bomberos',
    'policia',
    'grupo_apoyo',
    'refugio',
    'otro'
);

CREATE TYPE public.sync_status AS ENUM (
    'pendiente',
    'enviado',
    'error'
);

CREATE TYPE public.user_status AS ENUM (
    'active',
    'suspended',
    'deleted',
    'banned'
);

CREATE FUNCTION public.fn_archivar_reportes_vencidos() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  n integer;
BEGIN
  UPDATE public.vulnerability_reports
  SET status = 'resuelto', resolved_at = now()
  WHERE status = 'activo' AND expires_at < now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

CREATE FUNCTION public.fn_atender_reporte(p_report_id uuid, p_user_id uuid) RETURNS TABLE(report_id uuid, responders_count integer)
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_name TEXT; v_rep UUID; v_total INTEGER;
BEGIN
  SELECT u.full_name INTO v_name FROM public.users u WHERE u.id = p_user_id;
  SELECT r.reporter_user_id INTO v_rep FROM public.vulnerability_reports r
   WHERE r.id = p_report_id AND r.status = 'activo' AND r.expires_at > now()
     AND r.zone_id = (SELECT u.zone_id FROM public.users u WHERE u.id = p_user_id);
  IF NOT FOUND THEN RAISE EXCEPTION 'Reporte no encontrado o ya cerrado' USING ERRCODE = 'P0002'; END IF;
  IF v_rep = p_user_id THEN RAISE EXCEPTION 'No puedes atender tu propio reporte' USING ERRCODE = '42501'; END IF;

  INSERT INTO public.report_responders (report_id, user_id) VALUES (p_report_id, p_user_id) ON CONFLICT DO NOTHING;
  IF FOUND THEN  -- solo avisa si se sumó ahora (repetir el toque no avisa de nuevo)
    SELECT count(*)::INTEGER INTO v_total FROM public.report_responders rr WHERE rr.report_id = p_report_id;
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT x.uid, 'reporte_atendido',
           jsonb_build_object('report_id', p_report_id, 'attendant_name', v_name, 'responders_count', v_total)
           || CASE WHEN x.joined THEN '{"joined": true}'::jsonb ELSE '{}'::jsonb END
      FROM (SELECT v_rep AS uid, false AS joined WHERE v_rep IS NOT NULL            -- quien reportó
            UNION ALL
            SELECT rr.user_id, true FROM public.report_responders rr                -- voluntarios previos
             WHERE rr.report_id = p_report_id AND rr.user_id <> p_user_id) x;
  END IF;

  RETURN QUERY SELECT p_report_id, (SELECT count(*)::INTEGER FROM public.report_responders rr WHERE rr.report_id = p_report_id);
END $$;

CREATE FUNCTION public.fn_escalar_reportes_sin_atender() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
DECLARE
  r RECORD; n INTEGER := 0;
BEGIN
  FOR r IN
    UPDATE public.vulnerability_reports v SET escalated_at = now()
     WHERE v.status = 'activo' AND v.expires_at > now() AND v.escalated_at IS NULL
       AND COALESCE(v.reported_at, v.created_at)
           < now() - make_interval(mins => public.fn_minutos_escalamiento(v.category, v.water_level))
       AND NOT EXISTS (SELECT 1 FROM public.report_responders rr WHERE rr.report_id = v.id)
    RETURNING v.id, v.zone_id, v.description, v.category
  LOOP
    n := n + 1;
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'reporte_escalado',
           jsonb_build_object('report_id', r.id, 'description', left(r.description, 140),
                              'category', r.category, 'urgent', true)
      FROM public.users u WHERE u.zone_id = r.zone_id;
  END LOOP;
  RETURN n;
END $$;

CREATE FUNCTION public.fn_limitar_reportes() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  IF NEW.reporter_user_id IS NOT NULL AND (
       SELECT count(*) FROM public.vulnerability_reports r
        WHERE r.reporter_user_id = NEW.reporter_user_id AND r.created_at > now() - interval '1 hour') >= 3 THEN
    RAISE EXCEPTION 'Enviaste demasiados reportes seguidos; espera un poco antes de enviar otro' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION public.fn_minutos_escalamiento(p_category text, p_water_level text) RETURNS integer
    LANGUAGE sql IMMUTABLE
    AS $$
  SELECT CASE p_category
    WHEN 'persona_atrapada' THEN 5
    WHEN 'vivienda_riesgo' THEN 10
    WHEN 'calle_inundada' THEN CASE WHEN p_water_level IN ('cintura', 'pecho') THEN 15 ELSE 45 END
    WHEN 'desague_colapsado' THEN 30
    WHEN 'sin_agua' THEN 60
    ELSE 15
  END;
$$;

CREATE FUNCTION public.fn_normalizar_reported_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.reported_at := LEAST(GREATEST(COALESCE(NEW.reported_at, now()), now() - interval '6 hours'), now());
  RETURN NEW;
END $$;

CREATE FUNCTION public.fn_notif_estado_cuenta() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'suspended' THEN
      PERFORM public.fn_notificar_usuario(
        NEW.id, 'sistema'::public.notification_type,
        jsonb_build_object('kind', 'cuenta_suspendida', 'hasta', NEW.suspended_until)
      );
    ELSIF NEW.status = 'banned' THEN
      PERFORM public.fn_notificar_usuario(
        NEW.id, 'sistema'::public.notification_type,
        jsonb_build_object('kind', 'cuenta_baneada')
      );
    ELSIF NEW.status = 'active' AND OLD.status IN ('suspended', 'banned') THEN
      PERFORM public.fn_notificar_usuario(
        NEW.id, 'sistema'::public.notification_type,
        jsonb_build_object('kind', 'cuenta_reactivada')
      );
    END IF;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo notificar el estado de la cuenta %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.fn_notif_estado_emergencia() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.status = 'activa' THEN
    PERFORM public.fn_notificar_zona(
      NEW.zone_id, NEW.activated_by_user_id, 'emergencia_activada'::public.notification_type,
      jsonb_build_object('kind', 'activada', 'reason', NEW.reason)
    );
  ELSIF NEW.status = 'inactiva' THEN
    PERFORM public.fn_notificar_zona(
      NEW.zone_id, NEW.activated_by_user_id, 'sistema'::public.notification_type,
      jsonb_build_object('kind', 'emergencia_finalizada', 'reason', NEW.reason)
    );
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo notificar el estado de emergencia %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.fn_notificar_alerta_temprana() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.level IN ('naranja', 'rojo') AND NEW.valid_until > now() THEN
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'sistema',
           jsonb_build_object('kind', 'alerta_temprana', 'alert_id', NEW.id, 'level', NEW.level,
                              'title', NEW.title, 'source', NEW.source, 'urgent', true)
      FROM public.users u
     WHERE NEW.zone_id IS NULL OR u.zone_id = NEW.zone_id;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo avisar la alerta %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

CREATE FUNCTION public.fn_notificar_nuevo_reporte() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  IF NEW.status = 'activo' AND NEW.zone_id IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'reporte_emergencia',
           jsonb_build_object('report_id', NEW.id, 'description', left(NEW.description, 140),
                              'needs', to_jsonb(NEW.needs), 'category', NEW.category, 'water_level', NEW.water_level,
                              'urgent', (u.emergency_role OR u.is_admin OR NEW.category IN ('persona_atrapada', 'vivienda_riesgo')))
      FROM public.users u
     WHERE u.zone_id = NEW.zone_id AND u.id IS DISTINCT FROM NEW.reporter_user_id;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo notificar el reporte %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

CREATE FUNCTION public.fn_notificar_reporte_resuelto() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO public.notifications (user_id, type, payload)
  SELECT x.uid, 'reporte_actualizado',
         jsonb_build_object('report_id', NEW.id, 'resolved', true,
                            'resolved_by_name', (SELECT u.full_name FROM public.users u WHERE u.id = NEW.resolved_by_user_id))
    FROM (SELECT NEW.reporter_user_id AS uid
          UNION
          SELECT rr.user_id FROM public.report_responders rr WHERE rr.report_id = NEW.id) x
   WHERE x.uid IS NOT NULL AND x.uid <> NEW.resolved_by_user_id;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo avisar la resolución del reporte %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

CREATE FUNCTION public.fn_notificar_usuario(p_usuario uuid, p_tipo public.notification_type, p_payload jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO public.notifications (user_id, type, payload)
  VALUES (p_usuario, p_tipo, p_payload);
END;
$$;

CREATE FUNCTION public.fn_notificar_zona(p_zona uuid, p_excluir uuid, p_tipo public.notification_type, p_payload jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
BEGIN
  INSERT INTO public.notifications (user_id, type, payload)
  SELECT u.id, p_tipo, p_payload
  FROM public.users u
  WHERE u.zone_id = p_zona
    AND u.status = 'active'
    AND (p_excluir IS NULL OR u.id <> p_excluir);
END;
$$;

CREATE FUNCTION public.fn_pedir_refuerzo(p_report_id uuid, p_user_id uuid) RETURNS TABLE(report_id uuid, responders_count integer)
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  v_rep UUID; v_zone UUID; v_desc TEXT; v_total INTEGER;
BEGIN
  SELECT r.reporter_user_id, r.zone_id, r.description INTO v_rep, v_zone, v_desc
    FROM public.vulnerability_reports r WHERE r.id = p_report_id AND r.status = 'activo' AND r.expires_at > now();
  IF NOT FOUND THEN RAISE EXCEPTION 'Reporte no encontrado o ya cerrado' USING ERRCODE = 'P0002'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.report_responders rr WHERE rr.report_id = p_report_id AND rr.user_id = p_user_id) THEN
    RAISE EXCEPTION 'Solo quien está acudiendo puede pedir más ayuda' USING ERRCODE = '42501';
  END IF;

  UPDATE public.vulnerability_reports r SET help_requested_at = now()
   WHERE r.id = p_report_id AND (r.help_requested_at IS NULL OR r.help_requested_at <= now() - interval '5 minutes');
  IF NOT FOUND THEN RAISE EXCEPTION 'Ya pediste más ayuda hace poco' USING ERRCODE = '54000'; END IF;

  SELECT count(*)::INTEGER INTO v_total FROM public.report_responders rr WHERE rr.report_id = p_report_id;
  -- A la zona, menos quien reportó y quienes ya acuden.
  INSERT INTO public.notifications (user_id, type, payload)
  SELECT u.id, 'reporte_refuerzo',
         jsonb_build_object('report_id', p_report_id, 'description', left(v_desc, 140), 'urgent', true,
                            'responders_count', v_total,
                            'requester_name', (SELECT f.full_name FROM public.users f WHERE f.id = p_user_id))
    FROM public.users u
   WHERE u.zone_id = v_zone AND u.id IS DISTINCT FROM v_rep
     AND NOT EXISTS (SELECT 1 FROM public.report_responders rr WHERE rr.report_id = p_report_id AND rr.user_id = u.id);

  RETURN QUERY SELECT p_report_id, v_total;
END $$;

CREATE FUNCTION public.fn_punto_en_contorno(p_lat double precision, p_lng double precision, p_boundary jsonb) RETURNS boolean
    LANGUAGE plpgsql IMMUTABLE
    AS $$
DECLARE
  n INT; i INT; j INT;
  xi DOUBLE PRECISION; yi DOUBLE PRECISION; xj DOUBLE PRECISION; yj DOUBLE PRECISION;
  dentro BOOLEAN := FALSE;
BEGIN
  IF p_lat IS NULL OR p_lng IS NULL OR p_boundary IS NULL OR jsonb_typeof(p_boundary) <> 'array' THEN
    RETURN FALSE;
  END IF;
  n := jsonb_array_length(p_boundary);
  IF n < 3 THEN RETURN FALSE; END IF;
  j := n - 1;
  FOR i IN 0..n - 1 LOOP
    xi := (p_boundary -> i ->> 0)::DOUBLE PRECISION; yi := (p_boundary -> i ->> 1)::DOUBLE PRECISION;
    xj := (p_boundary -> j ->> 0)::DOUBLE PRECISION; yj := (p_boundary -> j ->> 1)::DOUBLE PRECISION;
    IF (yi > p_lat) <> (yj > p_lat) AND p_lng < (xj - xi) * (p_lat - yi) / (yj - yi) + xi THEN
      dentro := NOT dentro;
    END IF;
    j := i;
  END LOOP;
  RETURN dentro;
END $$;

CREATE FUNCTION public.fn_set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.fn_soltar_reporte(p_report_id uuid, p_user_id uuid) RETURNS boolean
    LANGUAGE sql
    SET search_path TO 'public'
    AS $$
  WITH d AS (DELETE FROM public.report_responders rr WHERE rr.report_id = p_report_id AND rr.user_id = p_user_id RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM d);
$$;

CREATE FUNCTION public.fn_validar_ubicacion() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
BEGIN
  v_lat := NULLIF(NEW.raw_user_meta_data->>'location_lat', '')::DOUBLE PRECISION;
  v_lng := NULLIF(NEW.raw_user_meta_data->>'location_lng', '')::DOUBLE PRECISION;
  IF v_lat IS NOT NULL AND v_lng IS NOT NULL AND public.fn_zona_por_ubicacion(v_lat, v_lng) IS NULL THEN
    RAISE EXCEPTION 'La ubicación debe estar dentro de Catacaos o de otro distrito atendido.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION public.fn_zona_por_ubicacion(p_lat double precision, p_lng double precision) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'pg_temp'
    AS $$
  SELECT z.id FROM public.zones z
   WHERE z.boundary IS NOT NULL AND public.fn_punto_en_contorno(p_lat, p_lng, z.boundary)
   ORDER BY z.name LIMIT 1;
$$;

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth', 'pg_temp'
    AS $_$
DECLARE
  v_full_name TEXT;
  v_lat DOUBLE PRECISION;
  v_lng DOUBLE PRECISION;
  v_meta_zone TEXT := NEW.raw_user_meta_data->>'zone_id';
  v_zone UUID;
BEGIN
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(split_part(NEW.email, '@', 1)), ''),
    'Vecino'
  );

  BEGIN
    v_lat := NULLIF(NEW.raw_user_meta_data->>'location_lat', '')::DOUBLE PRECISION;
    v_lng := NULLIF(NEW.raw_user_meta_data->>'location_lng', '')::DOUBLE PRECISION;
  EXCEPTION WHEN OTHERS THEN
    v_lat := NULL; v_lng := NULL;
  END;
  v_zone := public.fn_zona_por_ubicacion(v_lat, v_lng);

  IF v_zone IS NULL AND v_meta_zone ~* '^[0-9a-f-]{36}$' THEN
    -- El sector elegido: si es un distrito se usa tal cual; si es un centro poblado, el distrito que lo contiene.
    SELECT CASE WHEN z.boundary IS NOT NULL THEN z.id ELSE public.fn_zona_por_ubicacion(z.center_lat, z.center_lng) END
      INTO v_zone FROM public.zones z WHERE z.id = v_meta_zone::uuid;
  END IF;

  v_zone := COALESCE(v_zone, (SELECT z.id FROM public.zones z WHERE z.name = 'Catacaos'));

  INSERT INTO public.users (
    id, full_name, avatar_url, zone_id, status,
    is_anonymous_by_default, emergency_role, created_at, updated_at
  ) VALUES (
    NEW.id, v_full_name, NULLIF(TRIM(NEW.raw_user_meta_data->>'avatar_url'), ''), v_zone,
    'active', false, false, NOW(), NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name, zone_id = EXCLUDED.zone_id, updated_at = NOW();

  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Aviso en public.handle_new_user() para el usuario %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $_$;

CREATE TABLE public.app_config (
    key text NOT NULL,
    value text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.critical_resources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    zone_id uuid,
    kind public.resource_kind NOT NULL,
    resource public.resource_type NOT NULL,
    quantity numeric(10,2),
    notes text,
    status text DEFAULT 'abierto'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT critical_resources_quantity_check CHECK (((quantity IS NULL) OR (quantity >= (0)::numeric))),
    CONSTRAINT critical_resources_status_check CHECK ((status = ANY (ARRAY['abierto'::text, 'cubierto'::text, 'cancelado'::text])))
);

CREATE TABLE public.emergency_states (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    zone_id uuid NOT NULL,
    status public.emergency_status DEFAULT 'activa'::public.emergency_status NOT NULL,
    activated_by_user_id uuid,
    reason text,
    activated_at timestamp with time zone DEFAULT now() NOT NULL,
    deactivated_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    type public.notification_type NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    read_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.push_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    token text NOT NULL,
    platform text NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.report_responders (
    report_id uuid NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.shelters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    zone_id uuid NOT NULL,
    name text NOT NULL,
    address text,
    lat numeric(9,6) NOT NULL,
    lng numeric(9,6) NOT NULL,
    capacity integer,
    occupancy integer DEFAULT 0 NOT NULL,
    status text DEFAULT 'abierto'::text NOT NULL,
    services text[] DEFAULT '{}'::text[] NOT NULL,
    phone text,
    is_simulated boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT shelters_address_check CHECK ((char_length(address) <= 200)),
    CONSTRAINT shelters_capacity_check CHECK ((capacity >= 0)),
    CONSTRAINT shelters_lat_check CHECK (((lat >= ('-90'::integer)::numeric) AND (lat <= (90)::numeric))),
    CONSTRAINT shelters_lng_check CHECK (((lng >= ('-180'::integer)::numeric) AND (lng <= (180)::numeric))),
    CONSTRAINT shelters_name_check CHECK ((char_length(name) <= 140)),
    CONSTRAINT shelters_occupancy_check CHECK ((occupancy >= 0)),
    CONSTRAINT shelters_phone_check CHECK ((char_length(phone) <= 20)),
    CONSTRAINT shelters_status_check CHECK ((status = ANY (ARRAY['abierto'::text, 'lleno'::text, 'cerrado'::text])))
);

CREATE TABLE public.support_services (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    zone_id uuid,
    name text NOT NULL,
    type public.service_type NOT NULL,
    phone text,
    address_summary text,
    location_lat numeric(9,6),
    location_lng numeric(9,6),
    hours text,
    is_verified boolean DEFAULT false NOT NULL,
    created_by_user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT support_services_location_lat_check CHECK (((location_lat IS NULL) OR ((location_lat >= '-90.0'::numeric) AND (location_lat <= 90.0)))),
    CONSTRAINT support_services_location_lng_check CHECK (((location_lng IS NULL) OR ((location_lng >= '-180.0'::numeric) AND (location_lng <= 180.0))))
);

CREATE TABLE public.sync_operations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    client_id uuid NOT NULL,
    operation text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    status public.sync_status DEFAULT 'pendiente'::public.sync_status NOT NULL,
    error_message text,
    processed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.users (
    id uuid NOT NULL,
    full_name text NOT NULL,
    avatar_url text,
    zone_id uuid,
    status public.user_status DEFAULT 'active'::public.user_status NOT NULL,
    is_anonymous_by_default boolean DEFAULT false NOT NULL,
    emergency_role boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    suspended_until timestamp with time zone
);

CREATE TABLE public.vulnerability_reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reporter_user_id uuid,
    zone_id uuid,
    approx_lat numeric(9,6),
    approx_lng numeric(9,6),
    description text NOT NULL,
    needs text[] DEFAULT '{}'::text[] NOT NULL,
    status public.report_status DEFAULT 'activo'::public.report_status NOT NULL,
    is_anonymous boolean DEFAULT false NOT NULL,
    resolved_by_user_id uuid,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '06:00:00'::interval) NOT NULL,
    help_requested_at timestamp with time zone,
    escalated_at timestamp with time zone,
    affected_name text,
    location_detail text,
    category text DEFAULT 'otro'::text NOT NULL,
    water_level text,
    reported_at timestamp with time zone,
    CONSTRAINT vulnerability_reports_affected_name_check CHECK ((char_length(affected_name) <= 100)),
    CONSTRAINT vulnerability_reports_approx_lat_check CHECK (((approx_lat IS NULL) OR ((approx_lat >= '-90.0'::numeric) AND (approx_lat <= 90.0)))),
    CONSTRAINT vulnerability_reports_approx_lng_check CHECK (((approx_lng IS NULL) OR ((approx_lng >= '-180.0'::numeric) AND (approx_lng <= 180.0)))),
    CONSTRAINT vulnerability_reports_category_check CHECK ((category = ANY (ARRAY['persona_atrapada'::text, 'vivienda_riesgo'::text, 'calle_inundada'::text, 'desague_colapsado'::text, 'sin_agua'::text, 'otro'::text]))),
    CONSTRAINT vulnerability_reports_location_detail_check CHECK ((char_length(location_detail) <= 200)),
    CONSTRAINT vulnerability_reports_water_level_check CHECK ((water_level = ANY (ARRAY['bajo_rodilla'::text, 'rodilla'::text, 'cintura'::text, 'pecho'::text])))
);

CREATE TABLE public.weather_alerts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    zone_id uuid,
    level text NOT NULL,
    title text NOT NULL,
    description text,
    source text DEFAULT 'SENAMHI'::text NOT NULL,
    source_url text,
    valid_from timestamp with time zone DEFAULT now() NOT NULL,
    valid_until timestamp with time zone NOT NULL,
    created_by_user_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT weather_alerts_check CHECK ((valid_until > valid_from)),
    CONSTRAINT weather_alerts_description_check CHECK ((char_length(description) <= 1000)),
    CONSTRAINT weather_alerts_level_check CHECK ((level = ANY (ARRAY['amarillo'::text, 'naranja'::text, 'rojo'::text]))),
    CONSTRAINT weather_alerts_source_check CHECK ((char_length(source) <= 60)),
    CONSTRAINT weather_alerts_source_url_check CHECK ((char_length(source_url) <= 300)),
    CONSTRAINT weather_alerts_title_check CHECK (((char_length(title) >= 5) AND (char_length(title) <= 140)))
);

CREATE TABLE public.zones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    city text NOT NULL,
    center_lat numeric(9,6),
    center_lng numeric(9,6),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    boundary jsonb,
    CONSTRAINT zones_center_lat_check CHECK (((center_lat IS NULL) OR ((center_lat >= '-90.0'::numeric) AND (center_lat <= 90.0)))),
    CONSTRAINT zones_center_lng_check CHECK (((center_lng IS NULL) OR ((center_lng >= '-180.0'::numeric) AND (center_lng <= 180.0))))
);

ALTER TABLE ONLY public.app_config
    ADD CONSTRAINT app_config_pkey PRIMARY KEY (key);

ALTER TABLE ONLY public.critical_resources
    ADD CONSTRAINT critical_resources_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.emergency_states
    ADD CONSTRAINT emergency_states_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.push_tokens
    ADD CONSTRAINT push_tokens_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.push_tokens
    ADD CONSTRAINT push_tokens_token_key UNIQUE (token);

ALTER TABLE ONLY public.report_responders
    ADD CONSTRAINT report_responders_pkey PRIMARY KEY (report_id, user_id);

ALTER TABLE ONLY public.shelters
    ADD CONSTRAINT shelters_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.shelters
    ADD CONSTRAINT shelters_zone_id_name_key UNIQUE (zone_id, name);

ALTER TABLE ONLY public.support_services
    ADD CONSTRAINT support_services_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sync_operations
    ADD CONSTRAINT sync_operations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.sync_operations
    ADD CONSTRAINT uq_sync_operations_user_client UNIQUE (user_id, client_id);

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.vulnerability_reports
    ADD CONSTRAINT vulnerability_reports_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.weather_alerts
    ADD CONSTRAINT weather_alerts_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.zones
    ADD CONSTRAINT zones_name_key UNIQUE (name);

ALTER TABLE ONLY public.zones
    ADD CONSTRAINT zones_pkey PRIMARY KEY (id);

CREATE INDEX idx_critical_resources_user ON public.critical_resources USING btree (user_id);

CREATE INDEX idx_critical_resources_zone_status ON public.critical_resources USING btree (zone_id, status);

CREATE INDEX idx_critical_resources_zone_status_created ON public.critical_resources USING btree (zone_id, status, created_at DESC);

CREATE INDEX idx_emergency_states_zone_activated ON public.emergency_states USING btree (zone_id, activated_at DESC);

CREATE INDEX idx_emergency_states_zone_status ON public.emergency_states USING btree (zone_id, status);

CREATE INDEX idx_notifications_user_created ON public.notifications USING btree (user_id, created_at DESC, id);

CREATE INDEX idx_notifications_user_unread ON public.notifications USING btree (user_id) WHERE (read_at IS NULL);

CREATE INDEX idx_push_tokens_user_id ON public.push_tokens USING btree (user_id);

CREATE INDEX idx_support_services_zone_type ON public.support_services USING btree (zone_id, type);

CREATE INDEX idx_sync_operations_user_status ON public.sync_operations USING btree (user_id, status);

CREATE INDEX idx_users_status ON public.users USING btree (status);

CREATE INDEX idx_users_zone_id ON public.users USING btree (zone_id);

CREATE INDEX idx_vulnerability_reports_activos_categoria ON public.vulnerability_reports USING btree (zone_id, category) WHERE (status = 'activo'::public.report_status);

CREATE INDEX idx_vulnerability_reports_por_escalar ON public.vulnerability_reports USING btree (created_at) WHERE ((status = 'activo'::public.report_status) AND (escalated_at IS NULL));

CREATE INDEX idx_vulnerability_reports_reporter ON public.vulnerability_reports USING btree (reporter_user_id);

CREATE INDEX idx_vulnerability_reports_zone_activo_expires ON public.vulnerability_reports USING btree (zone_id, expires_at, created_at DESC) WHERE (status = 'activo'::public.report_status);

CREATE INDEX idx_vulnerability_reports_zone_status ON public.vulnerability_reports USING btree (zone_id, status);

CREATE INDEX idx_vulnerability_reports_zone_status_created ON public.vulnerability_reports USING btree (zone_id, status, created_at DESC);

CREATE INDEX idx_weather_alerts_vigentes ON public.weather_alerts USING btree (zone_id, valid_until DESC);

CREATE TRIGGER trg_limitar_reportes BEFORE INSERT ON public.vulnerability_reports FOR EACH ROW EXECUTE FUNCTION public.fn_limitar_reportes();

CREATE TRIGGER trg_normalizar_reported_at BEFORE INSERT ON public.vulnerability_reports FOR EACH ROW EXECUTE FUNCTION public.fn_normalizar_reported_at();

CREATE TRIGGER trg_notif_estado_cuenta AFTER UPDATE OF status ON public.users FOR EACH ROW EXECUTE FUNCTION public.fn_notif_estado_cuenta();

CREATE TRIGGER trg_notif_estado_emergencia AFTER INSERT ON public.emergency_states FOR EACH ROW EXECUTE FUNCTION public.fn_notif_estado_emergencia();

CREATE TRIGGER trg_notificar_alerta_temprana AFTER INSERT ON public.weather_alerts FOR EACH ROW EXECUTE FUNCTION public.fn_notificar_alerta_temprana();

CREATE TRIGGER trg_notificar_nuevo_reporte AFTER INSERT ON public.vulnerability_reports FOR EACH ROW EXECUTE FUNCTION public.fn_notificar_nuevo_reporte();

CREATE TRIGGER trg_notificar_reporte_resuelto AFTER UPDATE OF status ON public.vulnerability_reports FOR EACH ROW WHEN (((old.status = 'activo'::public.report_status) AND (new.status = 'resuelto'::public.report_status) AND (new.resolved_by_user_id IS NOT NULL))) EXECUTE FUNCTION public.fn_notificar_reporte_resuelto();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.critical_resources FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.emergency_states FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.notifications FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.push_tokens FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.shelters FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.support_services FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.sync_operations FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.vulnerability_reports FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.zones FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

ALTER TABLE ONLY public.critical_resources
    ADD CONSTRAINT critical_resources_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.critical_resources
    ADD CONSTRAINT critical_resources_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.emergency_states
    ADD CONSTRAINT emergency_states_activated_by_user_id_fkey FOREIGN KEY (activated_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.emergency_states
    ADD CONSTRAINT emergency_states_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.push_tokens
    ADD CONSTRAINT push_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.report_responders
    ADD CONSTRAINT report_responders_report_id_fkey FOREIGN KEY (report_id) REFERENCES public.vulnerability_reports(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.report_responders
    ADD CONSTRAINT report_responders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.shelters
    ADD CONSTRAINT shelters_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.support_services
    ADD CONSTRAINT support_services_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.support_services
    ADD CONSTRAINT support_services_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.sync_operations
    ADD CONSTRAINT sync_operations_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.vulnerability_reports
    ADD CONSTRAINT vulnerability_reports_reporter_user_id_fkey FOREIGN KEY (reporter_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.vulnerability_reports
    ADD CONSTRAINT vulnerability_reports_resolved_by_user_id_fkey FOREIGN KEY (resolved_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.vulnerability_reports
    ADD CONSTRAINT vulnerability_reports_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.weather_alerts
    ADD CONSTRAINT weather_alerts_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES public.users(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.weather_alerts
    ADD CONSTRAINT weather_alerts_zone_id_fkey FOREIGN KEY (zone_id) REFERENCES public.zones(id) ON DELETE CASCADE;

ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "app_config lectura publica" ON public.app_config FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.critical_resources ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.emergency_states ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY notifications_leer_propias ON public.notifications FOR SELECT TO authenticated USING ((user_id = auth.uid()));

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.report_responders ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.shelters ENABLE ROW LEVEL SECURITY;

CREATE POLICY shelters_leer ON public.shelters FOR SELECT TO authenticated USING ((zone_id = ( SELECT u.zone_id
   FROM public.users u
  WHERE (u.id = auth.uid()))));

ALTER TABLE public.support_services ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.sync_operations ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

CREATE POLICY users_actualizar_su_avatar ON public.users FOR UPDATE TO authenticated USING ((id = auth.uid())) WITH CHECK ((id = auth.uid()));

CREATE POLICY users_leer_propia ON public.users FOR SELECT TO authenticated USING ((id = auth.uid()));

ALTER TABLE public.vulnerability_reports ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.weather_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY weather_alerts_leer ON public.weather_alerts FOR SELECT TO authenticated USING (((zone_id IS NULL) OR (zone_id = ( SELECT u.zone_id
   FROM public.users u
  WHERE (u.id = auth.uid())))));

ALTER TABLE public.zones ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON FUNCTION public.fn_archivar_reportes_vencidos() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.fn_atender_reporte(p_report_id uuid, p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fn_atender_reporte(p_report_id uuid, p_user_id uuid) TO service_role;

REVOKE ALL ON FUNCTION public.fn_escalar_reportes_sin_atender() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.fn_notificar_usuario(p_usuario uuid, p_tipo public.notification_type, p_payload jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.fn_notificar_zona(p_zona uuid, p_excluir uuid, p_tipo public.notification_type, p_payload jsonb) FROM PUBLIC;

REVOKE ALL ON FUNCTION public.fn_pedir_refuerzo(p_report_id uuid, p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fn_pedir_refuerzo(p_report_id uuid, p_user_id uuid) TO service_role;

REVOKE ALL ON FUNCTION public.fn_soltar_reporte(p_report_id uuid, p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.fn_soltar_reporte(p_report_id uuid, p_user_id uuid) TO service_role;

GRANT ALL ON FUNCTION public.fn_zona_por_ubicacion(p_lat double precision, p_lng double precision) TO anon;
GRANT ALL ON FUNCTION public.fn_zona_por_ubicacion(p_lat double precision, p_lng double precision) TO authenticated;
GRANT ALL ON FUNCTION public.fn_zona_por_ubicacion(p_lat double precision, p_lng double precision) TO service_role;

GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;
GRANT ALL ON FUNCTION public.handle_new_user() TO authenticated;
GRANT ALL ON FUNCTION public.handle_new_user() TO anon;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.app_config TO service_role;
GRANT SELECT ON TABLE public.app_config TO anon;
GRANT SELECT ON TABLE public.app_config TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.critical_resources TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.emergency_states TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.notifications TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.push_tokens TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.report_responders TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.shelters TO service_role;
GRANT SELECT ON TABLE public.shelters TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.support_services TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.sync_operations TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.users TO service_role;

GRANT UPDATE(avatar_url) ON TABLE public.users TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.vulnerability_reports TO service_role;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.weather_alerts TO service_role;
GRANT SELECT ON TABLE public.weather_alerts TO authenticated;

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.zones TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT,USAGE ON SEQUENCES TO service_role;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT,INSERT,DELETE,UPDATE ON TABLES TO service_role;

-- =============================================================================
-- 2. INTEGRACIÓN CON SUPABASE (auth, realtime, tareas programadas)
-- =============================================================================
SET search_path = public;

-- Vecino nuevo: valida que su ubicación esté en un distrito atendido y crea su fila en public.users.
DROP TRIGGER IF EXISTS validar_ubicacion_zona ON auth.users;
CREATE TRIGGER validar_ubicacion_zona
  BEFORE INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.fn_validar_ubicacion();

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Avisos en tiempo real dentro de la app (banner de alertas, toasts de reportes).
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN undefined_object THEN NULL; -- proyecto sin publicación supabase_realtime
END $$;

-- pg_cron: escalar reportes sin voluntarios (cada minuto) y archivar los vencidos (cada 10 min).
-- Si pg_cron no está disponible el esquema igual se crea; el backend oculta los vencidos.
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname IN ('escalar_reportes_sin_atender', 'archivar_reportes_vencidos');
  PERFORM cron.schedule('escalar_reportes_sin_atender', '* * * * *', 'SELECT public.fn_escalar_reportes_sin_atender()');
  PERFORM cron.schedule('archivar_reportes_vencidos', '*/10 * * * *', 'SELECT public.fn_archivar_reportes_vencidos()');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'pg_cron no disponible (%); el escalamiento automático no correrá.', SQLERRM;
END $$;

-- =============================================================================
-- 3. DATOS INICIALES DE CATACAOS
-- =============================================================================

-- Distrito de Catacaos (contorno OpenStreetMap, relación 1986174, ODbL) y sus centros poblados de referencia.
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('df49bfce-0942-4354-8fe6-6849d7499f79', 'Catacaos', 'Piura', -5.265480, -80.676080, '2026-11-28 03:16:40.072386-05', '2026-11-28 03:16:40.072386-05', '[[-80.80513, -5.22199], [-80.7852602, -5.2219046], [-80.7562924, -5.2757511], [-80.7531381, -5.2854303], [-80.7526875, -5.2868832], [-80.7521564, -5.2885551], [-80.7513249, -5.291087], [-80.7511318, -5.291712], [-80.7506329, -5.2915731], [-80.7499731, -5.2915197], [-80.7491201, -5.2914128], [-80.7492542, -5.2916105], [-80.7494098, -5.2920378], [-80.7499033, -5.2926574], [-80.7503218, -5.2930153], [-80.7504398, -5.2932397], [-80.750472, -5.2934854], [-80.7504022, -5.2938272], [-80.7500535, -5.2939875], [-80.7495332, -5.2942973], [-80.7490289, -5.294746], [-80.7480526, -5.2965621], [-80.7443941, -5.2993076], [-80.7442117, -5.29872], [-80.7430852, -5.2969467], [-80.7368732, -5.3008139], [-80.7347489, -5.30216], [-80.7332039, -5.3033778], [-80.7310849, -5.3046598], [-80.7278609, -5.3068925], [-80.7268471, -5.3076456], [-80.7260853, -5.3083454], [-80.7256768, -5.309391], [-80.7254158, -5.3098331], [-80.7209134, -5.3074813], [-80.719859, -5.3067778], [-80.7188113, -5.3056742], [-80.7183714, -5.3046669], [-80.7180282, -5.3041441], [-80.7176279, -5.3042697], [-80.7173275, -5.3042256], [-80.7165927, -5.3041423], [-80.7160257, -5.3037703], [-80.7158017, -5.3036235], [-80.7149756, -5.3029291], [-80.7142246, -5.3021065], [-80.7137096, -5.3015297], [-80.7133234, -5.3010062], [-80.7123363, -5.3000768], [-80.7108343, -5.2992916], [-80.7090211, -5.2984743], [-80.7086389, -5.2981392], [-80.7085159, -5.3002961], [-80.7065739, -5.3012934], [-80.7045806, -5.3019913], [-80.7034245, -5.3022223], [-80.7025102, -5.3007592], [-80.701226, -5.3008988], [-80.7010818, -5.3031748], [-80.7012963, -5.3046811], [-80.7012534, -5.3054076], [-80.7008457, -5.3076723], [-80.7001591, -5.3095418], [-80.7000196, -5.3107276], [-80.6995911, -5.3122479], [-80.6985229, -5.3121805], [-80.6957227, -5.3131847], [-80.6939471, -5.3133716], [-80.6917369, -5.3129763], [-80.6898969, -5.3126452], [-80.688993, -5.3134197], [-80.6875339, -5.3138684], [-80.6869277, -5.313879], [-80.6865239, -5.3138827], [-80.6858203, -5.3138827], [-80.6852079, -5.3138676], [-80.6848303, -5.313863], [-80.683803, -5.313863], [-80.6831667, -5.3138548], [-80.6829857, -5.313848], [-80.6827413, -5.3138579], [-80.6826165, -5.3138434], [-80.6824254, -5.3139024], [-80.6819558, -5.3140465], [-80.6814887, -5.314182], [-80.6808025, -5.3143904], [-80.6805482, -5.3144605], [-80.679786, -5.314677], [-80.6791478, -5.3148679], [-80.6787688, -5.3149748], [-80.6758164, -5.3157713], [-80.6756114, -5.315836], [-80.674949, -5.3159328], [-80.6746513, -5.3159969], [-80.6741068, -5.3161064], [-80.6734389, -5.3162559], [-80.6729883, -5.3163414], [-80.6727362, -5.3163788], [-80.6724545, -5.3164055], [-80.6721836, -5.3164536], [-80.6715059, -5.3165683], [-80.670668, -5.3166387], [-80.6701016, -5.3166972], [-80.6696445, -5.3167461], [-80.6681737, -5.3168809], [-80.6678331, -5.3169129], [-80.666416, -5.3170195], [-80.6661272, -5.3169396], [-80.6657249, -5.3169877], [-80.6652528, -5.3170785], [-80.6646466, -5.3172307], [-80.6643811, -5.3172868], [-80.6641692, -5.3172895], [-80.6637964, -5.3172975], [-80.6634745, -5.3172654], [-80.6631285, -5.3172468], [-80.6625411, -5.3173162], [-80.66109, -5.3176634], [-80.6599313, -5.3179812], [-80.6582683, -5.318518], [-80.6551543, -5.3192684], [-80.6539902, -5.3195195], [-80.6532982, -5.3196236], [-80.651941, -5.3197839], [-80.6506482, -5.3199281], [-80.648229, -5.3202288], [-80.6455371, -5.3204757], [-80.6430083, -5.3209102], [-80.6425514, -5.3213482], [-80.6378957, -5.3212534], [-80.6218386, -5.3208761], [-80.6122685, -5.3144879], [-80.6119681, -5.3104285], [-80.6109687, -5.3088007], [-80.6060312, -5.3056777], [-80.6006797, -5.307041], [-80.5969551, -5.3068847], [-80.5937187, -5.307207], [-80.5908184, -5.3055722], [-80.5899257, -5.3033691], [-80.5882989, -5.3012715], [-80.5860957, -5.301377], [-80.5816895, -5.3034218], [-80.5800117, -5.303791], [-80.5779101, -5.3040507], [-80.5764237, -5.3036601], [-80.5741875, -5.3040507], [-80.5729805, -5.3042617], [-80.5706739, -5.3039472], [-80.5693281, -5.304547], [-80.5662246, -5.3034375], [-80.5631719, -5.304209], [-80.5613457, -5.3036601], [-80.5478535, -5.3021621], [-80.5442851, -5.3022676], [-80.541873, -5.3013242], [-80.5377811, -5.3016387], [-80.5334082, -5.3029922], [-80.5297539, -5.3027402], [-80.523459, -5.301586], [-80.5147832, -5.300334], [-80.5054706, -5.3009981], [-80.5001485, -5.3023301], [-80.4971777, -5.3037363], [-80.4967189, -5.3037838], [-80.4936947, -5.3040802], [-80.5035211, -5.3374553], [-80.5027485, -5.3647587], [-80.5171252, -5.3874038], [-80.5249572, -5.418486], [-80.5256347, -5.4210918], [-80.5266953, -5.4226088], [-80.528369, -5.42498], [-80.5306006, -5.428056], [-80.5396557, -5.4371559], [-80.5450631, -5.4461916], [-80.548668, -5.4623829], [-80.5666709, -5.4760213], [-80.567334, -5.4846308], [-80.5675829, -5.4868292], [-80.5525801, -5.4922695], [-80.5489707, -5.5115566], [-80.5423886, -5.5447246], [-80.5375292, -5.5681738], [-80.5346289, -5.6016055], [-80.5023047, -5.6141152], [-80.4478496, -5.6334726], [-80.3596934, -5.6658613], [-80.3429687, -5.6720058], [-80.3229727, -5.6793262], [-80.3209844, -5.6785918], [-80.3181504, -5.6787578], [-80.3157285, -5.6784257], [-80.3136426, -5.6774238], [-80.3117246, -5.6777578], [-80.3072187, -5.6759218], [-80.3035489, -5.6759218], [-80.298627, -5.6767578], [-80.2912011, -5.6779257], [-80.2868632, -5.6812637], [-80.2851954, -5.6817637], [-80.2824414, -5.6820137], [-80.2783535, -5.6840156], [-80.2730136, -5.6866016], [-80.2678416, -5.6876856], [-80.2638379, -5.6906055], [-80.261502, -5.6918575], [-80.2581641, -5.6919413], [-80.2539101, -5.6939435], [-80.2520547, -5.6956815], [-80.2498222, -5.6986152], [-80.2474024, -5.7017851], [-80.2453145, -5.7026211], [-80.2434805, -5.7044551], [-80.2410626, -5.707125], [-80.2392266, -5.707875], [-80.2376406, -5.707709], [-80.2350547, -5.709461], [-80.2306329, -5.7129648], [-80.2286309, -5.7142988], [-80.222957, -5.7156347], [-80.221457, -5.7166347], [-80.2179531, -5.7188047], [-80.2076895, -5.7214766], [-80.2036035, -5.7244785], [-80.1954277, -5.7324023], [-80.1931739, -5.7342382], [-80.1901699, -5.7352382], [-80.1849142, -5.7383262], [-80.1813301, -5.7409121], [-80.1790742, -5.7445], [-80.1773574, -5.7466797], [-80.1684804, -5.7523418], [-80.1623417, -5.755336], [-80.1604707, -5.7556797], [-80.1543809, -5.7586836], [-80.1486249, -5.7619356], [-80.1463711, -5.7639395], [-80.1433672, -5.7642735], [-80.1406992, -5.7651896], [-80.1379454, -5.7682773], [-80.1282676, -5.7739492], [-80.1240664, -5.7771387], [-80.112416, -5.784545], [-80.1105801, -5.7856308], [-80.1090801, -5.7877987], [-80.1008204, -5.7918027], [-80.0967698, -5.7933797], [-80.0921473, -5.7951292], [-80.0952244, -5.7829979], [-80.096984, -5.7799664], [-80.0978423, -5.7773619], [-80.0992156, -5.7752697], [-80.0996447, -5.7726224], [-80.1010609, -5.770701], [-80.1017046, -5.7686515], [-80.1024771, -5.7673279], [-80.102284, -5.7641896], [-80.1029277, -5.7615636], [-80.1015759, -5.7558634], [-80.1015115, -5.7509743], [-80.0996661, -5.7476438], [-80.100031, -5.7430748], [-80.0985719, -5.7394026], [-80.0988294, -5.7359866], [-80.0932504, -5.7310333], [-80.0911904, -5.7265924], [-80.0917912, -5.7234325], [-80.0909329, -5.7198456], [-80.0913621, -5.7171127], [-80.0900746, -5.7140381], [-80.0902463, -5.7122446], [-80.0941087, -5.7082306], [-80.0935079, -5.7052414], [-80.0953103, -5.7025084], [-80.0892163, -5.7023376], [-80.0700761, -5.6975549], [-80.066557, -5.6981527], [-80.0612355, -5.6845729], [-80.0659562, -5.6777402], [-80.0711919, -5.6735551], [-80.0701619, -5.6709074], [-80.0681878, -5.667918], [-80.0663854, -5.6563874], [-80.0697328, -5.6463086], [-80.0681878, -5.6410129], [-80.0637246, -5.6309338], [-80.0571156, -5.6187191], [-80.0575448, -5.6159003], [-80.0554849, -5.6078709], [-80.0568581, -5.5981329], [-80.0558283, -5.5929221], [-80.0572015, -5.5865155], [-80.0570299, -5.5780585], [-80.0528241, -5.5628956], [-80.0529105, -5.5550686], [-80.0545407, -5.5538831], [-80.055635, -5.5539258], [-80.0581026, -5.5550577], [-80.0681448, -5.5573002], [-80.0707412, -5.5571934], [-80.072093, -5.5555062], [-80.072887, -5.5555703], [-80.0744963, -5.5570439], [-80.075934, -5.5583253], [-80.0783372, -5.5599484], [-80.0803328, -5.5604824], [-80.0825858, -5.560728], [-80.0827481, -5.5606028], [-80.083015, -5.5603969], [-80.0842246, -5.5593418], [-80.084623, -5.557502], [-80.0846719, -5.5566582], [-80.0850195, -5.5562597], [-80.0851172, -5.5558125], [-80.0851172, -5.5552656], [-80.0863632, -5.552332], [-80.0882012, -5.5472617], [-80.0892461, -5.5452226], [-80.0908867, -5.5432343], [-80.0923535, -5.5416288], [-80.0939687, -5.5407988], [-80.0951132, -5.5405507], [-80.096207, -5.5398533], [-80.0972011, -5.5390586], [-80.0980957, -5.5379648], [-80.0987422, -5.5369707], [-80.0997382, -5.5360253], [-80.1015761, -5.5343847], [-80.1028185, -5.5334902], [-80.1038612, -5.5328965], [-80.1041601, -5.5324981], [-80.1045586, -5.5313535], [-80.105252, -5.529166], [-80.1060996, -5.5273262], [-80.1076895, -5.5228516], [-80.1080391, -5.5207128], [-80.1080391, -5.5190722], [-80.1088711, -5.5186152], [-80.1105292, -5.5177637], [-80.1106895, -5.5176895], [-80.1125079, -5.5168086], [-80.1125976, -5.5167362], [-80.1146699, -5.5159433], [-80.1167851, -5.5150957], [-80.1186289, -5.5142871], [-80.1199024, -5.5136913], [-80.1203789, -5.5134453], [-80.1210605, -5.5130957], [-80.1211524, -5.5130663], [-80.1219492, -5.5126641], [-80.1220625, -5.5126347], [-80.1229922, -5.5121582], [-80.1238105, -5.5117832], [-80.124416, -5.5115058], [-80.1248652, -5.5112988], [-80.1259042, -5.5108222], [-80.1269042, -5.5093457], [-80.1299336, -5.5060156], [-80.1345507, -5.4993516], [-80.1446211, -5.4852715], [-80.1552382, -5.4705311], [-80.1598906, -5.4640683], [-80.1693829, -5.451252], [-80.1805722, -5.4370332], [-80.1844864, -5.4322695], [-80.1899924, -5.4243847], [-80.1956914, -5.4164257], [-80.2044082, -5.4043398], [-80.2120176, -5.3944023], [-80.2210215, -5.3820937], [-80.2291074, -5.3710566], [-80.2348047, -5.3630723], [-80.2375, -5.3596132], [-80.2394316, -5.3572226], [-80.2488261, -5.3451172], [-80.2525039, -5.3399296], [-80.2596733, -5.3299777], [-80.2601051, -5.329708], [-80.2628947, -5.327713], [-80.266285, -5.3257474], [-80.2786017, -5.3175859], [-80.3180312, -5.292127], [-80.3181816, -5.2920645], [-80.3192854, -5.2913487], [-80.3205729, -5.2903018], [-80.3221607, -5.289554], [-80.3238774, -5.2882934], [-80.3253579, -5.2873319], [-80.3276754, -5.2858469], [-80.330291, -5.2840606], [-80.3487559, -5.2624472], [-80.3509906, -5.260325], [-80.3514887, -5.2597782], [-80.3511391, -5.2580379], [-80.3501957, -5.2555515], [-80.3496488, -5.2531649], [-80.3494495, -5.2513758], [-80.3492016, -5.2500809], [-80.3482075, -5.2476962], [-80.3473127, -5.2449618], [-80.3470628, -5.2421297], [-80.3467641, -5.2396434], [-80.3467641, -5.2385497], [-80.3469145, -5.2368094], [-80.3470628, -5.2354675], [-80.346807, -5.2331785], [-80.3468773, -5.2331765], [-80.3546114, -5.2340487], [-80.3648007, -5.2324452], [-80.3650176, -5.2324218], [-80.3760527, -5.2312402], [-80.3866191, -5.230586], [-80.3938965, -5.2311231], [-80.4029726, -5.2310235], [-80.4116114, -5.2314628], [-80.4145039, -5.2324277], [-80.4210664, -5.2318183], [-80.4210801, -5.2318163], [-80.4225274, -5.2316816], [-80.4277461, -5.232252], [-80.436207, -5.2328652], [-80.4408105, -5.2325137], [-80.4476954, -5.2320762], [-80.4532617, -5.2326016], [-80.4597949, -5.2342246], [-80.4687402, -5.2384766], [-80.4726426, -5.2393985], [-80.4772461, -5.2392226], [-80.4810156, -5.2399238], [-80.4843049, -5.2407128], [-80.4870664, -5.2409766], [-80.4920215, -5.2409766], [-80.4995605, -5.2393985], [-80.505832, -5.2383906], [-80.5109629, -5.2375566], [-80.5154785, -5.2360663], [-80.516873, -5.2356055], [-80.5169141, -5.2356172], [-80.5169434, -5.2356387], [-80.5186289, -5.2368242], [-80.5201895, -5.2381915], [-80.522625, -5.2394141], [-80.5232207, -5.2397403], [-80.5249082, -5.2406191], [-80.5265037, -5.241879], [-80.5270996, -5.2425663], [-80.528957, -5.244086], [-80.5306426, -5.2446406], [-80.5314824, -5.2446231], [-80.5330176, -5.2447051], [-80.5345332, -5.2453457], [-80.5353614, -5.2459746], [-80.5385722, -5.2489062], [-80.5401954, -5.2503457], [-80.541459, -5.251334], [-80.542586, -5.2517871], [-80.5443555, -5.2516523], [-80.5452129, -5.2517617], [-80.5466739, -5.2525762], [-80.5489824, -5.2542422], [-80.5511739, -5.2558731], [-80.5537187, -5.2574121], [-80.5554316, -5.2581016], [-80.5671001, -5.2561789], [-80.600228, -5.2479791], [-80.6218815, -5.2489781], [-80.6291127, -5.2345013], [-80.6300139, -5.2353827], [-80.6340158, -5.2323484], [-80.6357029, -5.2311385], [-80.6381089, -5.2331765], [-80.6395975, -5.2321267], [-80.6407401, -5.2313334], [-80.6430817, -5.2297094], [-80.6438595, -5.2291672], [-80.6463701, -5.2274391], [-80.6471828, -5.2268581], [-80.6475945, -5.2265776], [-80.6480175, -5.2262871], [-80.6485507, -5.2259085], [-80.6546903, -5.2228021], [-80.6544811, -5.2210979], [-80.6542933, -5.2187474], [-80.6540456, -5.2174447], [-80.6634034, -5.2145738], [-80.667146, -5.2189362], [-80.6916898, -5.2021043], [-80.6903017, -5.1988921], [-80.6918764, -5.1970952], [-80.6924665, -5.1960801], [-80.6930029, -5.1949262], [-80.6933409, -5.1940447], [-80.6971645, -5.1886368], [-80.7070148, -5.1742081], [-80.7074761, -5.1733052], [-80.70768, -5.1721138], [-80.7073243, -5.1701416], [-80.7095414, -5.1697523], [-80.7136828, -5.1684968], [-80.7140046, -5.1685449], [-80.714187, -5.1683686], [-80.7145733, -5.1682297], [-80.7208175, -5.1662636], [-80.72321, -5.1655424], [-80.7246584, -5.1650508], [-80.7260319, -5.1644083], [-80.7266915, -5.1640998], [-80.7275122, -5.1636137], [-80.7295239, -5.1626253], [-80.7299852, -5.1623368], [-80.7310259, -5.1618025], [-80.731836, -5.1614766], [-80.7326782, -5.1612095], [-80.7331932, -5.1611881], [-80.7339495, -5.1608889], [-80.7348669, -5.1603012], [-80.7393164, -5.1574723], [-80.7677679, -5.1514946], [-80.768082, -5.1520038], [-80.769457, -5.1555351], [-80.7714375, -5.1583086], [-80.7720489, -5.1596055], [-80.7728417, -5.162127], [-80.7736329, -5.1645742], [-80.7739941, -5.1663028], [-80.7757402, -5.1738457], [-80.7759395, -5.1745566], [-80.7762266, -5.1750722], [-80.7768164, -5.1757128], [-80.7781191, -5.1767871], [-80.7785547, -5.1773476], [-80.7788614, -5.1779648], [-80.7792715, -5.1786035], [-80.7797559, -5.1789882], [-80.7805507, -5.1793457], [-80.7814707, -5.1798066], [-80.7819882, -5.1804923], [-80.7824199, -5.1811016], [-80.7835937, -5.1818535], [-80.7846954, -5.1832343], [-80.7855899, -5.1845898], [-80.7857579, -5.185705], [-80.786459, -5.1866895], [-80.7866132, -5.1884531], [-80.7872539, -5.1905], [-80.7878926, -5.192086], [-80.7889922, -5.194543], [-80.7903476, -5.1967147], [-80.7931621, -5.2001191], [-80.7944941, -5.2015526], [-80.7972305, -5.2053887], [-80.7985605, -5.2077441], [-80.7997891, -5.2103027], [-80.8028233, -5.2157397], [-80.8043897, -5.2197036], [-80.80513, -5.22199]]');
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('3c5b9acc-5070-47ee-a51d-39c96a9b165a', 'Monte Sullón', 'Catacaos', -5.272246, -80.678427, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('fb0d6609-7afc-4ebd-9d29-827e470a6986', 'Narihualá', 'Catacaos', -5.293554, -80.687061, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('50e87535-cfad-47d8-ae57-9971a614c2ba', 'Simbilá', 'Catacaos', -5.246272, -80.650173, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('b72a6e57-f673-460a-bc3e-1739dbba2dde', 'La Legua', 'Catacaos', -5.235042, -80.657788, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('111701ef-650d-4466-9617-2e987382a018', 'Pedregal Grande', 'Catacaos', -5.306419, -80.685183, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('58bfd484-01e6-4e81-98e0-b2ee21b10859', 'Pedregal Chico', 'Catacaos', -5.300592, -80.693312, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('3bd20feb-1705-4b14-bc62-d6605280e6cc', 'La Campiña', 'Catacaos', -5.298001, -80.683393, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('a821c70d-d725-4d66-80bc-62863e550ace', 'Viduque', 'Catacaos', -5.252756, -80.664497, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('d468a26a-c06f-4838-8689-91499e8c67d7', 'Mocará', 'Catacaos', -5.301320, -80.705900, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('291973c6-0f35-4689-b101-893b2cd1c452', 'Paredones', 'Catacaos', -5.268820, -80.704060, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('1ac190d5-997f-4738-b7d4-d6fd50923942', 'Monte Castillo', 'Catacaos', -5.279170, -80.713070, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('708cfca6-0d13-4c1f-bfff-a8f07011186e', 'Cumbibira', 'Catacaos', -5.267510, -80.736990, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('f0ae5e45-d98b-4665-bc08-e12f27c1eca7', 'San Jacinto', 'Catacaos', -5.247610, -80.670560, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.zones (id, name, city, center_lat, center_lng, created_at, updated_at, boundary) VALUES ('c9a085c1-c734-43de-8d41-89564277e143', 'Dos Ánimas', 'Catacaos', NULL, NULL, '2026-11-28 03:16:40.077472-05', '2026-11-28 03:16:40.077472-05', NULL);
INSERT INTO public.support_services (id, zone_id, name, type, phone, address_summary, location_lat, location_lng, hours, is_verified, created_by_user_id, created_at, updated_at) VALUES ('375135b3-64bd-4a12-81fe-48f3dea47d3f', NULL, 'SAMU - Emergencias médicas', 'salud', '106', 'Atención móvil de urgencias', NULL, NULL, '24 horas', false, NULL, '2026-11-28 03:16:37.933661-05', '2026-11-28 03:16:37.933661-05');
INSERT INTO public.support_services (id, zone_id, name, type, phone, address_summary, location_lat, location_lng, hours, is_verified, created_by_user_id, created_at, updated_at) VALUES ('de5f3a1f-25e0-4e38-9502-ec98f057eec6', NULL, 'Bomberos', 'bomberos', '116', 'Central de emergencias', NULL, NULL, '24 horas', false, NULL, '2026-11-28 03:16:37.933661-05', '2026-11-28 03:16:37.933661-05');
INSERT INTO public.support_services (id, zone_id, name, type, phone, address_summary, location_lat, location_lng, hours, is_verified, created_by_user_id, created_at, updated_at) VALUES ('17d5bc13-f949-4ce6-8d3a-62ac94ae00b1', NULL, 'Policía Nacional', 'policia', '105', 'Central de emergencias', NULL, NULL, '24 horas', false, NULL, '2026-11-28 03:16:37.933661-05', '2026-11-28 03:16:37.933661-05');

-- Albergues SIMULADOS en locales reales de Catacaos (OpenStreetMap). Reemplázalos por los oficiales.
INSERT INTO public.shelters (zone_id, name, address, lat, lng, capacity, occupancy, status, services, is_simulated)
SELECT z.id, v.name, v.address, v.lat, v.lng, v.capacity, v.occupancy, v.status, v.services, true
  FROM public.zones z,
  (VALUES
    ('Coliseo Edilberto «Pirilo» Gómez', 'Catacaos Centro', -5.264580, -80.671200, 300, 120, 'abierto', ARRAY['agua', 'alimentos', 'primeros_auxilios', 'banos']),
    ('COAR Piura', 'Av. Ramón Castilla, Catacaos', -5.264000, -80.662860, 250, 60, 'abierto', ARRAY['agua', 'alimentos', 'camas', 'banos']),
    ('I.E. San Juan Bautista', 'Catacaos Centro', -5.265630, -80.673190, 150, 150, 'lleno', ARRAY['agua', 'banos']),
    ('I.E. Almirante Miguel Grau', 'Pueblo Nuevo de Catacaos', -5.260660, -80.675410, 150, 40, 'abierto', ARRAY['agua', 'alimentos', 'banos']),
    ('I.E. 14036 San Miguel Arcángel', 'Monte Sullón, Catacaos', -5.274560, -80.682720, 120, 35, 'abierto', ARRAY['agua', 'primeros_auxilios', 'banos']),
    ('I.E. Nuestra Señora del Carmen', 'La Legua, Catacaos', -5.233620, -80.658220, 100, 20, 'abierto', ARRAY['agua', 'banos']),
    ('I.E. N.° 14031', 'Simbilá, Catacaos', -5.244220, -80.649800, 100, 15, 'abierto', ARRAY['agua', 'banos']),
    ('I.E. N.° 14041', 'Narihualá, Catacaos', -5.291080, -80.687330, 100, 10, 'abierto', ARRAY['agua', 'alimentos']),
    ('I.E. Genaro Martínez Silva', 'Pedregal Grande, Catacaos', -5.308120, -80.689690, 120, 30, 'abierto', ARRAY['agua', 'alimentos', 'banos']),
    ('I.E. Dr. Bonifacio Briceño Rentería', 'Monte Castillo, Catacaos', -5.279090, -80.712920, 80, 0, 'abierto', ARRAY['agua'])
  ) AS v(name, address, lat, lng, capacity, occupancy, status, services)
 WHERE z.name = 'Catacaos'
ON CONFLICT (zone_id, name) DO NOTHING;

-- Aviso SIMULADO con el contexto real de la emergencia (se repite solo si no hay uno vigente).
INSERT INTO public.weather_alerts (zone_id, level, title, description, source, valid_from, valid_until)
SELECT z.id, 'naranja',
       'Lluvias de fuerte intensidad en Catacaos',
       'Se esperan acumulados que podrían superar los 100 mm. Riesgo de inundación de calles y viviendas, colapso de desagüe y cortes de agua potable. Ten lista tu mochila de emergencia y ubica tu albergue más cercano.',
       'SENAMHI (simulado)', now(), now() + interval '48 hours'
  FROM public.zones z
 WHERE z.name = 'Catacaos'
   AND NOT EXISTS (SELECT 1 FROM public.weather_alerts a WHERE a.zone_id = z.id AND a.valid_until > now());

-- =============================================================================
-- CÓMO SUMAR UN DISTRITO (ej. Veintiséis de Octubre)
-- =============================================================================
-- 1. INSERT INTO public.zones (name, city, center_lat, center_lng, boundary)
--    VALUES ('Veintiséis de Octubre', 'Piura', <lat>, <lng>, '[[lng,lat], ...]'::jsonb);
--    (contorno de OpenStreetMap: nominatim.openstreetmap.org/search?q=...&polygon_geojson=1)
-- 2. Agrega el mismo contorno a SERVICE_AREAS en src/utils/geo.ts y backend/src/utils/serviceArea.ts.
-- 3. Carga sus albergues en public.shelters.
