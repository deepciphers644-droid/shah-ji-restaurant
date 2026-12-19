import { Router } from 'express';
import { adminRoutes } from './adminRoutes.ts';
import { authRoutes } from './authRoutes.ts';
import { catalogRoutes } from './catalogRoutes.ts';
import { healthRoutes } from './healthRoutes.ts';
import { orderRoutes } from './orderRoutes.ts';
import { riderRoutes } from './riderRoutes.ts';
import { routingRoutes } from './routingRoutes.ts';

const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/catalog', catalogRoutes);
apiRouter.use('/orders', orderRoutes);
apiRouter.use('/routing', routingRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/rider', riderRoutes);

export { apiRouter };
