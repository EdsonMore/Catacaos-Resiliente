import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth } from '../middlewares/requireAuth';
import { AppError } from '../middlewares/errorHandler';
import {
  contentReportSchema,
  createGroupPostSchema,
  createGroupSchema,
  createPetReportSchema,
  joinGroupSchema,
  reviewContentSchema,
  validate,
} from '../utils/validators';
import * as community from '../services/community.service';

// Grupos de apoyo (privados, por invitación), mascotas perdidas/encontradas y moderación.
const router = Router();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Handler = (userId: string, req: Request) => Promise<unknown>;
const handle =
  (fn: Handler, status = 200) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new AppError('Usuario no autenticado', 401);
      for (const v of Object.values(req.params)) if (!UUID.test(String(v))) throw new AppError('Identificador no válido', 400);
      res.status(status).json({ success: true, data: await fn(req.user.id, req), code: status });
    } catch (e) {
      next(e);
    }
  };

/**
 * @openapi
 * /groups:
 *   get: { summary: Mis grupos de apoyo, tags: [Comunidad] }
 *   post: { summary: Crear un grupo privado (devuelve el código de invitación), tags: [Comunidad] }
 */
router.get('/groups', requireAuth, handle((uid) => community.listMyGroups(uid)));
router.post('/groups', requireAuth, validate(createGroupSchema), handle((uid, req) => community.createGroup(uid, req.body), 201));
router.post('/groups/join', requireAuth, validate(joinGroupSchema), handle((uid, req) => community.joinGroup(uid, req.body.code)));
router.get('/groups/:id', requireAuth, handle((uid, req) => community.getGroupBoard(uid, String(req.params.id))));
router.post(
  '/groups/:id/posts',
  requireAuth,
  validate(createGroupPostSchema),
  handle((uid, req) => community.createGroupPost(uid, String(req.params.id), req.body.body), 201)
);
router.delete('/groups/:id/members/me', requireAuth, handle((uid, req) => community.leaveGroup(uid, String(req.params.id))));

/**
 * @openapi
 * /pets:
 *   get: { summary: Muro de mascotas perdidas y encontradas de mi zona, tags: [Comunidad] }
 *   post: { summary: Publicar una mascota (ubicación redondeada a ~110 m), tags: [Comunidad] }
 */
router.get(
  '/pets',
  requireAuth,
  handle((uid, req) => {
    const kind = req.query.kind === 'perdida' || req.query.kind === 'encontrada' ? req.query.kind : undefined;
    return community.listPets(uid, kind);
  })
);
router.post('/pets', requireAuth, validate(createPetReportSchema), handle((uid, req) => community.createPet(uid, req.body), 201));
router.patch('/pets/:id/resolve', requireAuth, handle((uid, req) => community.resolvePet(uid, String(req.params.id))));

/**
 * @openapi
 * /content-reports:
 *   post: { summary: Denunciar un mensaje de grupo o un aviso de mascota, tags: [Moderación] }
 * /moderation:
 *   get: { summary: Contenido denunciado pendiente de revisión (comité), tags: [Moderación] }
 */
router.post('/content-reports', requireAuth, validate(contentReportSchema), handle((uid, req) => community.reportContent(uid, req.body), 201));
router.get('/moderation', requireAuth, handle((uid) => community.listModerationQueue(uid)));
router.patch(
  '/moderation/:type/:id',
  requireAuth,
  validate(reviewContentSchema),
  async (req, res, next) => {
    try {
      if (!req.user) throw new AppError('Usuario no autenticado', 401);
      const type = req.params.type;
      if (type !== 'group_post' && type !== 'pet_report') throw new AppError('Tipo de contenido no válido', 400);
      if (!UUID.test(String(req.params.id))) throw new AppError('Identificador no válido', 400);
      res.json({ success: true, data: await community.reviewContent(req.user.id, type, String(req.params.id), req.body.decision), code: 200 });
    } catch (e) {
      next(e);
    }
  }
);

export default router;
