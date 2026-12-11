import { CookieOptions, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../../common/config';
import { ForbiddenError } from '../../common/errors';

/**
 * Tokens are delivered as httpOnly cookies so page scripts (and therefore XSS) can never read them.
 * SameSite=Strict keeps them off cross-site requests; Secure is added in production (HTTPS).
 * The refresh cookie is scoped to /api/auth so it is only sent to the endpoints that need it.
 */
export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';

const baseOptions = (): CookieOptions => ({ httpOnly: true, sameSite: 'strict', secure: config.env === 'production' });

/** Lifetime of a signed token in ms, so the cookie expires exactly when the JWT does. */
const lifetimeOf = (token: string) => Math.max(0, ((jwt.decode(token) as { exp: number }).exp * 1000) - Date.now());

export function setAuthCookies(res: Response, tokens: { accessToken: string; refreshToken: string }): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, { ...baseOptions(), path: '/api', maxAge: lifetimeOf(tokens.accessToken) });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, { ...baseOptions(), path: '/api/auth', maxAge: lifetimeOf(tokens.refreshToken) });
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions(), path: '/api' });
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions(), path: '/api/auth' });
}

/** Minimal Cookie header parser (names and values are not URL-decoded: JWTs are URL-safe). */
export function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const index = part.indexOf('=');
    if (index > 0 && part.slice(0, index).trim() === name) return part.slice(index + 1).trim();
  }
  return undefined;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie authentication: state-changing requests must carry a custom header.
 * Browsers cannot add it to cross-site form posts, and cross-origin fetches that add it are
 * blocked by CORS preflight, so only our own client can send it.
 */
export function assertCsrfHeader(req: Request): void {
  if (SAFE_METHODS.has(req.method)) return;
  if (req.headers['x-requested-with'] !== 'XMLHttpRequest') throw new ForbiddenError('Missing CSRF header');
}
