# API de Catacaos-Resiliente

Referencia de los endpoints del backend (`backend/`). La documentación interactiva (Swagger) está en `/api/docs`.

## Convenciones

- **Base URL:** `http://localhost:3000/api/v1` (también responde en `/api`). Desde un celular físico usa la IP LAN de tu PC; en producción la app lee la URL de la tabla `app_config`.
- **Autenticación:** todos los endpoints, salvo `/health` y `/zones`, piden `Authorization: Bearer <access_token de Supabase>`.
- **Zona:** el backend siempre usa la zona real del vecino (`public.users.zone_id`). Cualquier `zone_id` que mande el cliente se ignora.
- **Respuesta:**

```json
{ "success": true, "data": { }, "code": 200 }
{ "success": false, "error": "Motivo legible", "code": 403 }
```

| Código | Qué hacer en la app |
|---|---|
| `400` | Mostrar el detalle de validación de `error` |
| `401` | Volver a iniciar sesión |
| `403` | La acción necesita rol de comité (`emergency_role`) o de administrador (`is_admin`) |
| `429` | Límite alcanzado (p. ej. más de 3 reportes por hora): esperar y reintentar |

---

## Públicos

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/health` | Estado del servidor y de la base |
| `GET` | `/zones` | Zonas (distritos y centros poblados de referencia) para el registro |

## Perfil

| Método | Ruta | Qué hace |
|---|---|---|
| `PATCH` | `/profiles/me/location` | Guarda la ubicación del vecino `{ lat, lng, address }`. Rechaza puntos fuera de los distritos atendidos; si el punto cae en otro distrito atendido, cambia su zona |

## Emergencia y reportes

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| `GET` | `/emergency?zone_id=` | vecino | Estado de emergencia de la zona |
| `GET` | `/emergency/services?zone_id=` | vecino | Servicios de auxilio (SAMU, Bomberos, Policía y los de la zona) |
| `POST` | `/emergency/activate` · `/emergency/deactivate` | comité | Activa o cierra la emergencia de la zona `{ reason }` |
| `GET` | `/emergency/reports?limit=&offset=` | vecino | Reportes activos de la zona, con voluntarios. El nombre y la dirección exacta solo los reciben quien reportó, los voluntarios y el comité |
| `POST` | `/emergency/reports` | vecino | Crea un reporte (ver cuerpo abajo). La ubicación se redondea a unos 110 m |
| `POST` | `/emergency/reports/:id/attend` | vecino | «Voy a ayudar» |
| `DELETE` | `/emergency/reports/:id/attend` | voluntario | «Ya no puedo ir» |
| `POST` | `/emergency/reports/:id/request-help` | voluntario | «Necesito más ayuda»: avisa a la zona (como máximo una vez cada 5 min) |
| `PATCH` | `/emergency/reports/:id/resolve` | comité o quien reportó | Marca el reporte como resuelto |

Cuerpo de `POST /emergency/reports`:

```json
{
  "description": "Familia en el techo, el agua sigue subiendo",
  "category": "persona_atrapada",
  "water_level": null,
  "needs": ["transporte"],
  "lat": -5.2722, "lng": -80.6784,
  "affected_name": "Familia Ruiz",
  "location_detail": "Jr. Ica, Monte Sullón",
  "is_anonymous": true,
  "reported_at": "2026-11-28T10:00:00-05:00"
}
```

- `category`: `persona_atrapada` · `vivienda_riesgo` · `calle_inundada` · `desague_colapsado` · `sin_agua` · `otro`.
- `water_level`: `bajo_rodilla` · `rodilla` · `cintura` · `pecho`. Solo se guarda con `calle_inundada`.
- `reported_at`: hora de captura en el celular. La base la acota a las últimas 6 horas.

**Escalamiento:** si nadie se suma, `pg_cron` vuelve a avisar a toda la zona según la categoría.

| Categoría | Minutos sin voluntarios |
|---|---|
| Persona atrapada | 5 |
| Vivienda en riesgo | 10 |
| Calle inundada, agua a la cintura o más | 15 |
| Calle inundada, agua más baja | 45 |
| Colapso de desagüe | 30 |
| Falta de agua potable | 60 |

## Recursos críticos

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/resources` | Pedidos y ofertas de la zona |
| `POST` | `/resources` | Registra `{ kind: pedido\|oferta, resource: agua\|medicinas\|generador\|transporte\|alimentos\|otro, quantity?, notes? }` |

## Alertas, albergues y panel municipal

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| `GET` | `/alerts` | vecino | Alertas vigentes de su zona y las regionales, la más grave primero |
| `POST` | `/alerts` | comité / admin | Publica un aviso SENAMHI `{ level: amarillo\|naranja\|rojo, title, description?, source?, valid_until, regional? }`. Naranja y roja avisan en la app y mandan push a la zona. Las regionales solo las publica un administrador |
| `GET` | `/shelters` | vecino | Albergues de la zona (capacidad, ocupación, estado y servicios) |
| `GET` | `/dashboard` | comité (su zona) / admin (región) | Panel municipal: reportes activos con coordenadas aproximadas, totales, zonas críticas, recursos, albergues y alertas |
| `POST` | `/push-tokens` | vecino | Guarda el token Expo del celular `{ token, platform: ios\|android }` |
| `GET` | `/rivers` | vecino | Última lectura de cada río y quebrada, el más grave primero |
| `POST` | `/rivers` | comité / admin | Registra una lectura oficial `{ name, kind: rio\|quebrada, station?, flow_m3s?, threshold_orange_m3s?, threshold_red_m3s?, level?, notes?, measured_at, source, source_url? }`. Con caudal y umbrales el nivel se calcula solo. Si sube a naranja o rojo, avisa en la app y manda push a toda la región |

`POST /alerts` acepta además `forecast_mm`, `observed_mm`, `observed_station`, `observed_at` y `source_url`. Los albergues traen `source`, `source_url`, `verified_at` y `capacity_unit` (`personas` · `carpas` · `familias`); `occupancy` puede ser `null` si la fuente no la informó.

## Puntos de acopio y cisternas

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| `GET` | `/supply-points` | vecino | Puntos activos de la zona (la app los guarda para verlos en modo avión) |
| `POST` | `/supply-points` | comité | Publica `{ kind: cisterna\|viveres\|acopio, name, address, lat?, lng?, schedule?, notes?, source, source_url? }`. Con el mismo nombre se actualiza |
| `PATCH` | `/supply-points/:id` | comité | `{ active }`: cierra o reabre un punto |

`POST /emergency/reports` acepta `photo_path`: la ruta `<id del vecino>/<uuid>.jpg` en el bucket **privado** `report-photos`. Al listar, solo quien reportó, los voluntarios y el comité reciben `photo_url`, un enlace firmado que dura 1 hora. El resto recibe `has_photo`.

Las peticiones de la app tienen un timeout de **5 s** (15 s para `/sync`). Si una respuesta tarda más de 2,5 s, la app pasa a señal débil.

## Grupos de apoyo (privados, por invitación)

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/groups` | Mis grupos, con su código de invitación |
| `POST` | `/groups` | Crea un grupo `{ name, sector? }`; quien lo crea queda como coordinador. Máximo 5 por vecino |
| `POST` | `/groups/join` | Entra con `{ code }` (8 letras). Solo grupos de la propia zona; máximo 50 integrantes |
| `GET` | `/groups/:id` | Mensajes e integrantes (solo el primer nombre). A quien no es integrante se le responde 404 |
| `POST` | `/groups/:id/posts` | Publica `{ body }` (máx. 500, 5 por minuto). Se quitan coordenadas y enlaces de mapas; la respuesta trae `location_removed` |
| `DELETE` | `/groups/:id/members/me` | Salir. Si sale el último integrante, el grupo se borra |

## Mascotas perdidas y encontradas

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/pets?kind=perdida\|encontrada` | Muro de la zona (activos, no ocultos, de los últimos 30 días) |
| `POST` | `/pets` | Publica `{ kind, species: perro\|gato\|otro, description, sector?, lat?, lng?, photo_url?, contact_phone? }`. La ubicación se redondea a ~110 m. La foto debe estar en el bucket `pet-photos`. Máximo 5 por día |
| `PATCH` | `/pets/:id/resolve` | «Ya apareció»: solo quien lo publicó |

## Moderación

| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| `POST` | `/content-reports` | vecino | Denuncia `{ target_type: group_post\|pet_report, target_id, reason, details? }`. Con 3 denuncias de vecinos distintos el contenido se oculta solo |
| `GET` | `/moderation` | comité | Contenido denunciado pendiente, con su texto y sus motivos |
| `PATCH` | `/moderation/:type/:id` | comité | `{ decision: mantener\|retirar }` |

## Avisos

| Método | Ruta | Qué hace |
|---|---|---|
| `GET` | `/notifications?limit=&offset=` | Avisos del vecino, los más recientes primero |
| `GET` | `/notifications/unread-count` | Cuántos avisos tiene sin leer |
| `PATCH` | `/notifications/:id/read` | Marca un aviso como leído |
| `DELETE` | `/notifications/:id` · `/notifications/read` | Borra un aviso o todos los leídos |

## Sincronización offline

`POST /sync` recibe hasta 200 operaciones guardadas sin señal; la app las manda en bloques de 50:

```json
[{ "client_id": "<uuid v4 generado en el celular>", "operation": "create_vulnerability_report", "payload": { } }]
```

- Cada operación pasa por las mismas reglas que `POST /emergency/reports`.
- Es **idempotente**: un `client_id` ya enviado se ignora y se responde como `enviado`. Reintentar nunca duplica un reporte.
- La respuesta trae el resultado de cada operación (`enviado` o `error`).
