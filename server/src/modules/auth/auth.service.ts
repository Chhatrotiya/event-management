import bcrypt from 'bcryptjs';
import { ConflictError, UnauthorizedError } from '../../common/errors';
import { PublicUser, toPublicUser, userRepository } from '../users/user.repository';
import { ADMIN_SUBJECT, getAdminProfile, isAdminEmail, verifyAdminLogin } from './admin-credentials';
import { LoginInput, RegisterInput } from './auth.validation';
import { RefreshTokenModel } from './refresh-token.model';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from './token.service';

const BCRYPT_ROUNDS = 10;
// Compared against when the email is unknown so response time does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', BCRYPT_ROUNDS);
const INVALID_CREDENTIALS = 'Invalid email or password';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}
export interface AuthResult extends TokenPair {
  user: PublicUser;
}

/** Issues a token pair and records the refresh token (hashed) for later rotation/revocation. */
async function issueTokens(userId: string, role: 'user' | 'admin', family?: string): Promise<TokenPair> {
  const refresh = signRefreshToken(userId, family);
  await RefreshTokenModel.create({
    userId,
    jti: refresh.jti,
    familyId: refresh.family,
    tokenHash: hashToken(refresh.token),
    expiresAt: refresh.expiresAt,
  });
  return { accessToken: signAccessToken(userId, role), refreshToken: refresh.token };
}

export const authService = {
  async register(input: RegisterInput): Promise<AuthResult> {
    // The admin email belongs to the .env admin and can never be claimed by a normal user.
    if (isAdminEmail(input.email) || (await userRepository.findByEmail(input.email))) throw new ConflictError('Email already registered');
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    try {
      // Role is never taken from the client: self-registered users are always plain users.
      const user = await userRepository.create({ name: input.name, email: input.email, passwordHash });
      return { user: toPublicUser(user), ...(await issueTokens(user.id, user.role)) };
    } catch (err) {
      // Two simultaneous registrations can both pass the check above; the unique index decides.
      if ((err as { code?: number }).code === 11000) throw new ConflictError('Email already registered');
      throw err;
    }
  },

  async login(input: LoginInput): Promise<AuthResult> {
    // Admin: verified against .env only, never against the database.
    if (isAdminEmail(input.email)) {
      const profile = getAdminProfile();
      if (!profile || !(await verifyAdminLogin(input.email, input.password))) throw new UnauthorizedError(INVALID_CREDENTIALS);
      return { user: profile, ...(await issueTokens(ADMIN_SUBJECT, 'admin')) };
    }
    const user = await userRepository.findByEmail(input.email);
    const matches = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
    // Database users are never admins; a leftover admin row cannot log in.
    if (!user || !matches || user.role !== 'user') throw new UnauthorizedError(INVALID_CREDENTIALS);
    return { user: toPublicUser(user), ...(await issueTokens(user.id, user.role)) };
  },

  /**
   * Rotates a refresh token: the presented token is revoked and a new pair is issued in the
   * same family. Presenting an already-revoked token signals theft, so the family is revoked.
   */
  async refresh(refreshToken: string): Promise<TokenPair> {
    const payload = verifyRefreshToken(refreshToken);
    const now = new Date();

    const claimed = await RefreshTokenModel.findOneAndUpdate(
      { jti: payload.jti, tokenHash: hashToken(refreshToken), revokedAt: null },
      { revokedAt: now },
    );
    if (!claimed) {
      await RefreshTokenModel.updateMany({ familyId: payload.family, revokedAt: null }, { revokedAt: now });
      throw new UnauthorizedError('Invalid or expired token');
    }

    if (payload.sub === ADMIN_SUBJECT) return issueTokens(ADMIN_SUBJECT, 'admin', payload.family);
    const user = await userRepository.findById(payload.sub);
    if (!user || user.role !== 'user') throw new UnauthorizedError('Invalid or expired token');
    return issueTokens(user.id, user.role, payload.family);
  },

  /** Revokes a refresh token. Unknown or malformed tokens are ignored (idempotent). */
  async logout(refreshToken: string): Promise<void> {
    try {
      const payload = verifyRefreshToken(refreshToken);
      await RefreshTokenModel.updateOne({ jti: payload.jti, revokedAt: null }, { revokedAt: new Date() });
    } catch {
      // Nothing to revoke.
    }
  },

  async getUser(id: string): Promise<PublicUser> {
    if (id === ADMIN_SUBJECT) {
      const profile = getAdminProfile();
      if (!profile) throw new UnauthorizedError('User no longer exists');
      return profile;
    }
    const user = await userRepository.findById(id);
    if (!user || user.role !== 'user') throw new UnauthorizedError('User no longer exists');
    return toPublicUser(user);
  },
};
