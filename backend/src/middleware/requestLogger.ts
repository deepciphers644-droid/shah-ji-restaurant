import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import { logger } from '../utils/logger.ts';

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const shouldLog = env.isDevelopment || req.originalUrl.startsWith('/api');
  if (!shouldLog) {
    next();
    return;
  }

  const startMs = Date.now();
  res.on('finish', () => {
    const durationMs = Date.now() - startMs;
    logger.info(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms)`);
  });

  next();
}
