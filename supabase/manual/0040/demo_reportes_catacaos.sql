-- OPCIONAL, solo para la demo: reportes anónimos de ejemplo en Catacaos para ver el mapa de calor
-- del panel municipal. Requiere 0040. Vencen solos a las 6 horas; córrelo antes de presentar.
-- Avisa a los vecinos de Catacaos como cualquier reporte real.

INSERT INTO public.vulnerability_reports
  (zone_id, approx_lat, approx_lng, description, needs, category, water_level, is_anonymous, reported_at)
SELECT z.id, v.lat, v.lng, v.description, v.needs, v.category, v.water_level, true, now() - v.hace
  FROM public.zones z,
  (VALUES
    (-5.272, -80.678, 'Calles de Monte Sullón inundadas, no pasan mototaxis', ARRAY['otro'], 'calle_inundada', 'cintura', interval '40 minutes'),
    (-5.273, -80.679, 'Desagüe colapsado, aguas servidas en la calle', ARRAY['otro'], 'desague_colapsado', NULL, interval '25 minutes'),
    (-5.271, -80.677, 'Familia con niños en el techo, el agua sigue subiendo', ARRAY['transporte'], 'persona_atrapada', 'pecho', interval '3 minutes'),
    (-5.266, -80.676, 'Agua por las rodillas frente a la plaza', ARRAY['otro'], 'calle_inundada', 'rodilla', interval '15 minutes'),
    (-5.246, -80.650, 'Sin agua potable desde ayer en Simbilá', ARRAY['agua'], 'sin_agua', NULL, interval '2 hours'),
    (-5.294, -80.687, 'Casa de adobe con la pared rajada por la humedad', ARRAY['otro'], 'vivienda_riesgo', NULL, interval '12 minutes'),
    (-5.306, -80.685, 'Pista inundada en Pedregal Grande', ARRAY['otro'], 'calle_inundada', 'bajo_rodilla', interval '1 hour'),
    (-5.235, -80.658, 'Adulta mayor sola, sin agua ni medicinas', ARRAY['agua', 'medicinas'], 'sin_agua', NULL, interval '30 minutes')
  ) AS v(lat, lng, description, needs, category, water_level, hace)
 WHERE z.name = 'Catacaos';
