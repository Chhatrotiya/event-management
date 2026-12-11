import request from 'supertest';
import type { Express } from 'express';

/** Header the browser client sends on cookie-authenticated writes (CSRF defence). */
export const CSRF = { 'X-Requested-With': 'XMLHttpRequest' };

export const setCookieLines = (res: { headers: Record<string, unknown> }): string[] =>
  ([] as string[]).concat((res.headers['set-cookie'] as string[] | string | undefined) ?? []);

/** The raw Set-Cookie line (with attributes) for one cookie, or undefined. */
export const cookieLine = (res: { headers: Record<string, unknown> }, name: string) =>
  setCookieLines(res).find((line) => line.startsWith(`${name}=`));

const valueOf = (res: { headers: Record<string, unknown> }, name: string) => {
  const line = cookieLine(res, name);
  return line ? line.split(';')[0].slice(name.length + 1) : undefined;
};

/** Token values the server put in cookies by a response (login, register, refresh). */
export const tokensOf = (res: { headers: Record<string, unknown> }) => ({
  accessToken: valueOf(res, 'access_token') as string,
  refreshToken: valueOf(res, 'refresh_token') as string,
});

/** A `Cookie` request header carrying the given tokens. */
export const cookieHeader = (tokens: { accessToken?: string; refreshToken?: string }) =>
  [tokens.accessToken && `access_token=${tokens.accessToken}`, tokens.refreshToken && `refresh_token=${tokens.refreshToken}`]
    .filter(Boolean)
    .join('; ');

/** Calls an endpoint the way the browser does: cookies plus the CSRF header. */
export const asBrowser = (app: Express, tokens: { accessToken?: string; refreshToken?: string }) => ({
  get: (url: string) => request(app).get(url).set('Cookie', cookieHeader(tokens)),
  post: (url: string) => request(app).post(url).set('Cookie', cookieHeader(tokens)).set(CSRF),
});
