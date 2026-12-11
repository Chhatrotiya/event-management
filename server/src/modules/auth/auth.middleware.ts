import { NextFunction, Request, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from '../../common/errors';
import { UserRole } from '../users/user.model';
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

/** Requires a valid `Authorization: Bearer <access token>` header. */
export const authenticate = (req: Request, _res: Response, next: NextFunction) => {
  const [scheme, token] = (req.headers.authorization ?? '').split(' ');
  if (scheme !== 'Bearer' || !token) return next(new UnauthorizedError());
  try {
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
