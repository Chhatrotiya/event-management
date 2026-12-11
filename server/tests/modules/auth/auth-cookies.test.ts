import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../../src/app';
import { config } from '../../../src/common/config';
import { RefreshTokenModel } from '../../../src/modules/auth/refresh-token.model';
import { asBrowser, CSRF, cookieHeader, cookieLine, setCookieLines, tokensOf } from '../../helpers/cookies';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

const app = createApp();
const user = { name: 'Asha Rao', email: 'asha@example.com', password: 'Passw0rd!' };
const register = () => request(app).post('/api/auth/register').send(user);
const login = () => request(app).post('/api/auth/login').send({ email: user.email, password: user.password });

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('tokens are delivered in httpOnly cookies, never in the response body', () => {
  it.each([
    ['register', () => register()],
    ['login', async () => (await register(), login())],
  ])('%s sets both cookies and returns only the user', async (_name, run) => {
    const res = await run();
    expect(res.body.accessToken).toBeUndefined();
    expect(res.body.refreshToken).toBeUndefined();
    expect(Object.keys(res.body)).toEqual(['user']);
    expect(tokensOf(res).accessToken).toEqual(expect.any(String));
    expect(tokensOf(res).refreshToken).toEqual(expect.any(String));
  });

  it('marks both cookies HttpOnly and SameSite=Strict', async () => {
    const res = await register();
    for (const name of ['access_token', 'refresh_token']) {
      const line = cookieLine(res, name)!;
      expect(line).toMatch(/HttpOnly/i);
      expect(line).toMatch(/SameSite=Strict/i);
      expect(line).not.toMatch(/Secure/i); // test env is not production
    }
  });

  it('adds Secure in production', async () => {
    const original = config.env;
    config.env = 'production';
    try {
      const res = await register();
      expect(cookieLine(res, 'access_token')).toMatch(/Secure/i);
      expect(cookieLine(res, 'refresh_token')).toMatch(/Secure/i);
    } finally {
      config.env = original;
    }
  });

  it('lives as long as the tokens: 2 hours and 7 days', async () => {
    const res = await register();
    const maxAge = (name: string) => Number(/Max-Age=(\d+)/i.exec(cookieLine(res, name)!)![1]);
    expect(maxAge('access_token')).toBeGreaterThan(2 * 3600 - 5);
    expect(maxAge('access_token')).toBeLessThanOrEqual(2 * 3600);
    expect(maxAge('refresh_token')).toBeGreaterThan(7 * 86400 - 5);
    expect(maxAge('refresh_token')).toBeLessThanOrEqual(7 * 86400);
  });

  it('only sends the refresh cookie to the auth endpoints', async () => {
    const res = await register();
    expect(cookieLine(res, 'refresh_token')).toMatch(/Path=\/api\/auth/i);
    expect(cookieLine(res, 'access_token')).toMatch(/Path=\/api(;|$)/i);
  });

  it('holds real JWTs of the right type', async () => {
    const t = tokensOf(await register());
    expect((jwt.decode(t.accessToken) as { type: string }).type).toBe('access');
    expect((jwt.decode(t.refreshToken) as { type: string }).type).toBe('refresh');
  });
});

describe('authenticating with the access cookie', () => {
  it('lets GET requests through with just the cookie', async () => {
    const t = tokensOf(await register());
    const res = await asBrowser(app, t).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(user.email);
  });

  it('rejects a garbage or expired cookie with 401', async () => {
    const t = tokensOf(await register());
    expect((await request(app).get('/api/auth/me').set('Cookie', 'access_token=garbage')).status).toBe(401);
    const expired = jwt.sign({ sub: 'x', role: 'user', type: 'access' }, 'test-access-secret', { expiresIn: -10 });
    expect((await request(app).get('/api/auth/me').set('Cookie', `access_token=${expired}`)).status).toBe(401);
    // A refresh token must not work as the access cookie.
    expect((await request(app).get('/api/auth/me').set('Cookie', cookieHeader({ accessToken: t.refreshToken }))).status).toBe(401);
  });

  it('still accepts a Bearer header (non-browser clients) without the CSRF header', async () => {
    const t = tokensOf(await register());
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${t.accessToken}`);
    expect(res.status).toBe(200);
  });
});

describe('CSRF protection for cookie-authenticated writes', () => {
  const book = (t: ReturnType<typeof tokensOf>, withHeader: boolean) => {
    const req = request(app).post('/api/events/64b000000000000000000001/book').set('Cookie', cookieHeader(t)).send({ tickets: 1 });
    return withHeader ? req.set(CSRF) : req;
  };

  it('rejects a cookie-authenticated POST without the X-Requested-With header (403)', async () => {
    const t = tokensOf(await register());
    const res = await book(t, false);
    expect(res.status).toBe(403);
  });

  it('accepts it with the header (reaches the handler, 404 for the unknown event)', async () => {
    const t = tokensOf(await register());
    expect((await book(t, true)).status).toBe(404);
  });

  it('does not require the header for Bearer-authenticated writes', async () => {
    const t = tokensOf(await register());
    const res = await request(app)
      .post('/api/events/64b000000000000000000001/book')
      .set('Authorization', `Bearer ${t.accessToken}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(404);
  });

  it('protects refresh and logout the same way', async () => {
    const t = tokensOf(await register());
    expect((await request(app).post('/api/auth/refresh').set('Cookie', cookieHeader(t))).status).toBe(403);
    expect((await request(app).post('/api/auth/logout').set('Cookie', cookieHeader(t))).status).toBe(403);
    // Nothing was revoked by the rejected requests.
    expect(await RefreshTokenModel.countDocuments({ revokedAt: null })).toBe(1);
  });
});

describe('POST /api/auth/refresh with the cookie', () => {
  it('rotates: sets new cookies, returns 204, and the old refresh token stops working', async () => {
    const first = tokensOf(await register());
    const res = await asBrowser(app, first).post('/api/auth/refresh');
    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    const second = tokensOf(res);
    expect(second.refreshToken).toBeDefined();
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect((await asBrowser(app, second).get('/api/auth/me')).status).toBe(200);
    expect((await asBrowser(app, first).post('/api/auth/refresh')).status).toBe(401);
  });

  it('works with only the refresh cookie (the access cookie has expired)', async () => {
    const first = tokensOf(await register());
    const res = await asBrowser(app, { refreshToken: first.refreshToken }).post('/api/auth/refresh');
    expect(res.status).toBe(204);
  });

  it('returns 401 without a refresh cookie and ignores a refresh token in the body', async () => {
    const t = tokensOf(await register());
    expect((await request(app).post('/api/auth/refresh').set(CSRF)).status).toBe(401);
    const res = await request(app).post('/api/auth/refresh').set(CSRF).send({ refreshToken: t.refreshToken });
    expect(res.status).toBe(401);
  });

  it('clears the cookies when the refresh fails, so the browser stops sending them', async () => {
    const res = await request(app).post('/api/auth/refresh').set(CSRF).set('Cookie', 'refresh_token=garbage');
    expect(res.status).toBe(401);
    expect(cookieLine(res, 'refresh_token')).toMatch(/(Max-Age=0|Expires=Thu, 01 Jan 1970)/i);
  });
});

describe('POST /api/auth/logout with the cookie', () => {
  it('revokes the refresh token and clears both cookies', async () => {
    const t = tokensOf(await register());
    const res = await asBrowser(app, t).post('/api/auth/logout');
    expect(res.status).toBe(204);
    for (const name of ['access_token', 'refresh_token']) {
      expect(cookieLine(res, name)).toMatch(/(Max-Age=0|Expires=Thu, 01 Jan 1970)/i);
    }
    expect((await asBrowser(app, t).post('/api/auth/refresh')).status).toBe(401);
  });

  it('is idempotent without any cookie', async () => {
    const res = await request(app).post('/api/auth/logout').set(CSRF);
    expect(res.status).toBe(204);
    expect(setCookieLines(res).length).toBeGreaterThan(0);
  });
});

describe('CORS with credentials', () => {
  it('allows credentialed requests from the configured origin only', async () => {
    const res = await request(app).get('/api/health').set('Origin', config.corsOrigin);
    expect(res.headers['access-control-allow-origin']).toBe(config.corsOrigin);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
    const other = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).not.toBe('https://evil.example');
  });
});
