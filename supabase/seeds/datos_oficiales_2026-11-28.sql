
-- =====================================================================
-- SCRIPT DE DEMO: DATOS DE EMERGENCIA CATACAOS - 28/11/2026
-- Copiar, pegar en Supabase SQL Editor y ejecutar.
-- =====================================================================

-- 1. Limpiar datos de demo anteriores para que no se dupliquen si lo corres varias veces
DELETE FROM public.weather_alerts WHERE source = 'SENAMHI (Demo)';
DELETE FROM public.river_readings WHERE source IN ('ANA / SENAMHI (Demo)', 'SENAMHI (Demo)');
DELETE FROM public.shelters WHERE name = 'Refugio San Pablo I';

-- 2. Aviso SENAMHI (Lluvias de extrema intensidad)
INSERT INTO public.weather_alerts
  (zone_id, level, title, description, source, source_url, valid_from, valid_until,
   forecast_mm, observed_mm, observed_station, observed_at)
SELECT z.id, 'rojo',
       'Lluvias de extrema intensidad en Catacaos y Piura',
       'Acumulados de hasta 143 mm el 26/11. Se pronostican más de 100 mm. Evita zonas bajas y cauces de quebradas.',
       'SENAMHI (Demo)', 'https://www.senamhi.gob.pe', now(), now() + interval '2 days',
       100, 143, 'Catacaos', now() - interval '1 day'
  FROM public.zones z WHERE z.name = 'Catacaos';

-- 3. Río Chira por encima del umbral rojo
INSERT INTO public.river_readings (name, kind, station, flow_m3s, threshold_red_m3s, measured_at, source, source_url, notes)
VALUES ('Río Chira', 'rio', 'Estación Demo', 2465, 1798, now(), 'ANA / SENAMHI (Demo)', 'https://www.ana.gob.pe',
        'Dato de demo. Ajusta la estación según el boletín real.');

-- 4. Activación de quebradas
INSERT INTO public.river_readings (name, kind, level, measured_at, source, source_url, notes)
VALUES ('Quebradas de Piura', 'quebrada', 'rojo', now(), 'SENAMHI (Demo)', 'https://www.senamhi.gob.pe',
        'Alerta roja por activación de quebradas. Aléjate de los cauces secos.');

-- 5. Refugio San Pablo I
INSERT INTO public.shelters (zone_id, name, address, lat, lng, capacity, capacity_unit, occupancy, status, services, source, source_url, verified_at)
SELECT z.id, 'Refugio San Pablo I', 'C.P. San Pablo, Catacaos', -5.291280, -80.617670,
       197, 'carpas', NULL, 'abierto', ARRAY['Agua', 'Cobijo']::text[], 'Municipalidad de Catacaos / INDECI (Demo)', 'https://www.gob.pe/indeci', now()
  FROM public.zones z WHERE z.name = 'Catacaos'
ON CONFLICT (zone_id, name) DO UPDATE
  SET capacity = EXCLUDED.capacity, capacity_unit = EXCLUDED.capacity_unit, status = EXCLUDED.status,
      source = EXCLUDED.source, verified_at = EXCLUDED.verified_at;