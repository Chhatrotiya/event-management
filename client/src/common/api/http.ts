import { apiUrl } from '@/common/config/env';

export interface FieldError {
  field: string;
  message: string;
}

/** Error thrown for every failed request; `message` is safe to show to the user. */
export class ApiError extends Error {
  status: number;
  details?: FieldError[];

  constructor(status: number, message: string, details?: FieldError[]) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

interface HttpOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** For credential endpoints (login/register/logout): no refresh-on-401. */
  skipAuth?: boolean;
}

let onAuthLost: () => void = () => undefined;

/** Registers what happens when the session can no longer be refreshed (e.g. redirect to login). */
export function configureHttp(options: { onAuthLost: () => void }): void {
  onAuthLost = options.onAuthLost;
}

/**
 * Authentication lives in httpOnly cookies set by the server, so scripts on the page can never read
 * the tokens (nothing is kept in localStorage). The browser attaches the cookies; we add the
 * X-Requested-With header the server requires on cookie-authenticated writes (CSRF defence).
 */
let sessionVersion = 0; // bumped after every successful refresh

async function send(path: string, { method = 'GET', body }: HttpOptions) {
  const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const version = sessionVersion;

  try {
    const response = await fetch(apiUrl(path), {
      method,
      headers,
      credentials: 'include',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { response, version };
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
}

/**
 * The server rotates refresh tokens, so two parallel refreshes with the same cookie would look like
 * token theft and revoke the whole session. All callers therefore share a single in-flight refresh.
 */
let refreshing: Promise<boolean> | null = null;

function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    try {
      const { response } = await send('/api/auth/refresh', { method: 'POST', skipAuth: true });
      if (!response.ok) return false;
      sessionVersion += 1;
      return true;
    } catch {
      return false;
    }
  })().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function parse<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => undefined);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error?.message ?? `Request failed (${response.status})`, data?.error?.details);
  }
  return data as T;
}

/** Typed fetch wrapper: JSON in/out, cookie auth, and transparent session refresh on 401. */
export async function http<T = unknown>(path: string, options: HttpOptions = {}): Promise<T> {
  let { response, version } = await send(path, options);

  if (response.status === 401 && !options.skipAuth) {
    // If another request already refreshed while this one was in flight, just retry.
    if (sessionVersion !== version || (await refreshSession())) {
      ({ response } = await send(path, options));
    } else {
      onAuthLost();
    }
  }
  return parse<T>(response);
}
