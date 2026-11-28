# Catacaos-Resiliente · Backend

API de la plataforma de emergencias de Catacaos: reportes priorizados, voluntarios, alertas tempranas (SENAMHI), albergues, recursos críticos, panel municipal y sincronización offline.

**Stack:** Node.js 20+, Express 4, TypeScript estricto, Zod 4, Supabase (PostgreSQL con RLS), Winston y Swagger.

## Estructura

```
src/
├── app.ts                 # Express: helmet, CORS, rate limit, rutas en /api y /api/v1, Swagger en /api/docs
├── server.ts              # Arranque y apagado ordenado
├── config/                # Variables de entorno validadas, clientes de Supabase, Swagger
├── middlewares/           # requireAuth (JWT de Supabase con caché), errorHandler
├── routes/                # health, zones, profiles, emergency, resources, notifications, sync, resilience
├── controllers/           # emergency, notification, resource, sync
├── services/              # Lógica de dominio (cada servicio filtra por la zona real del vecino)
│   ├── emergency.service.ts    # reportes, voluntarios, refuerzos, resolución
│   ├── resilience.service.ts   # alertas SENAMHI, albergues, panel municipal
│   ├── push.service.ts         # push de Expo a los celulares de una zona
│   ├── sync.service.ts         # cola offline idempotente por client_id
│   └── zoneAccess.ts           # zona del vecino según public.users (con caché)
├── utils/                 # validators (Zod), serviceArea (contorno de Catacaos), logger
└── types/database.types.ts
scripts/
├── reset-db.ts            # carga supabase/migrations en una base vacía
└── seed-auth.ts           # cuentas de demo: vecino, comité y administrador
```

## Puesta en marcha

```bash
npm install
cp .env.example .env    # SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, SEED_PASSWORD_*
npm run reset-db        # solo en un proyecto vacío; necesita DATABASE_URL (Supabase > Connect > Session pooler)
npm run seed            # opcional: cuentas de demo
npm run dev             # http://localhost:3000/api/v1 · Swagger en /api/docs
```

El esquema de la base es `../supabase/migrations/0001_initial_schema_catacaos.sql`. La referencia de endpoints está en [`../API_ENDPOINTS.md`](../API_ENDPOINTS.md).

## Calidad

```bash
npm run typecheck
npm run lint
npm test        # node:test sobre src/**/*.test.ts
```

## Reglas que todo endpoint respeta

- **Zona:** la zona sale siempre de `public.users.zone_id`. Nunca se usa la que manda el cliente.
- **Privacidad:** las coordenadas de los reportes se redondean a 3 decimales (unos 110 m). El nombre y la dirección exacta del afectado solo los reciben quien reportó, los voluntarios del caso y el comité. En los reportes anónimos no se expone al autor.
- **Roles:** `emergency_role` permite activar emergencias, resolver casos, publicar alertas y ver el panel de su zona. `is_admin` además permite ver toda la región.
- **Offline:** `/sync` aplica las mismas validaciones que los endpoints normales y es idempotente por `client_id`.
