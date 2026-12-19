import type { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/apiError.ts';
import {
  type AuthTokenPayload,
  type ServerUserRole,
  extractBearerToken,
  verifyAuthToken,
} from '../utils/auth.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthTokenPayload;
    }
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req.headers.authorization);
  if (token) {
    const verified = verifyAuthToken(token);
    if (verified) {
      req.auth = verified;
    }
  }
  next();
}

export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) {
    next(ApiError.unauthorized('Authentication required. Please sign in.', 'AUTH_REQUIRED'));
    return;
  }

  const verified = verifyAuthToken(token);
  if (!verified) {
    next(ApiError.unauthorized('Invalid or expired session token.', 'AUTH_INVALID'));
    return;
  }

  req.auth = verified;
  next();
}

export function requireRole(allowedRoles: ServerUserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(ApiError.unauthorized('Authentication required.', 'AUTH_REQUIRED'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      next(ApiError.forbidden('You do not have permission to perform this action.', 'FORBIDDEN'));
      return;
    }
    next();
  };
}
