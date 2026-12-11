import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../../src/app';
import {
  ADMIN_SUBJECT,
  adminCredentialVersion,
  assertAdminConfigValid,
} from '../../../src/modules/auth/admin-credentials';
import { RefreshTokenModel } from '../../../src/modules/auth/refresh-token.model';
import { UserModel } from '../../../src/modules/users/user.model';
import { CSRF, cookieHeader, tokensOf } from '../../helpers/cookies';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

const ADMIN = { email: 'boss@example.com', password: 'Env-Admin-Pass-1' };
const app = createApp();

const setAdminEnv = (overrides: Record<string, string | undefined> = {}) => {
  const env: Record<string, string | undefined> = {
    ADMIN_EMAIL: ADMIN.email,
    ADMIN_PASSWORD: ADMIN.password,
    ADMIN_PASSWORD_HASH: undefined,
    ADMIN_NAME: 'Site Admin',
    ...overrides,
  };
  for (const [k, v] of Object.entries(env)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
};

const refresh = (refreshToken: string) =>
  request(app).post('/api/auth/refresh').set('Cookie', cookieHeader({ refreshToken })).set(CSRF);
const login = (email = ADMIN.email, password = ADMIN.password) =>
  request(app).post('/api/auth/login').send({ email, password });

beforeAll(connectTestDb);
beforeEach(() => setAdminEnv());
afterEach(clearTestDb);
afterAll(async () => {
  for (const k of ['ADMIN_EMAIL', 'ADMIN_PASSWORD', 'ADMIN_PASSWORD_HASH', 'ADMIN_NAME']) delete process.env[k];
  await disconnectTestDb();
});

describe('admin login from .env', () => {
  it('logs in with the env credentials without any database record', async () => {
    expect(await UserModel.countDocuments()).toBe(0);
    const res = await login();
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: ADMIN_SUBJECT, name: 'Site Admin', email: ADMIN.email, role: 'admin' });
    expect(res.body.accessToken).toBeUndefined();
    expect(tokensOf(res).accessToken).toEqual(expect.any(String));
    expect(await UserModel.countDocuments()).toBe(0);
  });

  it('matches the email case-insensitively and ignores surrounding whitespace in .env', async () => {
    setAdminEnv({ ADMIN_EMAIL: '  Boss@Example.COM ' });
    expect((await login('BOSS@example.com')).status).toBe(200);
  });

  it('rejects a wrong password with the same 401 as an unknown email', async () => {
    const wrongPassword = await login(ADMIN.email, 'nope-nope-nope');
    const unknownEmail = await login('ghost@example.com', 'nope-nope-nope');
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('does not consider the password prefix or suffix a match', async () => {
    expect((await login(ADMIN.email, ADMIN.password + 'x')).status).toBe(401);
    expect((await login(ADMIN.email, ADMIN.password.slice(0, -1))).status).toBe(401);
  });

  it('cannot log in when no admin is configured', async () => {
    setAdminEnv({ ADMIN_EMAIL: undefined, ADMIN_PASSWORD: undefined });
    expect((await login()).status).toBe(401);
  });

  it('supports a bcrypt hash instead of a plain password', async () => {
    setAdminEnv({ ADMIN_PASSWORD: undefined, ADMIN_PASSWORD_HASH: bcrypt.hashSync(ADMIN.password, 4) });
    expect((await login()).status).toBe(200);
    expect((await login(ADMIN.email, 'wrong-password')).status).toBe(401);
  });

  it('serves the env admin from /me and lets it use admin-only routes', async () => {
    const { accessToken } = tokensOf(await login());
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(me.status).toBe(200);
    expect(me.body.user).toMatchObject({ id: ADMIN_SUBJECT, role: 'admin', email: ADMIN.email });

    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        code: 'ADM-1',
        name: 'Admin created',
        venue: 'Hall',
        category: 'concert',
        date: new Date(Date.now() + 86_400_000).toISOString(),
        price: 100,
        seatsAvailable: 10,
      });
    expect(created.status).toBe(201);
  });
});

describe('the admin email is reserved', () => {
  it('cannot be registered as a normal user', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Imposter', email: 'BOSS@example.com', password: 'Passw0rd!' });
    expect(res.status).toBe(409);
    expect(await UserModel.countDocuments()).toBe(0);
  });

  it('never falls through to a database user with the admin email or role', async () => {
    await UserModel.collection.insertOne({
      name: 'Legacy',
      email: ADMIN.email,
      passwordHash: bcrypt.hashSync('Old-Db-Password', 4),
      role: 'admin',
    });
    expect((await login(ADMIN.email, 'Old-Db-Password')).status).toBe(401);
    expect((await login()).status).toBe(200);
  });

  it('refuses a database user whose role is admin even with another email', async () => {
    await UserModel.collection.insertOne({
      name: 'Legacy',
      email: 'legacy@example.com',
      passwordHash: bcrypt.hashSync('Old-Db-Password', 4),
      role: 'admin',
    });
    expect((await login('legacy@example.com', 'Old-Db-Password')).status).toBe(401);
  });
});

describe('changing the credentials in .env', () => {
  it('stops the old password working and accepts the new one', async () => {
    expect((await login()).status).toBe(200);
    setAdminEnv({ ADMIN_PASSWORD: 'Brand-New-Pass-2' });
    expect((await login()).status).toBe(401);
    expect((await login(ADMIN.email, 'Brand-New-Pass-2')).status).toBe(200);
  });

  it('stops the old email working and accepts the new one', async () => {
    setAdminEnv({ ADMIN_EMAIL: 'newboss@example.com' });
    expect((await login()).status).toBe(401);
    expect((await login('newboss@example.com')).status).toBe(200);
  });

  it('invalidates previously issued access tokens', async () => {
    const { accessToken } = tokensOf(await login());
    setAdminEnv({ ADMIN_PASSWORD: 'Brand-New-Pass-2' });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(res.status).toBe(401);
  });

  it('invalidates previously issued refresh tokens', async () => {
    const { refreshToken } = tokensOf(await login());
    setAdminEnv({ ADMIN_PASSWORD: 'Brand-New-Pass-2' });
    const res = await refresh(refreshToken);
    expect(res.status).toBe(401);
  });

  it('kills admin sessions once the admin is removed from .env', async () => {
    const { accessToken, refreshToken } = tokensOf(await login());
    setAdminEnv({ ADMIN_EMAIL: undefined, ADMIN_PASSWORD: undefined });
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`)).status).toBe(401);
    expect((await refresh(refreshToken)).status).toBe(401);
  });

  it('keeps sessions valid while the credentials are unchanged', async () => {
    const { accessToken } = tokensOf(await login());
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`)).status).toBe(200);
  });
});

describe('admin refresh tokens', () => {
  it('are stored hashed under the env-admin subject and rotate on use', async () => {
    const { refreshToken } = tokensOf(await login());
    const stored = await RefreshTokenModel.findOne();
    expect(stored?.userId).toBe(ADMIN_SUBJECT);
    expect(stored?.tokenHash).not.toBe(refreshToken);

    const rotated = await refresh(refreshToken);
    expect(rotated.status).toBe(204);
    expect(tokensOf(rotated).refreshToken).not.toBe(refreshToken);

    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${tokensOf(rotated).accessToken}`);
    expect(me.body.user.role).toBe('admin');
  });

  it('revoke the whole family when a used token is replayed', async () => {
    const { refreshToken } = tokensOf(await login());
    const next = tokensOf(await refresh(refreshToken)).refreshToken;
    expect((await refresh(refreshToken)).status).toBe(401);
    expect((await refresh(next)).status).toBe(401);
  });
});

describe('the admin is a management account', () => {
  it('cannot book, list or cancel bookings (it has no user record)', async () => {
    const { accessToken } = tokensOf(await login());
    const auth = { Authorization: `Bearer ${accessToken}` };
    const anyId = '64b000000000000000000001';
    expect((await request(app).post(`/api/events/${anyId}/book`).set(auth).send({ seats: 1 })).status).toBe(403);
    expect((await request(app).get('/api/bookings/me').set(auth)).status).toBe(403);
    expect((await request(app).post(`/api/bookings/${anyId}/cancel`).set(auth)).status).toBe(403);
  });
});

describe('a token without the current credential version', () => {
  it('is rejected, so a forged or legacy admin token cannot be used', async () => {
    const legacy = jwt.sign({ sub: ADMIN_SUBJECT, role: 'admin', type: 'access' }, process.env.JWT_ACCESS_SECRET!, { expiresIn: '1h' });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${legacy}`);
    expect(res.status).toBe(401);
  });
});

describe('adminCredentialVersion', () => {
  it('is stable for the same credentials and never contains them', () => {
    const v = adminCredentialVersion();
    expect(v).toBe(adminCredentialVersion());
    expect(v).not.toContain(ADMIN.password);
    expect(v).not.toContain('boss');
  });

  it('changes when the email, password or hash changes', () => {
    const base = adminCredentialVersion();
    setAdminEnv({ ADMIN_PASSWORD: 'Another-Pass-3' });
    const pw = adminCredentialVersion();
    setAdminEnv({ ADMIN_EMAIL: 'other@example.com' });
    const em = adminCredentialVersion();
    setAdminEnv({ ADMIN_PASSWORD: undefined, ADMIN_PASSWORD_HASH: bcrypt.hashSync('x-Pass-1234', 4) });
    const hs = adminCredentialVersion();
    expect(new Set([base, pw, em, hs]).size).toBe(4);
  });

  it('ignores the admin display name', () => {
    const base = adminCredentialVersion();
    setAdminEnv({ ADMIN_NAME: 'Someone Else' });
    expect(adminCredentialVersion()).toBe(base);
  });
});

describe('assertAdminConfigValid (server start-up check)', () => {
  it('accepts a complete config, a hash config, and no admin at all', () => {
    expect(() => assertAdminConfigValid()).not.toThrow();
    setAdminEnv({ ADMIN_PASSWORD: undefined, ADMIN_PASSWORD_HASH: bcrypt.hashSync(ADMIN.password, 4) });
    expect(() => assertAdminConfigValid()).not.toThrow();
    setAdminEnv({ ADMIN_EMAIL: undefined, ADMIN_PASSWORD: undefined });
    expect(() => assertAdminConfigValid()).not.toThrow();
  });

  it.each([
    ['an email without a password', { ADMIN_PASSWORD: undefined }, /ADMIN_PASSWORD/],
    ['a password without an email', { ADMIN_EMAIL: undefined }, /ADMIN_EMAIL/],
    ['a short password', { ADMIN_PASSWORD: 'short' }, /at least 8/i],
    ['both a password and a hash', { ADMIN_PASSWORD_HASH: bcrypt.hashSync('x-Pass-1234', 4) }, /only one/i],
    ['a malformed hash', { ADMIN_PASSWORD: undefined, ADMIN_PASSWORD_HASH: 'not-a-bcrypt-hash' }, /bcrypt/i],
    ['an invalid email', { ADMIN_EMAIL: 'not-an-email' }, /valid email/i],
  ])('rejects %s', (_label, env, message) => {
    setAdminEnv(env);
    expect(() => assertAdminConfigValid()).toThrow(message);
  });
});
