import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/apiError.ts';

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(ApiError.notFound(`API route not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
}
