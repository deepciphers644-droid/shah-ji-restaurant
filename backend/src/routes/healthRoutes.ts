import { Router } from 'express';
import { getHealth } from '../controllers/healthController.ts';

const healthRoutes = Router();

healthRoutes.get('/', getHealth);

export { healthRoutes };
