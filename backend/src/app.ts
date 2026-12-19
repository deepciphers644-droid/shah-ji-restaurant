import cors from 'cors';
import express, { type Express } from 'express';
import { corsOptionsDelegate } from './config/cors.ts';
import { errorHandler } from './middleware/errorHandler.ts';
import { notFoundHandler } from './middleware/notFoundHandler.ts';
import { requestLogger } from './middleware/requestLogger.ts';
import { hasFrontendDist, staticSpaMiddleware } from './middleware/staticSpa.ts';
import { apiRouter } from './routes/index.ts';

export async function createApp(): Promise<Express> {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestLogger);
  app.use(cors(corsOptionsDelegate));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Backend REST API routes
  app.use('/api', apiRouter);
  app.use('/api', notFoundHandler);

  // Serve built frontend SPA when deployed together with frontend/dist
  if (hasFrontendDist()) {
    app.use(staticSpaMiddleware);
  }

  // Centralized error handler (must be last)
  app.use(errorHandler);

  return app;
}
