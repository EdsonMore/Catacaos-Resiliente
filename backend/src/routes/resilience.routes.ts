import { Router, type Request } from 'express';
import { requireAuth } from '../middlewares/requireAuth';
import { AppError } from '../middlewares/errorHandler';
import {
  createRiverReadingSchema,
  createSupplyPointSchema,
  createWeatherAlertSchema,
  healthCentersQuerySchema,
  pushTokenSchema,
  sosSchema,
  updateSupplyPointSchema,
  validate,
} from '../utils/validators';
import {
  createAlert,
  createRiverReading,
  createSupplyPoint,
  getDashboard,
  listActiveAlerts,
  listRivers,
  listShelters,
  listSupplyPoints,
  setSupplyPointActive,
} from '../services/resilience.service';
import { savePushToken } from '../services/push.service';
import { getSenamhiFeed } from '../services/senamhi.service';
import { sendSos } from '../services/sos.service';
import { nearestHealthCenters } from '../services/healthCenters.service';
import { IPRESS_SOURCE } from '../data/ipressPiura';

// Catacaos-Resiliente: alertas tempranas (SENAMHI), albergues, panel municipal y tokens push.
const router = Router();

const uid = (req: Request): string => {
  if (!req.user) throw new AppError('Usuario no autenticado', 401);
  return req.user.id;
};

/**
 * @openapi
 * /alerts:
 *   get:
 *     summary: Alertas tempranas vigentes de mi zona y regionales (la más grave primero)
 *     tags: [Catacaos-Resiliente]
 *   post:
 *     summary: Publicar una alerta SENAMHI (comité/admin). Naranja y roja avisan y mandan push a la zona.
 *     tags: [Catacaos-Resiliente]
 */
router.get('/alerts', requireAuth, async (req, res, next) => {
  try {
    res.json({ success: true, data: await listActiveAlerts(uid(req)), code: 200 });
  } catch (e) {
    next(e);
  }
});

router.post('/alerts', requireAuth, validate(createWeatherAlertSchema), async (req, res, next) => {
  try {
    res.status(201).json({ success: true, data: await createAlert(uid(req), req.body), code: 201 });
  } catch (e) {
    next(e);
  }
});

/**
 * @openapi
 * /rivers:
 *   get:
 *     summary: Última lectura de cada río y quebrada (ANA / SENAMHI)
 *     tags: [Catacaos-Resiliente]
 *   post:
 *     summary: Registrar una lectura oficial (comité). Si sube a naranja o rojo, avisa y manda push a todos.
 *     tags: [Catacaos-Resiliente]
 */
router.get('/rivers', requireAuth, async (_req, res, next) => {
  try {
    res.json({ success: true, data: await listRivers(), code: 200 });
  } catch (e) {
    next(e);
  }
});

router.post('/rivers', requireAuth, validate(createRiverReadingSchema), async (req, res, next) => {
  try {
    res.status(201).json({ success: true, data: await createRiverReading(uid(req), req.body), code: 201 });
  } catch (e) {
    next(e);
  }
});

/**
 * @openapi
 * /sos:
 *   post:
 *     summary: SOS de un toque. Crea un caso 'sos' en la zona y manda push a vecinos a menos de 200 m, al comité y a los administradores.
 *     tags: [Catacaos-Resiliente]
 */
router.post('/sos', requireAuth, validate(sosSchema), async (req, res, next) => {
  try {
    res.status(201).json({ success: true, data: await sendSos(uid(req), req.body), code: 201 });
  } catch (e) {
    next(e);
  }
});

/**
 * @openapi
 * /senamhi/avisos:
 *   get:
 *     summary: Avisos meteorológicos vigentes leídos de senamhi.gob.pe (caché 10 min). live=false si SENAMHI no respondió.
 *     tags: [Catacaos-Resiliente]
 */
router.get('/senamhi/avisos', requireAuth, async (_req, res, next) => {
  try {
    res.json({ success: true, data: await getSenamhiFeed(), code: 200 });
  } catch (e) {
    next(e);
  }
});

/**
 * @openapi
 * /health-centers:
 *   get:
 *     summary: Hospitales, centros de salud y postas (RENIPRESS) a menos de radius_km (5 por defecto), del más cercano al más lejano
 *     tags: [Catacaos-Resiliente]
 *     parameters:
 *       - { in: query, name: lat, required: true, schema: { type: number } }
 *       - { in: query, name: lng, required: true, schema: { type: number } }
 *       - { in: query, name: radius_km, schema: { type: number, default: 5 } }
 */
router.get('/health-centers', requireAuth, validate(healthCentersQuerySchema, 'query'), (req, res) => {
  const { lat, lng, radius_km } = req.query as unknown as { lat: number; lng: number; radius_km: number };
  res.json({ success: true, data: nearestHealthCenters({ lat, lng }, radius_km), source: IPRESS_SOURCE, code: 200 });
});

/**
 * @openapi
 * /supply-points:
 *   get:
 *     summary: Puntos de acopio y cisternas activos de mi zona
 *     tags: [Catacaos-Resiliente]
 *   post:
 *     summary: Publicar un punto con su fuente oficial (comité)
 *     tags: [Catacaos-Resiliente]
 */
router.get('/supply-points', requireAuth, async (req, res, next) => {
  try {
    res.json({ success: true, data: await listSupplyPoints(uid(req)), code: 200 });
  } catch (e) {
    next(e);
  }
});

router.post('/supply-points', requireAuth, validate(createSupplyPointSchema), async (req, res, next) => {
  try {
    res.status(201).json({ success: true, data: await createSupplyPoint(uid(req), req.body), code: 201 });
  } catch (e) {
    next(e);
  }
});

router.patch('/supply-points/:id', requireAuth, validate(updateSupplyPointSchema), async (req, res, next) => {
  try {
    if (!/^[0-9a-f-]{36}$/i.test(String(req.params.id))) throw new AppError('Identificador no válido', 400);
    res.json({ success: true, data: await setSupplyPointActive(uid(req), String(req.params.id), req.body.active), code: 200 });
  } catch (e) {
    next(e);
  }
});

/**
 * @openapi
 * /shelters:
 *   get:
 *     summary: Albergues habilitados en mi zona
 *     tags: [Catacaos-Resiliente]
 */
router.get('/shelters', requireAuth, async (req, res, next) => {
  try {
    res.json({ success: true, data: await listShelters(uid(req)), code: 200 });
  } catch (e) {
    next(e);
  }
});

/**
 * @openapi
 * /dashboard:
 *   get:
 *     summary: Panel municipal (comité de mi zona; admin ve toda la región)
 *     tags: [Catacaos-Resiliente]
 */
router.get('/dashboard', requireAuth, async (req, res, next) => {
  try {
    res.json({ success: true, data: await getDashboard(uid(req)), code: 200 });
  } catch (e) {
    next(e);
  }
});

/**
 * @openapi
 * /push-tokens:
 *   post:
 *     summary: Registrar el token Expo del celular para recibir alertas push
 *     tags: [Catacaos-Resiliente]
 */
router.post('/push-tokens', requireAuth, validate(pushTokenSchema), async (req, res, next) => {
  try {
    await savePushToken(uid(req), req.body.token, req.body.platform);
    res.status(201).json({ success: true, data: { saved: true }, code: 201 });
  } catch (e) {
    next(e);
  }
});

export default router;
