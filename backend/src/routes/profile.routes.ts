import { Router } from 'express';
import { requireAuth } from '../middlewares/requireAuth';
import { AppError } from '../middlewares/errorHandler';
import { profileService } from '../services/profile.service';
import { validate, saveMyLocationSchema, type SaveMyLocationDTO } from '../utils/validators';

const router = Router();

/**
 * @openapi
 * /profiles/me/location:
 *   patch:
 *     summary: Guardar la ubicación del vecino (decide su zona y lo guía al albergue más cercano)
 *     tags: [Perfil]
 */
router.patch('/me/location', requireAuth, validate(saveMyLocationSchema), async (req, res, next) => {
  try {
    if (!req.user) throw new AppError('Usuario no autenticado', 401);
    const saved = await profileService.saveUserLocation(req.user.id, req.body as SaveMyLocationDTO);
    res.json({ success: true, data: saved, code: 200 });
  } catch (error) {
    next(error);
  }
});

export default router;
