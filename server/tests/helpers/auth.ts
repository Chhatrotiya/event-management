import bcrypt from 'bcryptjs';
import { signAccessToken } from '../../src/modules/auth/token.service';
import { UserModel, UserRole } from '../../src/modules/users/user.model';

/** Creates a user straight in the DB (fast, no HTTP) and returns it with a valid access token. */
export async function createUserWithToken(role: UserRole = 'user', email = `${role}-${Date.now()}-${Math.random()}@example.com`) {
  const user = await UserModel.create({
    name: `Test ${role}`,
    email,
    passwordHash: await bcrypt.hash('Passw0rd!', 4),
    role,
  });
  const token = signAccessToken(user.id, role);
  return { user, token, authHeader: `Bearer ${token}` };
}

