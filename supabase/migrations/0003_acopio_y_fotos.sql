-- 0003: Puntos de acopio y cisternas, y foto opcional en los reportes de emergencia. Requiere 0002.
-- Segura de repetir.

-- =====================================================================
-- 1. PUNTOS DE ACOPIO Y CISTERNAS
-- =====================================================================
-- Dónde la municipalidad entrega agua y víveres. Igual que los albergues: sin fuente no se publica.
-- La app los guarda en el celular para verlos en modo avión.
CREATE TABLE IF NOT EXISTS public.supply_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES public.zones(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('cisterna', 'acopio', 'viveres')),  -- cisterna = agua; acopio = recibe donaciones; víveres = entrega
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 3 AND 120),
  address TEXT NOT NULL CHECK (char_length(address) BETWEEN 3 AND 200),
  lat NUMERIC(9,6) CHECK (lat IS NULL OR lat BETWEEN -90 AND 90),
  lng NUMERIC(9,6) CHECK (lng IS NULL OR lng BETWEEN -180 AND 180),
  schedule TEXT CHECK (char_length(schedule) <= 120),                    -- 'Lun a sáb, 7:00 a 12:00'
  notes TEXT CHECK (char_length(notes) <= 300),                          -- 'Traer bidón'
  active BOOLEAN NOT NULL DEFAULT true,
  source TEXT NOT NULL CHECK (char_length(source) BETWEEN 3 AND 120),
  source_url TEXT CHECK (char_length(source_url) <= 300),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (zone_id, name)
);
CREATE INDEX IF NOT EXISTS idx_supply_points_zona ON public.supply_points (zone_id) WHERE active;

ALTER TABLE public.supply_points ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS supply_points_leer ON public.supply_points;
CREATE POLICY supply_points_leer ON public.supply_points FOR SELECT TO authenticated
  USING (zone_id = (SELECT u.zone_id FROM public.users u WHERE u.id = auth.uid()));
GRANT SELECT ON public.supply_points TO authenticated;

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.supply_points;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.supply_points
  FOR EACH ROW EXECUTE FUNCTION public.fn_set_updated_at();

-- =====================================================================
-- 2. FOTO EN LOS REPORTES
-- =====================================================================
-- La app la comprime a ~200 KB antes de subirla. Es un dato sensible (puede mostrar una casa), así
-- que el bucket es PRIVADO: se guarda la ruta y el backend entrega un enlace firmado de 1 hora solo a
-- quien reportó, a los voluntarios y al comité, igual que la dirección exacta.
ALTER TABLE public.vulnerability_reports
  ADD COLUMN IF NOT EXISTS photo_path TEXT CHECK (photo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$');

DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  VALUES ('report-photos', 'report-photos', false, 1048576, ARRAY['image/jpeg'])
  ON CONFLICT (id) DO NOTHING;
  DROP POLICY IF EXISTS report_photos_subir_propia_carpeta ON storage.objects;
  CREATE POLICY report_photos_subir_propia_carpeta ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'report-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
EXCEPTION WHEN undefined_table OR undefined_function THEN
  RAISE NOTICE 'Sin Supabase Storage: los reportes se envían sin foto.';
END $$;
