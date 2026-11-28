import { Router } from 'express';
import healthRoutes from './health.routes';
import profileRoutes from './profile.routes';
import emergencyRoutes from './emergency.routes';
import resourceRoutes from './resource.routes';
import syncRoutes from './sync.routes';
import zoneRoutes from './zone.routes';
import notificationRoutes from './notification.routes';
import resilienceRoutes from './resilience.routes';
import communityRoutes from './community.routes';

const apiRouter = Router();

// Rutas de Catacaos-Resiliente: emergencias, reportes, recursos, avisos, zonas y sincronización offline
apiRouter.use('/health', healthRoutes);
apiRouter.use('/profiles', profileRoutes);
apiRouter.use('/emergency', emergencyRoutes);
apiRouter.use('/resources', resourceRoutes);
apiRouter.use('/sync', syncRoutes);
apiRouter.use('/zones', zoneRoutes);
apiRouter.use('/notifications', notificationRoutes);
// Catacaos-Resiliente: /alerts, /shelters, /dashboard, /push-tokens
apiRouter.use('/', resilienceRoutes);
// Comunidad: /groups, /pets, /content-reports, /moderation
apiRouter.use('/', communityRoutes);

export default apiRouter;

