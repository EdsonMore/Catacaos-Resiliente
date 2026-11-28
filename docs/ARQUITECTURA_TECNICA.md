# Catacaos-Resiliente · Arquitectura técnica

Documento para el equipo técnico que va a operar o extender la plataforma. La presentación general está en el [`README`](../README.md) y la referencia de endpoints en [`API_ENDPOINTS.md`](../API_ENDPOINTS.md).

## 1. Vista general

```mermaid
flowchart TD
  subgraph App["App vecinal y panel (Expo SDK 58 · Android, iOS y Web)"]
    UI["Pantallas Expo Router (src/app)"]
    RQ["TanStack Query + Zustand"]
    SQL[("Expo SQLite\noutbox + caché de alertas y albergues")]
    PUSH["expo-notifications"]
  end
  subgraph API["Backend (Node.js + Express + TypeScript)"]
    R["Rutas /api/v1 + Zod"]
    S["Servicios: emergencia, resiliencia, sync, push"]
  end
  subgraph Supa["Supabase"]
    AUTH["Auth (JWT)"]
    PG[("PostgreSQL + RLS\ntriggers + pg_cron")]
    RT["Realtime (notifications)"]
  end
  EXPO["Expo Push Service"]

  UI --> RQ --> R --> S --> PG
  UI <--> SQL
  SQL -->|POST /sync al volver la señal| R
  UI <--> AUTH
  RT -->|avisos en vivo| UI
  S -->|alertas naranja/roja| EXPO --> PUSH
```

- **Una sola base de código** para el celular del vecino y para el panel web de la municipalidad.
- **La base de datos es la fuente de verdad de las reglas críticas**: la zona según la ubicación, el escalamiento por prioridad, el límite de reportes, los avisos y el vencimiento a las 6 horas. Esas reglas viven en triggers y funciones, así que se cumplen aunque alguien llame a la API directamente.
- **El backend aplica autorización y zona.** Siempre resuelve la zona desde `public.users`, nunca desde el cliente.

## 2. App (`src/`)

| Ruta | Pantalla |
|---|---|
| `(tabs)/reportar` | Reporte por categoría (pestaña central) |
| `(tabs)/seguridad` | Mi Seguridad: accesos a albergues, ríos, grupos, mascotas, mapa y recursos, más la cuenta y el modo sin señal |
| `rios` | Estado de ríos y quebradas con su fuente |
| `grupos`, `grupos/[id]` | Grupos de apoyo privados (código de invitación) |
| `mascotas`, `mascotas/nueva` | Muro y formulario de mascotas perdidas y encontradas |
| `(tabs)/inicio` | Modo Catacaos: líneas de emergencia, pulso de la emergencia (reportes activos, sin atender, albergues abiertos), accesos rápidos y lo más urgente |
| `mapa` | Mapa de crisis del vecino: reportes (rojo) y albergues (verde o gris) |
| `reportar` | Reporte por categoría, nivel del agua, GPS con tope de 10 s y catálogo offline de calles |
| `emergencia` | Reportes ordenados por gravedad, «Voy a ayudar», refuerzos, resolución y servicios de auxilio |
| `albergues` | Albergues por cercanía, rumbo, cupos y «Cómo llegar» |
| `recursos` | Pedir u ofrecer agua, medicinas, transporte, alimentos y generadores |
| `panel` | Panel municipal: mapa de calor, indicadores, zonas críticas, recursos y publicación de alertas SENAMHI |
| `avisos`, `ubicacion`, `register`, `welcome` | Avisos, ubicación en el mapa, cuenta y guía |

Piezas transversales:
- `components/Screen.tsx` monta `AlertaTempranaBanner` en todas las pantallas. Aparece mientras haya una alerta naranja o roja vigente.
- `components/CrisisMap*` y `HeatMap*` dibujan Leaflet sobre OpenStreetMap: `WebView` en el celular e `iframe` en web.
- `utils/geo.ts` define `SERVICE_AREAS` (los contornos de los distritos atendidos) y la validación por punto en polígono. `utils/catacaosAddresses.ts` es el catálogo de más de 90 centros poblados y vías de Catacaos.
- `utils/push.ts` registra el token Expo al iniciar sesión y abre la pantalla indicada al tocar un push.

## 3. Funcionamiento sin señal

1. **Captura.** `useCreateReport` intenta enviar el reporte. Si no hay red, o el error es de red, lo guarda en la tabla `outbox` de SQLite (en web, en `localStorage`) con un `client_id` UUID y la hora real de captura (`reported_at`).
2. **Envío.** `offline/sync.ts` vacía la cola en lotes de 50 cuando:
   - vuelve la red;
   - se inicia sesión;
   - la app vuelve a primer plano;
   - pasa un minuto (reintento periódico).

   Los fallos transitorios (sin red, 401, 408, 425, 429, 5xx) no consumen intentos.
3. **Idempotencia.** El backend registra cada `client_id` en `sync_operations`. Si llega repetido, lo responde como `enviado` sin volver a insertarlo.
4. **Lectura.** Las alertas y los albergues guardan su última respuesta buena (`offline/cache.ts`) y se muestran sin señal. GPS, rumbo y distancia a los albergues funcionan sin datos móviles.

> La base local se sigue llamando `barrio.db`, y la clave web `barrio_outbox_v1`, a propósito: renombrarlas dejaría huérfanos los reportes pendientes de los celulares que ya tienen la app instalada.

### Infraestructura caída (luz, señal, 2G)

| Pieza | Qué hace |
|---|---|
| `hooks/useBatterySaver.ts` + `components/SaverOverlay.tsx` | `expo-battery`: con menos de 15% o el modo ahorro del sistema, muestra una pantalla negra (#000, texto blanco 21:1) con lo vital. `lib/queryClient.ts` pausa los `refetchInterval`, `utils/location.ts` usa la última posición conocida y se apagan las ondas del botón de emergencia y las animaciones de los avisos |
| `store/app-store.ts` → `selectNetQuality` + `components/SignalIndicator.tsx` | Semáforo: rojo sin red; amarillo con 2G/3G (`NetInfo.details.cellularGeneration`) o si una petición tardó más de 2,5 s o venció el timeout; verde cuando vuelve a responder en menos de 1,2 s |
| `api/client.ts` | Timeout de 5 s (15 s para `/sync`) y medición de la latencia de cada petición |
| `utils/sos.ts` | `expo-sms`: abre los mensajes con el SOS armado y la última posición conocida, sin encender el GPS. En web usa un enlace `sms:` |
| `app/mapa.tsx` | Modo Lite: con señal débil, sin red o con poca batería, lista de puntos con su distancia en vez de Leaflet y los mosaicos |
| `hooks/data/resiliencia.ts` → `usePrefetchCriticalData` | Apenas hay red descarga alertas, albergues, ríos y acopio y los guarda en SQLite, aunque el vecino no haya abierto esas pantallas |
| `utils/images.ts` | `expo-image-manipulator`: reduce el ancho (1280 → 640 px) y la calidad (0.5 → 0.3) por pasos hasta pesar 200 KB o menos |

## 4. Base de datos (`supabase/migrations/0001_initial_schema_catacaos.sql`)

| Tabla | Para qué |
|---|---|
| `zones` | Distritos atendidos con su contorno (`boundary`, JSON de `[lng, lat]`) y centros poblados de referencia (sin contorno) |
| `users` | Vecinos: zona, `emergency_role` (comité), `is_admin`, estado de la cuenta |
| `vulnerability_reports` | Reportes: categoría, nivel de agua, `reported_at`, ubicación redondeada, datos sensibles separados, vencimiento a las 6 h |
| `report_responders` | Vecinos que acuden a cada reporte |
| `weather_alerts` | Avisos SENAMHI por zona (o regionales) con vigencia |
| `shelters` | Albergues oficiales: capacidad y unidad (personas o carpas), ocupación (puede faltar), estado, servicios, fuente y fecha de verificación |
| `critical_resources` | Pedidos y ofertas de recursos |
| `emergency_states` | Historial de activación de la emergencia por zona |
| `support_services` | Líneas de auxilio (SAMU, Bomberos, Policía) y servicios locales |
| `notifications` | Avisos dentro de la app (con Realtime) |
| `push_tokens` | Tokens Expo de cada celular |
| `sync_operations` | Registro idempotente de la cola offline |
| `app_config` | URL del backend editable sin recompilar la app |
| `river_readings` (0002) | Lecturas de ríos y quebradas: caudal, umbrales, nivel, fuente y hora |
| `support_groups`, `group_members`, `group_posts` (0002) | Grupos privados por invitación, sin columnas de ubicación |
| `pet_reports` (0002) | Mascotas perdidas y encontradas (coordenadas a 3 decimales, vencen a los 30 días) |
| `supply_points` (0003) | Cisternas, entrega de víveres y centros de acopio, con fuente y horario |
| `content_reports` (0002) | Denuncias; `fn_ocultar_por_reportes` oculta el contenido con 3 denuncias |

Funciones y triggers clave:

| Función o trigger | Qué hace |
|---|---|
| `fn_zona_por_ubicacion(lat, lng)` | Devuelve la zona cuyo contorno contiene el punto |
| `handle_new_user` | Asigna la zona del vecino nuevo según su ubicación |
| `fn_validar_ubicacion` | Rechaza registros fuera de los distritos atendidos |
| `fn_minutos_escalamiento` y `fn_escalar_reportes_sin_atender` | Escalan cada minuto con `pg_cron`: persona atrapada a los 5 min, vivienda a los 10, calle inundada a los 15 o 45 según el agua, desagüe a los 30 y falta de agua a los 60 |
| `fn_limitar_reportes` | Máximo 3 reportes por vecino por hora |
| `fn_normalizar_reported_at` | Acota la hora de captura a las últimas 6 h |
| `fn_notificar_nuevo_reporte` | Avisa a la zona; es urgente para todos si hay una vida o una casa en riesgo |
| `fn_notificar_alerta_temprana` | Avisa a la zona cuando una alerta es naranja o roja |
| `fn_atender_reporte`, `fn_soltar_reporte`, `fn_pedir_refuerzo` | Coordinan a los voluntarios |
| `fn_archivar_reportes_vencidos` | Archiva los reportes vencidos cada 10 min con `pg_cron` |

Este archivo reemplaza a las 40 migraciones históricas, que quedan aisladas en `supabase/_legacy_migrations/` solo como registro:
- un proyecto **nuevo** ejecuta únicamente el `0001`;
- un proyecto que **ya corrió** las históricas no necesita hacer nada, porque tiene esta misma estructura.

El `0001` se generó aplicando las 40 migraciones a una base limpia, purgando las tablas sin uso y exportando el resultado con `pg_dump`. Luego se validó en una base vacía: asignación de zona, rechazo de puntos fuera, escalamiento por categoría, avisos de alerta y validación de datos.

Datos de ejemplo: `supabase/seeds/demo_reportes_catacaos.sql` carga reportes para la demo del mapa de calor.

## 5. Seguridad y privacidad

- **Coordenadas:** las de los reportes se redondean a unos 110 m. El nombre y la dirección exacta del afectado solo llegan a quien reportó, a los voluntarios del caso y al comité. En los reportes anónimos no se expone al autor.
- **RLS:** está activo en todas las tablas. El backend usa la service role, así que cada servicio filtra por la zona real del vecino.
- **Roles:** `emergency_role` permite activar emergencias, resolver reportes, publicar alertas y ver el panel de su zona. `is_admin` permite todo eso a nivel regional.
- **API:** helmet, CORS configurable, límites por IP (generales y de escritura), validación Zod en cada entrada, y errores de base sin nombres de tablas ni columnas.

## 6. Cómo sumar un distrito

1. Base de datos: una fila en `zones` con el nombre, el centro y el contorno de OpenStreetMap (`nominatim.openstreetmap.org/search?q=<distrito>&polygon_geojson=1`).
2. App y backend: el mismo contorno en `SERVICE_AREAS` de `src/utils/geo.ts` y de `backend/src/utils/serviceArea.ts`, para validar antes de llegar a la base.
3. Albergues: cargarlos en `shelters`.

Los vecinos que se registren o guarden su ubicación ahí quedan en esa zona. Reportes, alertas, albergues y voluntarios ya se filtran por zona, y el administrador ve todos los distritos en el panel.

## 7. Verificación

```bash
npx tsc --noEmit && npx expo lint                              # app
cd backend && npm run typecheck && npm run lint && npm test    # backend (node:test)
```
