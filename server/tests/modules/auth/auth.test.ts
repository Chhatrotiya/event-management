import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../../src/app';
import { RefreshTokenModel } from '../../../src/modules/auth/refresh-token.model';
import { UserModel } from '../../../src/modules/users/user.model';
import { CSRF, cookieHeader, tokensOf } from '../../helpers/cookies';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

const app = createApp();
const validUser = { name: 'Asha Rao', email: 'asha@example.com', password: 'Passw0rd!' };

const register = (body: object = validUser) => request(app).post('/api/auth/register').send(body);
const login = (body: object) => request(app).post('/api/auth/login').send(body);
// Tokens travel in httpOnly cookies; this merges them back so tests can inspect them.
const registered = async () => {
  const res = await register();
  return { body: { ...res.body, ...tokensOf(res) } };
};
const refresh = (refreshToken: string) =>
  request(app).post('/api/auth/refresh').set('Cookie', cookieHeader({ refreshToken })).set(CSRF);
const logout = (refreshToken: string) =>
  request(app).post('/api/auth/logout').set('Cookie', cookieHeader({ refreshToken })).set(CSRF);

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('POST /api/auth/register', () => {
  it('creates a user and returns safe user data with both tokens', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', role: 'user' });
    expect(res.body.user.id).toBeDefined();
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.password).toBeUndefined();
    expect(tokensOf(res).accessToken).toEqual(expect.any(String));
    expect(tokensOf(res).refreshToken).toEqual(expect.any(String));
  });

  it('stores only a bcrypt hash of the password', async () => {
    await register();
    const stored = await UserModel.findOne({ email: 'asha@example.com' }).lean();
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
    expect(stored?.passwordHash).not.toContain(validUser.password);
  });

  it('ignores a client-supplied role so nobody can self-register as admin', async () => {
    const res = await register({ ...validUser, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });

  it('normalises email case and rejects a duplicate email with 409', async () => {
    await register();
    const res = await register({ ...validUser, email: 'ASHA@Example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already registered/i);
  });

  it.each([
    ['missing name', { ...validUser, name: '' }],
    ['invalid email', { ...validUser, email: 'not-an-email' }],
    ['short password', { ...validUser, password: 'short' }],
    ['missing password', { name: 'A', email: 'a@b.co' }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await register(body);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/validation/i);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => { await register(); });

  it('returns user and tokens for valid credentials', async () => {
    const res = await login({ email: 'asha@example.com', password: validUser.password });
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe('asha@example.com');
    expect(tokensOf(res).accessToken).toBeDefined();
    expect(tokensOf(res).refreshToken).toBeDefined();
  });

  it('issues a 2 hour access token and a 7 day refresh token', async () => {
    const res = await login({ email: 'asha@example.com', password: validUser.password });
    const access = jwt.decode(tokensOf(res).accessToken) as { iat: number; exp: number };
    const refresh = jwt.decode(tokensOf(res).refreshToken) as { iat: number; exp: number };
    expect(access.exp - access.iat).toBe(2 * 60 * 60);
    expect(refresh.exp - refresh.iat).toBe(7 * 24 * 60 * 60);
  });

  it('gives the same 401 for a wrong password and an unknown email (no user enumeration)', async () => {
    const wrongPassword = await login({ email: 'asha@example.com', password: 'WrongPass1' });
    const unknownEmail = await login({ email: 'nobody@example.com', password: 'Passw0rd!' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  it('rejects a malformed body with 400', async () => {
    const res = await login({ email: 'asha@example.com' });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/auth/me (access-token protection)', () => {
  it('rejects a request without a token with 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('rejects a garbage token with 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer nope');
    expect(res.status).toBe(401);
  });

  it('returns the current user for a valid access token', async () => {
    const { body } = await registered();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.accessToken}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'asha@example.com', role: 'user' });
  });

  it('rejects an expired access token with 401', async () => {
    const { body } = await registered();
    const expired = jwt.sign({ sub: body.user.id, role: 'user', type: 'access' }, 'test-access-secret', { expiresIn: -10 });
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
  });

  it('rejects a refresh token used as an access token', async () => {
    const { body } = await registered();
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${body.refreshToken}`);
    expect(res.status).toBe(401);
  });
});

describe('POST /api/auth/refresh (rotation)', () => {
  it('returns a new token pair and invalidates the old refresh token', async () => {
    const { body } = await registered();
    const res = await refresh(body.refreshToken);
    expect(res.status).toBe(204);
    expect(tokensOf(res).accessToken).toBeDefined();
    expect(tokensOf(res).refreshToken).toBeDefined();
    expect(tokensOf(res).refreshToken).not.toBe(body.refreshToken);

    const reuse = await refresh(body.refreshToken);
    expect(reuse.status).toBe(401);
  });

  it('revokes the whole token family when a rotated token is replayed', async () => {
    const { body } = await registered();
    const rotated = await refresh(body.refreshToken);
    await refresh(body.refreshToken); // replay (theft signal)
    const stillValid = await refresh(tokensOf(rotated).refreshToken);
    expect(stillValid.status).toBe(401);
  });

  it('rejects an access token presented as a refresh token', async () => {
    const { body } = await registered();
    const res = await refresh(body.accessToken);
    expect(res.status).toBe(401);
  });

  it('rejects a missing or garbage refresh cookie', async () => {
    expect((await request(app).post('/api/auth/refresh').set(CSRF)).status).toBe(401);
    expect((await refresh('garbage')).status).toBe(401);
  });

  it('stores refresh tokens only as hashes', async () => {
    const { body } = await registered();
    const stored = await RefreshTokenModel.find().lean();
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain(body.refreshToken);
  });
});

describe('POST /api/auth/logout', () => {
  it('revokes the refresh token so it can no longer be used', async () => {
    const { body } = await registered();
    const out = await logout(body.refreshToken);
    expect(out.status).toBe(204);
    const res = await refresh(body.refreshToken);
    expect(res.status).toBe(401);
  });

  it('is idempotent for an unknown token', async () => {
    const res = await logout('garbage');
    expect(res.status).toBe(204);
  });
});

