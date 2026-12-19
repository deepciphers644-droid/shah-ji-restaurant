import type { CorsOptionsDelegate } from 'cors';
import type { Request } from 'express';
import { ApiError } from '../utils/apiError.ts';
import { env } from './env.ts';

function isLocalOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return (
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1' ||
      parsed.hostname === '[::1]'
    );
  } catch {
    return false;
  }
}

function isSameHostOrigin(origin: string, req: Request): boolean {
  try {
    const parsedOrigin = new URL(origin);
    const forwardedHost = req.headers['x-forwarded-host'];
    const rawHost = Array.isArray(forwardedHost)
      ? forwardedHost[0]
      : forwardedHost ?? req.headers.host;
    if (!rawHost) return false;
    const hostHeader = rawHost.split(',')[0].trim().toLowerCase();
    return parsedOrigin.host.toLowerCase() === hostHeader;
  } catch {
    return false;
  }
}

export const corsOptionsDelegate: CorsOptionsDelegate<Request> = (req, callback) => {
  const rawOrigin = req.headers.origin;
  const origin = Array.isArray(rawOrigin) ? rawOrigin[0] : rawOrigin;

  if (!origin) {
    callback(null, { origin: false });
    return;
  }

  const normalized = origin.replace(/\/+$/, '');
  const isAllowed =
    env.allowedOrigins.includes(normalized) ||
    isSameHostOrigin(normalized, req) ||
    (env.isDevelopment && isLocalOrigin(normalized));

  if (isAllowed) {
    callback(null, {
      origin: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
      optionsSuccessStatus: 204,
    });
    return;
  }

  callback(
    ApiError.forbidden(`Origin not allowed by CORS policy: ${origin}`, 'CORS_FORBIDDEN'),
    { origin: false },
  );
};
