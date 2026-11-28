-- 0002: Datos oficiales con fuente, estado de ríos y quebradas, grupos de apoyo, mascotas y moderación.
-- Requiere 0001. Segura de repetir.
--
-- Regla de datos: todo albergue, alerta o lectura de río debe decir de dónde salió (source) y cuándo
-- (verified_at / observed_at / measured_at). La app muestra la fuente y la fecha al vecino. Se borran
-- los datos de ejemplo que traía 0001: en una emergencia real un dato inventado puede mandar a una
-- familia a un lugar equivocado.

-- =====================================================================
-- 1. FUERA LOS DATOS DE EJEMPLO
-- =====================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'public' AND table_name = 'shelters' AND column_name = 'is_simulated') THEN
    DELETE FROM public.shelters WHERE is_simulated;
  END IF;
END $$;
DELETE FROM public.weather_alerts WHERE source ILIKE '%simulad%';

-- =====================================================================
-- 2. ALBERGUES CON FUENTE OFICIAL
-- =====================================================================
ALTER TABLE public.shelters
  ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'Municipalidad Distrital de Catacaos' CHECK (char_length(source) BETWEEN 3 AND 120),
  ADD COLUMN IF NOT EXISTS source_url TEXT CHECK (char_length(source_url) <= 300),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- 'personas' o 'carpas' (los refugios temporales se cuentan por carpas).
  ADD COLUMN IF NOT EXISTS capacity_unit TEXT NOT NULL DEFAULT 'personas' CHECK (capacity_unit IN ('personas', 'carpas', 'familias'));
ALTER TABLE public.shelters ALTER COLUMN source DROP DEFAULT;
-- Ocupación desconocida = NULL (no 0): mostrar «197 cupos libres» sin saberlo sería falso.
ALTER TABLE public.shelters ALTER COLUMN occupancy DROP NOT NULL, ALTER COLUMN occupancy DROP DEFAULT;
ALTER TABLE public.shelters DROP COLUMN IF EXISTS is_simulated;

-- =====================================================================
-- 3. ALERTAS SENAMHI CON PRONÓSTICO Y LLUVIA OBSERVADA
-- =====================================================================
ALTER TABLE public.weather_alerts
  ADD COLUMN IF NOT EXISTS forecast_mm NUMERIC(6,1) CHECK (forecast_mm IS NULL OR forecast_mm >= 0),
  ADD COLUMN IF NOT EXISTS observed_mm NUMERIC(6,1) CHECK (observed_mm IS NULL OR observed_mm >= 0),
  ADD COLUMN IF NOT EXISTS observed_station TEXT CHECK (char_length(observed_station) <= 80),
  ADD COLUMN IF NOT EXISTS observed_at TIMESTAMPTZ;

-- =====================================================================
-- 4. RÍOS Y QUEBRADAS (lecturas de ANA / SENAMHI)
-- =====================================================================
-- Una fila por lectura. La app muestra la última de cada `name`. Si hay caudal y umbrales, el nivel
-- se calcula solo; si no (quebradas), se toma el nivel declarado en el boletín.
CREATE TABLE IF NOT EXISTS public.river_readings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),          -- 'Río Chira', 'Río Piura', 'Quebradas de Piura'
  kind TEXT NOT NULL DEFAULT 'rio' CHECK (kind IN ('rio', 'quebrada')),
  station TEXT CHECK (char_length(station) <= 80),                        -- 'Puente Sánchez Cerro', 'Ardilla'
  flow_m3s NUMERIC(8,2) CHECK (flow_m3s IS NULL OR flow_m3s >= 0),
  threshold_orange_m3s NUMERIC(8,2) CHECK (threshold_orange_m3s IS NULL OR threshold_orange_m3s > 0),
  threshold_red_m3s NUMERIC(8,2) CHECK (threshold_red_m3s IS NULL OR threshold_red_m3s > 0),
  level TEXT NOT NULL DEFAULT 'normal' CHECK (level IN ('normal', 'amarillo', 'naranja', 'rojo')),
  notes TEXT CHECK (char_length(notes) <= 500),
  measured_at TIMESTAMPTZ NOT NULL,
  source TEXT NOT NULL CHECK (char_length(source) BETWEEN 3 AND 120),
  source_url TEXT CHECK (char_length(source_url) <= 300),
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (measured_at <= now() + interval '1 hour')
);
CREATE INDEX IF NOT EXISTS idx_river_readings_ultima ON public.river_readings (name, measured_at DESC);

ALTER TABLE public.river_readings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS river_readings_leer ON public.river_readings;
CREATE POLICY river_readings_leer ON public.river_readings FOR SELECT TO authenticated USING (true);
GRANT SELECT ON public.river_readings TO authenticated;

-- Nivel por caudal (mismo cálculo en backend/src/utils/community.ts).
CREATE OR REPLACE FUNCTION public.fn_nivel_por_caudal()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.flow_m3s IS NOT NULL AND NEW.threshold_red_m3s IS NOT NULL AND NEW.flow_m3s >= NEW.threshold_red_m3s THEN
    NEW.level := 'rojo';
  ELSIF NEW.flow_m3s IS NOT NULL AND NEW.threshold_orange_m3s IS NOT NULL AND NEW.flow_m3s >= NEW.threshold_orange_m3s
        AND NEW.level <> 'rojo' THEN
    NEW.level := 'naranja';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_nivel_por_caudal ON public.river_readings;
CREATE TRIGGER trg_nivel_por_caudal
  BEFORE INSERT ON public.river_readings
  FOR EACH ROW EXECUTE FUNCTION public.fn_nivel_por_caudal();

-- Alerta de crecida: si el río pasa a naranja o rojo (y antes estaba más bajo), aviso urgente a todos.
-- El push al celular lo manda el backend al registrar la lectura.
CREATE OR REPLACE FUNCTION public.fn_notificar_crecida()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_rank CONSTANT jsonb := '{"normal":0,"amarillo":1,"naranja":2,"rojo":3}';
  v_prev TEXT;
BEGIN
  SELECT r.level INTO v_prev FROM public.river_readings r
   WHERE r.name = NEW.name AND r.id <> NEW.id AND r.measured_at <= NEW.measured_at
   ORDER BY r.measured_at DESC LIMIT 1;
  IF NEW.level IN ('naranja', 'rojo') AND (v_rank ->> NEW.level)::int > COALESCE((v_rank ->> v_prev)::int, 0) THEN
    INSERT INTO public.notifications (user_id, type, payload)
    SELECT u.id, 'sistema',
           jsonb_build_object('kind', 'alerta_crecida', 'reading_id', NEW.id, 'name', NEW.name, 'level', NEW.level,
                              'flow_m3s', NEW.flow_m3s, 'threshold_red_m3s', NEW.threshold_red_m3s,
                              'source', NEW.source, 'urgent', true)
      FROM public.users u;
  END IF;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'No se pudo avisar la crecida %: %', NEW.id, SQLERRM;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_notificar_crecida ON public.river_readings;
CREATE TRIGGER trg_notificar_crecida
  AFTER INSERT ON public.river_readings
  FOR EACH ROW EXECUTE FUNCTION public.fn_notificar_crecida();

-- =====================================================================
-- 5. GRUPOS DE APOYO (privados, solo por invitación)
-- =====================================================================
-- Sin columnas de ubicación a propósito: un grupo de calle no debe revelar dónde vive nadie,
-- en especial niños. Solo el backend (service_role) lee y escribe: RLS activo sin políticas.
CREATE TABLE IF NOT EXISTS public.support_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES public.zones(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 60),
  sector TEXT CHECK (char_length(sector) <= 60),                          -- 'Jr. Ica, cuadra 3' (texto libre, sin coordenadas)
  invite_code TEXT NOT NULL UNIQUE CHECK (invite_code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.group_members (
  group_id UUID NOT NULL REFERENCES public.support_groups(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'miembro' CHECK (role IN ('coordinador', 'miembro')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_group_members_user ON public.group_members (user_id);

CREATE TABLE IF NOT EXISTS public.group_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id UUID NOT NULL REFERENCES public.support_groups(id) ON DELETE CASCADE,
  author_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_group_posts_grupo ON public.group_posts (group_id, created_at DESC);

-- Máximo 50 integrantes: un grupo de calle, no una red social.
CREATE OR REPLACE FUNCTION public.fn_limitar_integrantes()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT count(*) FROM public.group_members m WHERE m.group_id = NEW.group_id) >= 50 THEN
    RAISE EXCEPTION 'El grupo ya tiene 50 integrantes' USING ERRCODE = '54000';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_limitar_integrantes ON public.group_members;
CREATE TRIGGER trg_limitar_integrantes BEFORE INSERT ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION public.fn_limitar_integrantes();

ALTER TABLE public.support_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.group_posts ENABLE ROW LEVEL SECURITY;

-- =====================================================================
-- 6. MASCOTAS PERDIDAS Y ENCONTRADAS
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.pet_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES public.zones(id) ON DELETE CASCADE,
  reporter_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('perdida', 'encontrada')),
  species TEXT NOT NULL CHECK (species IN ('perro', 'gato', 'otro')),
  description TEXT NOT NULL CHECK (char_length(description) BETWEEN 5 AND 500),
  sector TEXT CHECK (char_length(sector) <= 80),                          -- zona aproximada en texto
  approx_lat NUMERIC(9,3),                                                -- ~110 m, igual que los reportes
  approx_lng NUMERIC(9,3),
  photo_url TEXT CHECK (char_length(photo_url) <= 400),
  contact_phone TEXT CHECK (contact_phone ~ '^[0-9 +]{6,15}$'),
  status TEXT NOT NULL DEFAULT 'activo' CHECK (status IN ('activo', 'resuelto')),
  hidden BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT now() + interval '30 days'
);
CREATE INDEX IF NOT EXISTS idx_pet_reports_muro ON public.pet_reports (zone_id, created_at DESC) WHERE status = 'activo' AND NOT hidden;
ALTER TABLE public.pet_reports ENABLE ROW LEVEL SECURITY;

-- Fotos: cada vecino sube solo a su carpeta; lectura pública (son fotos de mascotas).
DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('pet-photos', 'pet-photos', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
  ON CONFLICT (id) DO NOTHING;
  DROP POLICY IF EXISTS pet_photos_subir_propia_carpeta ON storage.objects;
  CREATE POLICY pet_photos_subir_propia_carpeta ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'pet-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
EXCEPTION WHEN undefined_table OR undefined_function THEN
  RAISE NOTICE 'Sin Supabase Storage: las mascotas se publican sin foto.';
END $$;

-- =====================================================================
-- 7. MODERACIÓN (grupos y mascotas)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.content_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('group_post', 'pet_report')),
  target_id UUID NOT NULL,
  reporter_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (reason IN ('inapropiado', 'falso', 'datos_personales', 'acoso', 'spam', 'otro')),
  details TEXT CHECK (char_length(details) <= 300),
  status TEXT NOT NULL DEFAULT 'pendiente' CHECK (status IN ('pendiente', 'mantenido', 'retirado')),
  reviewed_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (target_type, target_id, reporter_user_id)
);
CREATE INDEX IF NOT EXISTS idx_content_reports_pendientes ON public.content_reports (created_at) WHERE status = 'pendiente';
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;

-- Con 3 vecinos distintos reportándolo, el contenido se oculta solo hasta que el comité lo revise.
CREATE OR REPLACE FUNCTION public.fn_ocultar_por_reportes()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF (SELECT count(*) FROM public.content_reports c
       WHERE c.target_type = NEW.target_type AND c.target_id = NEW.target_id AND c.status = 'pendiente') >= 3 THEN
    IF NEW.target_type = 'group_post' THEN
      UPDATE public.group_posts SET hidden = true WHERE id = NEW.target_id;
    ELSE
      UPDATE public.pet_reports SET hidden = true WHERE id = NEW.target_id;
    END IF;
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_ocultar_por_reportes ON public.content_reports;
CREATE TRIGGER trg_ocultar_por_reportes AFTER INSERT ON public.content_reports
  FOR EACH ROW EXECUTE FUNCTION public.fn_ocultar_por_reportes();
