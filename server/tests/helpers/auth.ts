import bcrypt from 'bcryptjs';
import { ADMIN_SUBJECT } from '../../src/modules/auth/admin-credentials';
import { signAccessToken } from '../../src/modules/auth/token.service';
import { UserModel } from '../../src/modules/users/user.model';

/** Creates a plain user straight in the DB (fast, no HTTP) and returns it with a valid access token. */
export async function createUserWithToken(email = `user-${Date.now()}-${Math.random()}@example.com`) {
  const user = await UserModel.create({
    name: 'Test user',
    email,
    passwordHash: await bcrypt.hash('Passw0rd!', 4),
  });
  const token = signAccessToken(user.id, 'user');
  return { user, token, authHeader: `Bearer ${token}` };
}

/** Access token for the .env admin (no database record exists for it). */
export function createAdminToken() {
  const token = signAccessToken(ADMIN_SUBJECT, 'admin');
  return { token, authHeader: `Bearer ${token}` };
}
