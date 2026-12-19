import { createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export type ServerUserRole = 'ADMIN' | 'STAFF' | 'RIDER' | 'CUSTOMER';

export interface AuthTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: ServerUserRole;
  riderId?: string;
  iat: number;
  exp: number;
}

// Keep a stable in-memory signing secret for the running process if JWT_SECRET is not provided.
// Never hardcode static fallback secrets or expose secrets in client code.
const runtimeFallbackSecret = randomBytes(32).toString('hex');

function getSigningSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  return configured && configured.length >= 16 ? configured : runtimeFallbackSecret;
}

export function hashPassword(plainPassword: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(plainPassword, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plainPassword: string, storedHash?: string | null): boolean {
  if (!storedHash || !plainPassword) return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;

  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = scryptSync(plainPassword, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function verifyAdminEnvPassword(plainPassword: string): boolean {
  const configured = process.env.ADMIN_INITIAL_PASSWORD;
  if (!configured || !configured.trim() || !plainPassword) return false;
  const a = Buffer.from(plainPassword, 'utf8');
  const b = Buffer.from(configured, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(input: string): string {
  const normalized = input.replaceAll('-', '+').replaceAll('_', '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(`${normalized}${'='.repeat(padLen)}`, 'base64').toString('utf8');
}

const DEFAULT_TOKEN_TTL_SECONDS = 60 * 60 * 12; // 12 hours

export function signAuthToken(
  payload: Omit<AuthTokenPayload, 'iat' | 'exp'>,
  ttlSeconds = DEFAULT_TOKEN_TTL_SECONDS,
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: AuthTokenPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };

  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${header}.${body}`;
  const signature = createHmac('sha256', getSigningSecret()).update(data).digest();
  return `${data}.${base64UrlEncode(signature)}`;
}

export function verifyAuthToken(token: string | undefined | null): AuthTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;

  const [header, body, sigPart] = parts;
  const data = `${header}.${body}`;

  try {
    const expectedSig = base64UrlEncode(
      createHmac('sha256', getSigningSecret()).update(data).digest(),
    );
    const a = Buffer.from(expectedSig, 'utf8');
    const b = Buffer.from(sigPart, 'utf8');
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return null;
    }

    const parsed = JSON.parse(base64UrlDecode(body)) as AuthTokenPayload;
    if (!parsed || typeof parsed.sub !== 'string' || typeof parsed.role !== 'string') {
      return null;
    }

    const now = Math.floor(Date.now() / 1000);
    if (typeof parsed.exp !== 'number' || parsed.exp <= now) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(authorizationHeader?: string | string[]): string | null {
  const raw = Array.isArray(authorizationHeader) ? authorizationHeader[0] : authorizationHeader;
  if (!raw) return null;
  const match = /^Bearer\s+(.+)$/i.exec(raw.trim());
  return match ? match[1].trim() : null;
}
