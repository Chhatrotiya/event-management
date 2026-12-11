import bcrypt from 'bcryptjs';
import { Types } from 'mongoose';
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

/** Creates an admin user in the DB (like `npm run db:seed-admin` does) with a valid access token. */
export async function createAdminWithToken(email = `admin-${Date.now()}-${Math.random()}@example.com`, password = 'Admin-Pass-1') {
  const user = await UserModel.create({
    name: 'Test admin',
    email,
    passwordHash: await bcrypt.hash(password, 4),
    role: 'admin',
  });
  const token = signAccessToken(user.id, 'admin');
  return { user, token, authHeader: `Bearer ${token}`, email, password };
}

/** Admin access token without a database row: enough for routes that only check the role. */
export function createAdminToken() {
  const token = signAccessToken(new Types.ObjectId().toString(), 'admin');
  return { token, authHeader: `Bearer ${token}` };
}
