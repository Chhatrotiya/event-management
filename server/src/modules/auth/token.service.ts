import { createHash, randomUUID } from 'node:crypto';
import jwt, { SignOptions } from 'jsonwebtoken';
import { config } from '../../common/config';
import { UnauthorizedError } from '../../common/errors';
import { UserRole } from '../users/user.model';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  family: string;
  type: 'refresh';
}

/** SHA-256 digest used to store refresh tokens without keeping the raw value. */
export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const signAccessToken = (userId: string, role: UserRole): string =>
  jwt.sign({ sub: userId, role, type: 'access' } satisfies AccessTokenPayload, config.jwtAccessSecret, {
    expiresIn: config.jwtAccessExpiresIn as SignOptions['expiresIn'],
  });

/** Signs a refresh token; pass `family` to continue an existing rotation chain. */
export const signRefreshToken = (userId: string, family: string = randomUUID()) => {
  const jti = randomUUID();
  const token = jwt.sign({ sub: userId, jti, family, type: 'refresh' } satisfies RefreshTokenPayload, config.jwtRefreshSecret, {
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

export const verifyAccessToken = (token: string) => {
  return verify<AccessTokenPayload>(token, config.jwtAccessSecret, 'access');
};

export const verifyRefreshToken = (token: string) => {
  return verify<RefreshTokenPayload>(token, config.jwtRefreshSecret, 'refresh');
};
