
import 'dotenv/config';

export type NodeEnvironment = 'development' | 'production' | 'test';

function parseNodeEnv(raw: string | undefined): NodeEnvironment {
  if (raw === 'development' || raw === 'production' || raw === 'test') {
    return raw;
  }
  return 'production';
}

function parsePort(raw: string | undefined, fallback = 3000): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > 65535) {
    return fallback;
  }
  return parsed;
}

function parseOriginList(values: Array<string | undefined>): string[] {
  const result = new Set<string>();
  for (const raw of values) {
    if (!raw) continue;
    for (const part of raw.split(',')) {
      const trimmed = part.trim().replace(/\/+$/, '');
      if (trimmed && /^https?:\/\//i.test(trimmed)) {
        result.add(trimmed);
      }
    }
  }
  return Array.from(result);
}

const nodeEnv = parseNodeEnv(process.env.NODE_ENV);
const port = parsePort(process.env.PORT, 4000);
const frontendUrl = (process.env.FRONTEND_URL ?? '').trim().replace(/\/+$/, '');
const appUrl = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
const adminInitialPassword = process.env.ADMIN_INITIAL_PASSWORD ?? '';

export const env = {
  nodeEnv,
  isDevelopment: nodeEnv === 'development',
  isProduction: nodeEnv === 'production',
  port,
  frontendUrl,
  appUrl,
  adminInitialPassword,
  allowedOrigins: parseOriginList([
    frontendUrl,
    appUrl,
    ...(nodeEnv === 'development'
      ? [
          `http://localhost:${port}`,
          `http://127.0.0.1:${port}`,
          'http://localhost:5173',
          'http://127.0.0.1:5173',
          'http://localhost:3000',
          'http://127.0.0.1:3000',
        ]
      : []),
  ]),
} as const;
