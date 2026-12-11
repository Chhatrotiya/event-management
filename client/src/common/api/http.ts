import { tokenStore, type TokenPair } from './tokenStore';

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
  /** For credential endpoints (login/register): no bearer token and no refresh-on-401. */
  skipAuth?: boolean;
}

let onAuthLost: () => void = () => undefined;

/** Registers what happens when the session can no longer be refreshed (e.g. redirect to login). */
export function configureHttp(options: { onAuthLost: () => void }): void {
  onAuthLost = options.onAuthLost;
}

async function send(path: string, { method = 'GET', body, skipAuth }: HttpOptions) {
  const accessToken = skipAuth ? undefined : tokenStore.get()?.accessToken;
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    const response = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return { response, usedToken: accessToken };
  } catch {
    throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
  }
}

/**
 * The server rotates refresh tokens, so two parallel refreshes with the same token would look like
 * token theft and revoke the whole session. All callers therefore share a single in-flight refresh.
 */
let refreshing: Promise<boolean> | null = null;

function refreshTokens(): Promise<boolean> {
  refreshing ??= (async () => {
    const current = tokenStore.get();
    if (!current) return false;
    try {
      const { response } = await send('/api/auth/refresh', { method: 'POST', body: { refreshToken: current.refreshToken }, skipAuth: true });
      if (!response.ok) return false;
      tokenStore.set((await response.json()) as TokenPair);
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

/** Typed fetch wrapper: JSON in/out, bearer auth, and transparent token refresh on 401. */
export async function http<T = unknown>(path: string, options: HttpOptions = {}): Promise<T> {
  let { response, usedToken } = await send(path, options);

  if (response.status === 401 && !options.skipAuth && tokenStore.get()?.refreshToken) {
    // If another request already refreshed while this one was in flight, just retry with the new token.
    const alreadyRefreshed = tokenStore.get()?.accessToken !== usedToken;
    if (alreadyRefreshed || (await refreshTokens())) {
      ({ response } = await send(path, options));
    } else {
      tokenStore.clear();
      onAuthLost();
    }
  }
  return parse<T>(response);
}
