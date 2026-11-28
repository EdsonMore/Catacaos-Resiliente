-- Datos de la emergencia al 28/11/2026 entregados por el equipo. Requiere 0002.
--
-- ⚠️ NO lo ejecutes sin confirmar cada cifra con su fuente oficial y completar los source_url.
-- No pudieron verificarse con fuentes públicas al prepararlo: los 143 mm del 26/11, el caudal
-- de 2 465 m³/s del Chira contra un umbral rojo de 1 798 m³/s, y las 197 carpas de San Pablo I.
-- Dónde confirmarlos:
--   · Avisos y lluvia observada: https://www.senamhi.gob.pe (avisos meteorológicos y estaciones)
--   · Caudales y umbrales: SENAMHI / ANA (boletines hidrológicos de la cuenca Chira-Piura)
--   · Albergues: Municipalidad Distrital de Catacaos / COER Piura / INDECI
-- Si una cifra no se confirma, borra su bloque: la app no muestra lo que no tiene fuente.
-- Lo mejor es cargar estos datos desde el panel municipal, que exige la fuente.

-- Aviso SENAMHI (lluvias de extrema intensidad).
INSERT INTO public.weather_alerts
  (zone_id, level, title, description, source, source_url, valid_from, valid_until,
   forecast_mm, observed_mm, observed_station, observed_at)
SELECT z.id, 'rojo',
       'Lluvias de extrema intensidad en Catacaos y Piura',
       'Acumulados de hasta 143 mm el 26/11. Se pronostican más de 100 mm. Evita zonas bajas y cauces de quebradas.',
       'SENAMHI', NULL, now(), timestamptz '2026-11-30 23:59:59-05',
       100, 143, 'Catacaos', timestamptz '2026-11-26 23:59:00-05'
  FROM public.zones z WHERE z.name = 'Catacaos';

-- Río Chira por encima del umbral rojo (el nivel se calcula solo con el caudal).
INSERT INTO public.river_readings (name, kind, station, flow_m3s, threshold_red_m3s, measured_at, source, source_url, notes)
VALUES ('Río Chira', 'rio', NULL, 2465, 1798, timestamptz '2026-11-28 00:00:00-05', 'ANA / SENAMHI', NULL,
        'Ajusta measured_at y la estación según el boletín.');

-- Activación de quebradas (sin caudal: el boletín declara el nivel).
INSERT INTO public.river_readings (name, kind, level, measured_at, source, source_url, notes)
VALUES ('Quebradas de Piura', 'quebrada', 'rojo', timestamptz '2026-11-28 00:00:00-05', 'SENAMHI', NULL,
        'Alerta roja por activación de quebradas. Aléjate de los cauces secos: pueden activarse de golpe.');

-- Refugio San Pablo I (Catacaos): operativo con 197 carpas. Ubicación aproximada: centro poblado
-- San Pablo (OpenStreetMap). Ocupación sin dato (NULL), así la app no inventa cupos libres.
INSERT INTO public.shelters (zone_id, name, address, lat, lng, capacity, capacity_unit, occupancy, status, services, source, source_url, verified_at)
SELECT z.id, 'Refugio San Pablo I', 'C.P. San Pablo, Catacaos (ubicación aproximada)', -5.291280, -80.617670,
       197, 'carpas', NULL, 'abierto', ARRAY[]::text[], 'Municipalidad Distrital de Catacaos / INDECI', NULL,
       timestamptz '2026-11-28 00:00:00-05'
  FROM public.zones z WHERE z.name = 'Catacaos'
ON CONFLICT (zone_id, name) DO UPDATE
  SET capacity = EXCLUDED.capacity, capacity_unit = EXCLUDED.capacity_unit, status = EXCLUDED.status,
      source = EXCLUDED.source, verified_at = EXCLUDED.verified_at;
