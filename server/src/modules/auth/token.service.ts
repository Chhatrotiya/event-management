import { createHash, randomUUID } from 'node:crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { config } from '../../common/config';
import { UnauthorizedError } from '../../common/errors';
import { UserRole } from '../users/user.model';
import { ADMIN_SUBJECT, adminCredentialVersion, isCurrentAdminVersion } from './admin-credentials';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  /** Admin tokens only: credential version, so a changed .env invalidates them. */
  cv?: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  family: string;
  cv?: string;
  type: 'refresh';
}

/** SHA-256 digest used to store refresh tokens without keeping the raw value. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Admin tokens carry the current credential version; normal users never do. */
const versionClaim = (userId: string) => (userId === ADMIN_SUBJECT ? { cv: adminCredentialVersion() } : {});

export const signAccessToken = (userId: string, role: UserRole): string =>
  jwt.sign({ sub: userId, role, ...versionClaim(userId), type: 'access' } satisfies AccessTokenPayload, config.jwtAccessSecret, {
    expiresIn: config.jwtAccessExpiresIn as SignOptions['expiresIn'],
  });

/** Signs a refresh token; pass `family` to continue an existing rotation chain. */
export const signRefreshToken = (userId: string, family: string = randomUUID()) => {
  const jti = randomUUID();
  const token = jwt.sign({ sub: userId, jti, family, ...versionClaim(userId), type: 'refresh' } satisfies RefreshTokenPayload, config.jwtRefreshSecret, {
    expiresIn: config.jwtRefreshExpiresIn as SignOptions['expiresIn'],
  });
  const { exp } = jwt.decode(token) as { exp: number };
  return { token, jti, family, expiresAt: new Date(exp * 1000) };
};

/** Verifies signature, expiry and token type; throws UnauthorizedError otherwise. */
function verify<T extends { type: string }>(token: string, secret: string, type: T['type']): T {
  try {
    const payload = jwt.verify(token, secret) as T;
    if (payload.type !== type) throw new Error('wrong token type');
    return payload;
  } catch {
    throw new UnauthorizedError('Invalid or expired token');
  }
}

/**
 * The admin subject is only valid with the current credential version and the admin role;
 * every other subject must be a plain user. This keeps stale or forged admin tokens out.
 */
function assertSubjectConsistent(payload: { sub: string; role?: UserRole; cv?: string }) {
  const isAdminSubject = payload.sub === ADMIN_SUBJECT;
  const valid = isAdminSubject
    ? (payload.role === undefined || payload.role === 'admin') && isCurrentAdminVersion(payload.cv)
    : payload.role !== 'admin' && payload.cv === undefined;
  if (!valid) throw new UnauthorizedError('Invalid or expired token');
}

export const verifyAccessToken = (token: string) => {
  const payload = verify<AccessTokenPayload>(token, config.jwtAccessSecret, 'access');
  assertSubjectConsistent(payload);
  return payload;
};

export const verifyRefreshToken = (token: string) => {
  const payload = verify<RefreshTokenPayload>(token, config.jwtRefreshSecret, 'refresh');
  assertSubjectConsistent(payload);
  return payload;
};
