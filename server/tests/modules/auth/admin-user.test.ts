import request from 'supertest';
import { createApp } from '../../../src/app';
import { RefreshTokenModel } from '../../../src/modules/auth/refresh-token.model';
import { UserModel } from '../../../src/modules/users/user.model';
import { EventModel } from '../../../src/modules/events/event.model';
import { CSRF, cookieHeader, tokensOf } from '../../helpers/cookies';
import { createAdminWithToken, createUserWithToken } from '../../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

const app = createApp();
const login = (email: string, password: string) => request(app).post('/api/auth/login').send({ email, password });
const refresh = (refreshToken: string) => request(app).post('/api/auth/refresh').set('Cookie', cookieHeader({ refreshToken })).set(CSRF);

beforeAll(connectTestDb);
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('the admin is a normal database user', () => {
  it('logs in through the same endpoint as everyone else and gets role admin', async () => {
    const admin = await createAdminWithToken('boss@example.com', 'Boss-Pass-1');
    const res = await login('BOSS@example.com', 'Boss-Pass-1');
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: admin.user.id, name: 'Test admin', email: 'boss@example.com', role: 'admin' });
    expect(tokensOf(res).accessToken).toEqual(expect.any(String));
  });

  it('rejects a wrong password with the same 401 as an unknown email', async () => {
    await createAdminWithToken('boss@example.com', 'Boss-Pass-1');
    const wrong = await login('boss@example.com', 'nope-nope-1');
    const unknown = await login('ghost@example.com', 'Boss-Pass-1');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it('is returned by /me and can use admin-only routes', async () => {
    await createAdminWithToken('boss@example.com', 'Boss-Pass-1');
    const { accessToken } = tokensOf(await login('boss@example.com', 'Boss-Pass-1'));
    const me = await request(app).get('/api/auth/me').set('Cookie', cookieHeader({ accessToken }));
    expect(me.body.user).toMatchObject({ email: 'boss@example.com', role: 'admin' });
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ code: 'A-1', name: 'Gala', venue: 'Hall', category: 'other', date: new Date(Date.now() + 864e5).toISOString(), price: 10, seatsAvailable: 5 });
    expect(created.status).toBe(201);
  });

  it('keeps the admin role when its refresh token is rotated', async () => {
    await createAdminWithToken('boss@example.com', 'Boss-Pass-1');
    const first = tokensOf(await login('boss@example.com', 'Boss-Pass-1'));
    const rotated = await refresh(first.refreshToken);
    expect(rotated.status).toBe(204);
    const next = tokensOf(rotated);
    const forbiddenForUsers = await request(app).post('/api/events').set('Authorization', `Bearer ${next.accessToken}`).send({});
    expect(forbiddenForUsers.status).toBe(400); // validation error, not 403: the role is still admin
    expect(await RefreshTokenModel.countDocuments()).toBe(2);
  });

  it('is gone from /me and refresh once the user row is deleted', async () => {
    const admin = await createAdminWithToken('boss@example.com', 'Boss-Pass-1');
    const tokens = tokensOf(await login('boss@example.com', 'Boss-Pass-1'));
    await UserModel.deleteOne({ _id: admin.user._id });
    expect((await refresh(tokens.refreshToken)).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set('Authorization', admin.authHeader)).status).toBe(401);
  });

  it('picks up a role change the next time the token is refreshed', async () => {
    const admin = await createAdminWithToken('boss@example.com', 'Boss-Pass-1');
    const tokens = tokensOf(await login('boss@example.com', 'Boss-Pass-1'));
    await UserModel.updateOne({ _id: admin.user._id }, { role: 'user' });
    const next = tokensOf(await refresh(tokens.refreshToken));
    const res = await request(app).post('/api/events').set('Authorization', `Bearer ${next.accessToken}`).send({});
    expect(res.status).toBe(403);
  });

  it('can never be created through the public register endpoint', async () => {
    const res = await request(app).post('/api/auth/register').send({ name: 'Mallory', email: 'mallory@example.com', password: 'Passw0rd!', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
  });

  it('cannot have its email registered by someone else', async () => {
    await createAdminWithToken('boss@example.com');
    const res = await request(app).post('/api/auth/register').send({ name: 'Mallory', email: 'Boss@Example.com', password: 'Passw0rd!' });
    expect(res.status).toBe(409);
  });
});

describe('the admin can book tickets and see their bookings', () => {
  const seedEvent = () =>
    EventModel.create({ code: 'EV-1', name: 'Rock Night', venue: 'City Arena', category: 'concert', date: new Date(Date.now() + 864e5), price: 500, seatsAvailable: 10 });

  it('books, lists and cancels its own booking', async () => {
    const admin = await createAdminWithToken();
    const event = await seedEvent();

    const booked = await request(app).post(`/api/events/${event.id}/book`).set('Authorization', admin.authHeader).send({ tickets: 2 });
    expect(booked.status).toBe(201);
    expect(booked.body.booking).toMatchObject({ tickets: 2, totalPrice: 1000, status: 'confirmed' });

    const mine = await request(app).get('/api/bookings/me').set('Authorization', admin.authHeader);
    expect(mine.status).toBe(200);
    expect(mine.body.bookings).toHaveLength(1);

    const cancelled = await request(app).post(`/api/bookings/${booked.body.booking.id}/cancel`).set('Authorization', admin.authHeader);
    expect(cancelled.status).toBe(200);
    expect((await EventModel.findById(event.id))!.seatsAvailable).toBe(10);
  });

  it("only sees its own bookings, never other people's", async () => {
    const admin = await createAdminWithToken();
    const alice = await createUserWithToken('alice@example.com');
    const event = await seedEvent();
    await request(app).post(`/api/events/${event.id}/book`).set('Authorization', alice.authHeader).send({ tickets: 1 });

    const mine = await request(app).get('/api/bookings/me').set('Authorization', admin.authHeader);
    expect(mine.body.bookings).toEqual([]);
  });
});
