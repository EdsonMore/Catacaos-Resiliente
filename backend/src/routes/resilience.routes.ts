import { Router, type Request } from 'express';
import { requireAuth } from '../middlewares/requireAuth';
import { AppError } from '../middlewares/errorHandler';
import { createRiverReadingSchema, createWeatherAlertSchema, pushTokenSchema, validate } from '../utils/validators';
import { createAlert, createRiverReading, getDashboard, listActiveAlerts, listRivers, listShelters } from '../services/resilience.service';
import { savePushToken } from '../services/push.service';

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
