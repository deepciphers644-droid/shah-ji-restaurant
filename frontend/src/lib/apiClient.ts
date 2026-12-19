const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

export function apiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

// Keep auth Bearer token strictly in JavaScript memory (never localStorage/sessionStorage).
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

export class ApiClientError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const res = await fetch(apiUrl(path), {
    ...options,
    headers,
    credentials: API_BASE_URL ? 'include' : 'same-origin',
  });

  const payload = (await res.json().catch(() => null)) as
    | { success?: boolean; message?: string; code?: string; data?: T }
    | null;

  if (!res.ok) {
    throw new ApiClientError(
      payload?.message || `Request failed (${res.status})`,
      res.status,
      payload?.code,
    );
  }

  return (payload?.data ?? payload) as T;
}
