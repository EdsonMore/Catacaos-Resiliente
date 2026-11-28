# 🌧️ Catacaos-Resiliente

**La central de emergencias que Catacaos no tenía, en el celular de cada vecino.**

Catacaos-Resiliente es una plataforma móvil y web que conecta a los vecinos, a los voluntarios y a la Municipalidad de Catacaos durante las lluvias e inundaciones. Los vecinos reportan lo que pasa en su calle y el sistema prioriza lo que pone vidas en riesgo. La municipalidad ve en un solo mapa dónde está la emergencia, quién va en camino y a qué albergue derivar a cada familia, incluso cuando la señal móvil se cae.

---

## 1. El problema: Catacaos está bajo el agua y sin un centro de mando

Las lluvias de esta temporada golpean a Catacaos con más fuerza que a casi cualquier otro distrito de Piura:

- **Lluvias de más de 100 mm.** El Senamhi prevé que las precipitaciones más intensas se concentren en Catacaos, con acumulados que podrían superar los 100 mm.
- **Inundaciones en varios distritos a la vez.** Catacaos, Piura, Veintiséis de Octubre y otros distritos de la región ya reportan inundaciones. Los recursos de la región se reparten entre varios frentes al mismo tiempo.
- **Desagüe colapsado en Monte Sullón.** En este centro poblado las calles están inundadas, el desagüe colapsó y las vías quedaron intransitables. Hay aguas servidas en la calle y un riesgo sanitario inmediato.
- **Más de 36 000 conexiones de agua potable afectadas.** La paralización de pozos y estaciones de bombeo dejó sin agua a miles de familias de Piura y Catacaos, justo cuando más la necesitan.
- **No hay un sistema centralizado.** La Municipalidad de Catacaos no tiene una herramienta para monitorear la emergencia ni para comunicarse con los vecinos. La información llega por llamadas sueltas, grupos de WhatsApp y radio. Así se duplican esfuerzos y se pierden casos urgentes.

Cada minuto cuenta. Hoy, una familia atrapada en su techo en Narihualá compite por atención con una calle encharcada en el centro, porque nadie tiene el panorama completo.

---

## 2. La solución

Catacaos-Resiliente convierte a cada vecino en un sensor de la emergencia y le da a la municipalidad la vista de conjunto que hoy le falta.

### 🗺️ Mapa de crisis en tiempo real (Panel Municipal)
Un panel web para los funcionarios que reúne todos los reportes en un **mapa de calor** y muestra:
- cuántos casos están activos, cuáles siguen sin atender y cuáles escalaron;
- cuántos voluntarios van en camino;
- la ocupación de los albergues;
- los recursos críticos que se piden frente a los que se ofrecen;
- las zonas con más alertas, identificadas por el nombre del centro poblado más cercano.

El panel se actualiza cada 15 segundos.

### 🚨 Reportes ciudadanos priorizados
El vecino elige qué está pasando en un toque. Si nadie se suma a ayudar a tiempo, el sistema **vuelve a alertar a toda la zona** según la gravedad:

| Tipo de reporte | Se vuelve a alertar si nadie acude en |
|---|---|
| 🆘 Persona atrapada | **5 minutos** |
| 🏚️ Vivienda colapsada o en riesgo | 10 minutos |
| 🌊 Calle inundada, agua a la cintura o más | 15 minutos |
| 🌊 Calle inundada, agua más baja | 45 minutos |
| ⚠️ Colapso de desagüe | 30 minutos |
| 🚱 Falta de agua potable | 60 minutos |

Los casos más graves aparecen siempre primero. Los vecinos pueden decir *"Voy a ayudar"*, pedir refuerzos o cerrar el caso.

### 🏫 Directorio de albergues
La app lista los puntos seguros habilitados, **ordenados del más cercano al más lejano**. Para cada uno muestra los cupos libres y los servicios (agua, alimentos, primeros auxilios). Indica la distancia, el rumbo («a 650 m hacia el noreste») y el tiempo a pie, así que orienta aunque el mapa no cargue. El botón **«Cómo llegar»** abre la ruta peatonal.

### 📶 Funciona sin internet (Offline-First)
En una inundación las antenas fallan primero. Con la app, el vecino:
- puede reportar sin señal: el reporte se guarda en el celular y se envía solo cuando vuelve la conexión;
- conserva la hora real del incidente, así un reporte que esperó la señal no pierde prioridad;
- ve la última lista de albergues y alertas aunque no tenga conexión;
- puede buscar calles y centros poblados de Catacaos con el catálogo guardado en el celular.

### 📢 Alertas tempranas
Cuando se publica un aviso **naranja o rojo** del SENAMHI para Catacaos, aparece un banner en todas las pantallas de la app. Cada vecino de la zona recibe además una notificación dentro de la app y un push en su celular. Desde el banner se llega directo a los albergues.

---

## 3. Características principales

- **Modo Catacaos.** La app arranca en modo emergencia, con colores de alerta. Desde Inicio se reporta o se llama al 116, 106 o 105 con un toque, y los albergues y la ayuda a vecinos están en Mi Seguridad.
- **Panel Municipal.** Mapa de calor, indicadores de respuesta y publicación de alertas SENAMHI con aviso inmediato a la zona.
- **Reportes por categoría.** Persona atrapada, vivienda en riesgo, calle inundada (con nivel del agua), colapso de desagüe y falta de agua potable.
- **Escalamiento automático por prioridad.** Una persona atrapada no espera más de 5 minutos sin que toda la zona se entere.
- **Voluntariado coordinado.** «Voy a ayudar», «Necesito más ayuda» y «Ya no puedo ir». Cada vecino ve quién está acudiendo.
- **Directorio de albergues.** Muestra cercanía, rumbo, cupos, servicios y la ruta para llegar.
- **Alertas tempranas.** Banner en toda la app, aviso dentro de la app y push a la zona.
- **Funciona sin señal.** Guarda los reportes en el celular, los sincroniza sin duplicados y reintenta automáticamente.
- **Geografía real de Catacaos.** Usa el contorno oficial del distrito y más de 90 centros poblados, caseríos y calles con coordenadas: Monte Sullón, Narihualá, Simbilá, La Legua, Pedregal, Cumbibira y más.
- **Privacidad por diseño.** Las ubicaciones se redondean a unos 100 m y los reportes pueden ser anónimos. El nombre y la dirección exacta del afectado solo los ven los voluntarios que acuden y el comité.
- **Recursos críticos.** Registro de lo que falta y de lo que los vecinos ofrecen: agua, medicinas, transporte y alimentos.
- **Ríos y quebradas.** Último caudal oficial de los ríos Piura y Chira frente a sus umbrales, y el riesgo de activación de quebradas. Si un río pasa a naranja o rojo, llega un **push de crecida** a toda la región.
- **Datos con fuente.** Cada albergue, alerta y lectura de río muestra quién lo informó y cuándo. Sin fuente oficial no se publica.
- **Grupos de apoyo.** Grupos privados de calle o sector, solo por invitación con código. No guardan ubicaciones y quitan coordenadas y enlaces de mapas de los mensajes, para no exponer dónde viven los niños.
- **Mascotas perdidas y encontradas.** Muro con foto, descripción y zona aproximada (~110 m).
- **Moderación.** Cualquier vecino puede denunciar un mensaje o un aviso. Con 3 denuncias se oculta solo y el comité decide.
- **Modo Súper Ahorro.** Con la batería bajo 15% aparece una pantalla negra con texto blanco y solo lo vital: SOS por SMS, teléfonos de emergencia, albergues y agua. Se apagan las animaciones y las consultas periódicas, y no se enciende el GPS.
- **Semáforo de señal.** Verde, amarillo (2G/3G o red lenta: modo texto, sin fotos ni mapa pesado) o rojo (sin conexión: los reportes se guardan en el celular). Las peticiones fallan a los 5 s en lugar de dejar la app "pensando".
- **SOS por SMS.** Funciona solo con señal de llamadas: abre los mensajes con el texto «SOS Catacaos. Estoy en… Necesito…» y la posición.
- **Mapa Lite.** Con mala señal, una lista de puntos con su distancia en lugar del mapa con mosaicos.
- **Agua, víveres y acopio.** Puntos oficiales de cisternas y entrega de víveres, guardados en el celular para verse en modo avión.
- **Fotos livianas.** Las fotos se comprimen a unos 200 KB. En los reportes son privadas (enlace firmado) y nunca retrasan un pedido de ayuda.
- **Avisos SENAMHI en vivo.** El backend lee la tabla de [avisos meteorológicos](https://www.senamhi.gob.pe/?p=aviso-meteorologico) cada 10 min. Inicio muestra el aviso vigente más grave para Piura, con su nivel, sus fechas y enlaces al aviso y al [pronóstico](https://www.senamhi.gob.pe/?&p=pronostico-meteorologico). Si SENAMHI no responde, se usa la última copia buena y, si nunca respondió, un ejemplo rotulado como tal.
- **Hospitales y postas cercanos.** Capa del mapa con los 154 hospitales, centros de salud y postas activos de la provincia de Piura, tomados del RENIPRESS (SUSALUD/MINSA, Datos Abiertos del Perú). El botón *Ver centros de salud cercanos* usa el GPS (o la ubicación guardada) y lista los que están a menos de 5 km, con botones para llamar y ver la ruta.
- **Pensada para adultos mayores.** Letra base de 18 px, contraste de 7:1 (WCAG AAA), botones de 56 px y solo 3 pestañas: **Inicio**, **Mapa** y **Mi Seguridad**.

### Navegación

| Pestaña | Qué muestra |
|---|---|
| **Inicio** (`/inicio`) | Franja de emergencia y teléfonos 105/116/106 en una línea, aviso SENAMHI, pulso de reportes y albergues, ríos y quebradas, y los reportes recientes |
| **Mapa** (`/mapa`) | Vista central: reportes, albergues y salud con filtros, botón flotante **Reportar** y *Ver centros de salud cercanos*. Con mala señal pasa a Mapa Lite |
| **Mi Seguridad** (`/seguridad`) | Accesos a albergues, ríos, agua y víveres, grupos, mascotas, recursos y ayudar a un vecino, más la cuenta y el modo sin señal |

`/reportar` es una pantalla del Stack raíz (con botón Atrás), no una pestaña. Se abre desde el botón flotante del mapa, desde Mi Seguridad y desde Emergencia.

---

## 4. Stack tecnológico

| Capa | Tecnología |
|---|---|
| **App móvil y web** | React Native con **Expo SDK 58** y Expo Router. Una sola base de código para Android, iOS y navegador |
| **Funcionamiento sin señal** | **Expo SQLite**: cola local de envíos pendientes y copia de alertas y albergues. Sincronización sin duplicados con el endpoint `/sync` |
| **Backend** | **Node.js + Express + TypeScript**, validación con Zod y documentación OpenAPI en `/api/docs` |
| **Base de datos** | **Supabase** (PostgreSQL con Row Level Security, Auth y Realtime). `pg_cron` revisa cada minuto los casos sin atender para escalarlos |
| **Mapas** | Leaflet con OpenStreetMap; mapa de calor con `leaflet.heat` |
| **Notificaciones push** | Expo Notifications y el servicio Expo Push |

La documentación técnica detallada de la arquitectura está en [`docs/ARQUITECTURA_TECNICA.md`](docs/ARQUITECTURA_TECNICA.md). La referencia de la API está en [`API_ENDPOINTS.md`](API_ENDPOINTS.md).

---

## 5. Impacto esperado

- **Respuesta más rápida donde hay vidas en juego.** La priorización y el escalamiento a los 5 minutos evitan que un rescate urgente se pierda entre decenas de reportes menores.
- **Recursos donde más se necesitan.** Con el mapa de calor y la comparación entre lo que se pide y lo que se ofrece, la municipalidad envía motobombas, cisternas, víveres y personal a las zonas críticas, no a la que llamó más fuerte.
- **Albergues sin saturar.** El vecino ve los cupos libres y llega directo a un punto con espacio, en vez de recorrer la ciudad inundada buscando uno.
- **Información que no se cae con la señal.** Lo que se reporta sin conexión llega en cuanto vuelve la red, con la hora real del incidente.
- **Una sola fuente de verdad.** Municipalidad, comité vecinal y voluntarios ven los mismos datos, al mismo tiempo, en el mismo mapa.
- **Comunidad organizada.** Los propios vecinos son la primera línea de respuesta: saben quién necesita ayuda en su cuadra y pueden coordinarse para llegar antes que nadie.

---

## 6. Escalabilidad: visión Piura

La emergencia no termina en los límites de Catacaos, y la plataforma tampoco.

Cada distrito es una **zona** de la base de datos con su contorno geográfico. Al registrarse o guardar su ubicación, el vecino queda asignado solo a su distrito. Reportes, alertas, albergues y voluntarios ya se filtran por zona.

Para sumar **Piura, Veintiséis de Octubre** o cualquier otro distrito:

1. **Base de datos:** agregar **una fila** en la tabla `zones` con el nombre y el contorno del distrito (se obtiene gratis de OpenStreetMap).
2. **App y backend:** agregar el mismo contorno a la lista de distritos atendidos (`SERVICE_AREAS` en `src/utils/geo.ts` y en `backend/src/utils/serviceArea.ts`).
3. **Albergues:** cargar los albergues del nuevo distrito.

No hace falta tocar pantallas ni lógica de negocio. Un administrador regional ve todos los distritos en el mismo panel; el comité de cada municipio ve solo el suyo.

El objetivo es empezar con un **piloto en Catacaos** y crecer hacia una **red regional de resiliencia para todo Piura**.

---

## 7. Instalación y uso

**Requisitos:** Node.js 20 o superior, un proyecto en [Supabase](https://supabase.com) y Expo Go, un emulador o un navegador.

### 7.1 Base de datos
En un proyecto de Supabase **vacío**, ejecuta `supabase/migrations/0001_initial_schema_catacaos.sql` en el **SQL Editor**. También puedes usar `npm run reset-db` desde `backend/`, que necesita `DATABASE_URL` en `backend/.env`.

Ese archivo crea en un solo paso:
- la zona Catacaos con su contorno y sus centros poblados;
- los reportes por categoría y su escalamiento por prioridad;
- las alertas SENAMHI, los albergues y los recursos críticos;
- los avisos en tiempo real y la sincronización offline.

Después ejecuta `supabase/migrations/0002_datos_oficiales_y_comunidad.sql`, que suma ríos, grupos, mascotas y moderación y **borra los datos de ejemplo**, luego `0003_acopio_y_fotos.sql`, que agrega los puntos de acopio y las fotos de reportes, `0004_avatars.sql`, que crea el bucket de fotos de perfil, y por último `0005_sos_y_perfil_publico.sql`, que agrega la categoría `sos`, la búsqueda de vecinos a 200 m y la vista `perfiles_publicos` (solo nombre y foto), y `0006_fix_rls_users.sql`, que da a cada vecino permiso para leer su propia fila de `users` y cambiar solo su `avatar_url`.

> Mapa y Emergencia muestran solo los reportes de **otros** vecinos. Los propios (y los SOS) están en *Mi Seguridad → Mis reportes y SOS* (`GET /api/v1/emergency/reports/mine`), con su estado y el botón para cerrarlos.

> **Datos de la emergencia:** `supabase/seeds/datos_oficiales_2026-11-28.sql` trae el aviso SENAMHI, el río Chira, las quebradas y el refugio San Pablo I. **Confirma cada cifra con su fuente y completa los enlaces antes de ejecutarlo.** Lo recomendable es cargar estos datos desde el panel municipal, que exige la fuente.

> Opcional, para una demostración: ejecuta `supabase/seeds/demo_reportes_catacaos.sql`, que carga reportes de ejemplo en el mapa de calor. Vencen solos a las 6 horas. Con `npm run seed`, desde `backend/`, se crean las cuentas de demo (vecino, comité y administrador); sus contraseñas se toman de `backend/.env`.

### 7.2 Backend
```bash
cd backend
npm install
cp .env.example .env    # completa SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY
npm run dev             # API en http://localhost:3000/api/v1 · Swagger en /api/docs
```

### 7.3 App
```bash
npm install
cp .env.example .env    # completa EXPO_PUBLIC_API_URL, EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_ANON_KEY
npx expo start          # w = web · a = Android · i = iOS
```

### 7.4 Accesos
- **Panel Municipal:** en la tabla `users`, marca `emergency_role = true` en las cuentas del comité. Con `is_admin = true` se ve toda la región. El panel se abre desde *Emergencia → Panel municipal*.
- **Notificaciones push:** necesitan un development build (`npx eas-cli@latest build --profile development`). En Expo Go para Android solo funcionan los avisos dentro de la app.

### 7.5 Verificación
```bash
npx tsc --noEmit && npx expo lint                     # app
cd backend && npm run typecheck && npm run lint && npm test   # backend
```

`npm test` en la raíz corre la suite del backend.

### 7.6 Endpoints de conciencia situacional

| Método | Ruta | Qué hace |
|---|---|---|
| `POST` | `/api/v1/sos` | SOS de un toque. Body opcional `{ lat, lng, note }`: sin GPS usa la ubicación guardada. Crea un caso `sos` (escala a los 3 min y no cuenta para el límite de 3 reportes por hora) y manda push a los vecinos a menos de 200 m, al comité de la zona y a los administradores. Si se repite en 10 min, reenvía el aviso sin crear otro caso. Sin internet, la app ofrece SOS por SMS |
| `GET` | `/api/v1/senamhi/avisos` | Avisos vigentes de senamhi.gob.pe: `{ live, fetched_at, source_url, forecast_url, avisos: [{ number, title, level, valid_from, valid_until, url, affects_piura }] }`. Tiene 10 min de caché. `live: false` indica que son datos de ejemplo |
| `GET` | `/api/v1/health-centers?lat=&lng=&radius_km=5` | Hospitales, centros de salud y postas a menos de `radius_km` (entre 0,5 y 30, 5 por defecto), del más cercano al más lejano, con `distance_m`, teléfono, horario y categoría |

Ambos requieren sesión (`Authorization: Bearer …`). En la app, los avisos y los ríos se refrescan cada 10 min (`refetchInterval`) y se guardan para verse sin señal.

**Actualizar el padrón de salud:** descarga el CSV más reciente del [RENIPRESS](https://www.datosabiertos.gob.pe/dataset/registro-nacional-de-entidades-prestadoras-de-servicios-de-salud-renipress) y ejecuta `cd backend && npx tsx scripts/import-ipress.ts RENIPRESS_<fecha>.csv`, que regenera `src/data/ipressPiura.ts`. El GeoServer de geominsa y Overpass bloquean las consultas automáticas, así que se trabaja con una copia del padrón en lugar de consultarlo en vivo.

> ℹ️ **Origen de los datos:** SENAMHI no ofrece una API JSON. El backend lee su tabla HTML de avisos y, si el formato cambia, recurre a la caché y deja el error en los logs. ANA no publica caudales en una API: el comité copia cada boletín desde el panel municipal, con su enlace, y la app muestra la fuente y la hora de cada dato.

---

## 8. Contribución: implementemos el piloto en Catacaos

Esta plataforma ya existe y funciona. Para salvar vidas esta temporada solo falta que la Municipalidad de Catacaos la adopte.

**Invitamos a la Municipalidad a implementar un piloto** con:

1. **Un comité de emergencia** (Defensa Civil, serenazgo y dirigentes de los centros poblados) con acceso al Panel Municipal.
2. **La lista oficial de albergues** y puntos seguros para cargarla en la plataforma.
3. **Un canal oficial** para replicar en la app los avisos del SENAMHI.
4. **Difusión entre los vecinos**, empezando por las zonas más golpeadas: Monte Sullón, Narihualá, Simbilá, Pedregal y La Legua.

También son bienvenidos **desarrolladores, universidades, ONG y voluntarios** que quieran mejorar la plataforma: abran un *issue* o envíen un *pull request*.

**Catacaos ya demostró su fuerza como comunidad. Démosle las herramientas para protegerse.**

---

<sub>Datos de contexto: avisos del Senamhi y reportes públicos sobre la emergencia por lluvias en Piura. Cartografía: © colaboradores de OpenStreetMap (ODbL). Licencia del código: ver [`LICENSE`](LICENSE).</sub>
