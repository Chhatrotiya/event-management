import { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../../common/errors';
import { UserRole } from '../users/user.model';
import { ACCESS_COOKIE, assertCsrfHeader, readCookie } from './auth.cookies';
import { verifyAccessToken } from './token.service';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by `authenticate` for protected routes. */
      auth?: { userId: string; role: UserRole };
    }
  }
}

/**
 * Requires a valid access token: the httpOnly cookie (browser client) or, for other clients, a
 * `Authorization: Bearer` header. Writes authenticated by cookie also need the CSRF header.
 */
export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const [scheme, bearer] = (req.headers.authorization ?? '').split(' ');
  const cookie = readCookie(req, ACCESS_COOKIE);
  const token = scheme === 'Bearer' && bearer ? bearer : cookie;
  if (!token) return next(new UnauthorizedError());
  try {
    if (token === cookie && token !== bearer) assertCsrfHeader(req);
    const { sub, role } = verifyAccessToken(token);
    req.auth = { userId: sub, role };
    next();
  } catch (err) {
    next(err);
  }
};

/** Restricts a route to the given roles; use after `authenticate`. */
export const requireRole =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction) =>
    req.auth && roles.includes(req.auth.role) ? next() : next(new ForbiddenError());
