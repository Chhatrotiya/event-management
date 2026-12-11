import bcrypt from 'bcryptjs';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { config } from '../../common/config';

/**
 * The admin lives only in `.env` (ADMIN_EMAIL + ADMIN_PASSWORD or ADMIN_PASSWORD_HASH);
 * there is no admin row in the database. Values are read on every call, so a changed `.env`
 * takes effect as soon as the process restarts.
 */
export const ADMIN_SUBJECT = 'env-admin';

const MIN_PASSWORD_LENGTH = 8;
const BCRYPT_HASH = /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Compared against when the admin email matches but the password is wrong, so timing stays level.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 10);

interface AdminConfig {
  email: string;
  name: string;
  password: string;
  passwordHash: string;
}

/** Returns the configured admin, or null when no admin email/password is set. */
function getAdminConfig(): AdminConfig | null {
  const email = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? '';
  const passwordHash = (process.env.ADMIN_PASSWORD_HASH ?? '').trim();
  if (!email || (!password && !passwordHash)) return null;
  return { email, name: (process.env.ADMIN_NAME ?? '').trim() || 'Administrator', password, passwordHash };
}

const digest = (value: string) => createHash('sha256').update(value).digest();
const safeEqual = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

/** Constant-time check that `email` is the configured admin email. */
export function isAdminEmail(email: string): boolean {
  const admin = getAdminConfig();
  return !!admin && safeEqual(email.trim().toLowerCase(), admin.email);
}

/** Verifies email and password against `.env`. Never touches the database. */
export async function verifyAdminLogin(email: string, password: string): Promise<boolean> {
  const admin = getAdminConfig();
  if (!admin) return false;
  const emailOk = safeEqual(email.trim().toLowerCase(), admin.email);
  const passwordOk = admin.passwordHash
    ? await bcrypt.compare(password, admin.passwordHash)
    : (await bcrypt.compare(password, DUMMY_HASH), safeEqual(password, admin.password));
  return emailOk && passwordOk;
}

/**
 * Fingerprint of the current admin credentials, embedded in every admin token. Changing the
 * email or password in `.env` changes it, which invalidates all older admin tokens. It is an
 * HMAC keyed with the JWT secret, so the password cannot be recovered from a token.
 */
export function adminCredentialVersion(): string {
  const admin = getAdminConfig();
  if (!admin) return '';
  return createHmac('sha256', config.jwtAccessSecret)
    .update(`${admin.email}\n${admin.passwordHash || admin.password}`)
    .digest('hex')
    .slice(0, 32);
}

/** True when `cv` is the current admin credential version (constant-time). */
export function isCurrentAdminVersion(cv: unknown): boolean {
  const current = adminCredentialVersion();
  return !!current && typeof cv === 'string' && safeEqual(cv, current);
}

export function getAdminProfile() {
  const admin = getAdminConfig();
  return admin ? { id: ADMIN_SUBJECT, name: admin.name, email: admin.email, role: 'admin' as const } : null;
}

/** Start-up check: a half-configured or weak admin stops the server instead of failing silently. */
export function assertAdminConfigValid(): void {
  const email = (process.env.ADMIN_EMAIL ?? '').trim();
  const password = process.env.ADMIN_PASSWORD ?? '';
  const hash = (process.env.ADMIN_PASSWORD_HASH ?? '').trim();
  if (!email && !password && !hash) return; // no admin configured
  if (!email) throw new Error('ADMIN_EMAIL must be set when ADMIN_PASSWORD or ADMIN_PASSWORD_HASH is set');
  if (!EMAIL.test(email)) throw new Error('ADMIN_EMAIL must be a valid email address');
  if (!password && !hash) throw new Error('ADMIN_PASSWORD (or ADMIN_PASSWORD_HASH) must be set when ADMIN_EMAIL is set');
  if (password && hash) throw new Error('Set only one of ADMIN_PASSWORD and ADMIN_PASSWORD_HASH');
  if (hash && !BCRYPT_HASH.test(hash)) throw new Error('ADMIN_PASSWORD_HASH must be a bcrypt hash (see "npm run hash-password")');
  if (password && password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
}
