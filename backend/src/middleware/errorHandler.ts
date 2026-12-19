import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.ts';
import type { ApiErrorResponse } from '../types/api.ts';
import { ApiError } from '../utils/apiError.ts';
import { logger } from '../utils/logger.ts';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof ApiError) {
    const payload: ApiErrorResponse = {
      success: false,
      message: err.message,
      code: err.code,
    };
    res.status(err.statusCode).json(payload);
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    const payload: ApiErrorResponse = {
      success: false,
      message: 'Invalid JSON request payload',
      code: 'INVALID_JSON',
    };
    res.status(400).json(payload);
    return;
  }

  logger.error('Unhandled server error', err);

  const payload: ApiErrorResponse = {
    success: false,
    message: env.isDevelopment && err instanceof Error ? err.message : 'Internal server error',
    code: 'INTERNAL_ERROR',
  };
  res.status(500).json(payload);
}
