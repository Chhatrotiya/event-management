import request from 'supertest';
import { createApp } from '../../../src/app';
import { EventModel } from '../../../src/modules/events/event.model';
import { createUserWithToken } from '../../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

const app = createApp();
const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY).toISOString();

const validEvent = {
  code: 'RK-2027',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  date: inDays(30),
  price: 499.5,
  seatsAvailable: 100,
};

let admin: string;
let user: string;

/** Inserts an event directly (bypassing the API, so past dates are possible). */
const seedEvent = (overrides: Record<string, unknown> = {}) =>
  EventModel.create({ ...validEvent, date: new Date(validEvent.date), ...overrides });

beforeAll(connectTestDb);
beforeEach(async () => {
  admin = (await createUserWithToken('admin')).authHeader;
  user = (await createUserWithToken('user')).authHeader;
});
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('POST /api/events', () => {
  it('lets an admin create an event', async () => {
    const res = await request(app).post('/api/events').set('Authorization', admin).send(validEvent);
    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({ code: 'RK-2027', name: 'Rock Night', venue: 'City Arena', category: 'concert', price: 499.5, seatsAvailable: 100 });
    expect(res.body.event.id).toBeDefined();
  });

  it('normalises the event code to upper case', async () => {
    const res = await request(app).post('/api/events').set('Authorization', admin).send({ ...validEvent, code: ' rk-2027 ' });
    expect(res.body.event.code).toBe('RK-2027');
  });

  it('rejects unauthenticated requests with 401 and non-admins with 403', async () => {
    expect((await request(app).post('/api/events').send(validEvent)).status).toBe(401);
    expect((await request(app).post('/api/events').set('Authorization', user).send(validEvent)).status).toBe(403);
    expect(await EventModel.countDocuments()).toBe(0);
  });

  it('rejects a duplicate event code with a clear 409 (case-insensitive)', async () => {
    await request(app).post('/api/events').set('Authorization', admin).send(validEvent);
    const res = await request(app).post('/api/events').set('Authorization', admin).send({ ...validEvent, code: 'rk-2027', name: 'Other' });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Event code RK-2027 already exists');
  });

  it.each([
    ['missing name', { name: '' }],
    ['missing venue', { venue: '' }],
    ['unknown category', { category: 'circus-act' }],
    ['negative price', { price: -1 }],
    ['non-numeric price', { price: 'free' }],
    ['fractional seats', { seatsAvailable: 10.5 }],
    ['negative seats', { seatsAvailable: -3 }],
    ['invalid date', { date: 'not-a-date' }],
    ['date in the past', { date: inDays(-1) }],
  ])('rejects %s with 400', async (_label, override) => {
    const res = await request(app).post('/api/events').set('Authorization', admin).send({ ...validEvent, ...override });
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/validation/i);
  });
});

describe('GET /api/events', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/events')).status).toBe(401);
  });

  it('lists only upcoming events, soonest first, including sold-out ones', async () => {
    await seedEvent({ code: 'LATER', date: new Date(inDays(20)) });
    await seedEvent({ code: 'SOON', date: new Date(inDays(2)) });
    await seedEvent({ code: 'SOLD', date: new Date(inDays(5)), seatsAvailable: 0 });
    await seedEvent({ code: 'PAST', date: new Date(inDays(-3)) });

    const res = await request(app).get('/api/events').set('Authorization', user);
    expect(res.status).toBe(200);
    expect(res.body.events.map((e: { code: string }) => e.code)).toEqual(['SOON', 'SOLD', 'LATER']);
  });

  it('returns an empty list when nothing is upcoming', async () => {
    const res = await request(app).get('/api/events').set('Authorization', user);
    expect(res.body.events).toEqual([]);
  });
});

describe('GET /api/events/search', () => {
  beforeEach(async () => {
    await seedEvent({ code: 'A', name: 'Rock Night', venue: 'City Arena', category: 'concert', price: 500, date: new Date(inDays(10)) });
    await seedEvent({ code: 'B', name: 'Tech Summit', venue: 'Expo Centre', category: 'conference', price: 1500, date: new Date(inDays(20)) });
    await seedEvent({ code: 'C', name: 'Derby Day', venue: 'City Stadium', category: 'sports', price: 250, date: new Date(inDays(40)) });
    await seedEvent({ code: 'OLD', name: 'Rock Past', date: new Date(inDays(-5)) });
  });

  const search = async (query: Record<string, string>) => {
    const res = await request(app).get('/api/events/search').set('Authorization', user).query(query);
    return { status: res.status, codes: (res.body.events ?? []).map((e: { code: string }) => e.code), body: res.body };
  };

  it('requires authentication', async () => {
    expect((await request(app).get('/api/events/search')).status).toBe(401);
  });

  it('searches by name, case-insensitive and partial', async () => {
    expect((await search({ name: 'rock' })).codes).toEqual(['A']);
  });

  it('searches by venue (partial)', async () => {
    expect((await search({ venue: 'city' })).codes).toEqual(['A', 'C']);
  });

  it('filters by category', async () => {
    expect((await search({ category: 'conference' })).codes).toEqual(['B']);
  });

  it('filters by price range (inclusive)', async () => {
    expect((await search({ minPrice: '300', maxPrice: '1500' })).codes).toEqual(['A', 'B']);
  });

  it('filters by date range', async () => {
    expect((await search({ from: inDays(15), to: inDays(45) })).codes).toEqual(['B', 'C']);
  });

  it('combines filters with AND', async () => {
    expect((await search({ venue: 'city', maxPrice: '300' })).codes).toEqual(['C']);
  });

  it('never returns past events and treats regex characters literally', async () => {
    expect((await search({})).codes).not.toContain('OLD');
    expect((await search({ name: '.*' })).codes).toEqual([]);
  });

  it('rejects invalid filters with 400', async () => {
    expect((await search({ minPrice: 'abc' })).status).toBe(400);
    expect((await search({ category: 'nope' })).status).toBe(400);
    expect((await search({ from: 'yesterday-ish' })).status).toBe(400);
  });
});

describe('PUT /api/events/:id', () => {
  it('lets an admin update event details', async () => {
    const event = await seedEvent();
    const res = await request(app).put(`/api/events/${event.id}`).set('Authorization', admin).send({ name: 'Rock Night Reloaded', price: 600 });
    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ name: 'Rock Night Reloaded', price: 600, venue: 'City Arena' });
  });

  it('cannot change seats directly (add-seats is the way)', async () => {
    const event = await seedEvent();
    await request(app).put(`/api/events/${event.id}`).set('Authorization', admin).send({ seatsAvailable: 5 });
    expect((await EventModel.findById(event.id))?.seatsAvailable).toBe(100);
  });

  it('rejects changing the code to one that already exists with 409', async () => {
    await seedEvent({ code: 'TAKEN' });
    const event = await seedEvent({ code: 'MINE' });
    const res = await request(app).put(`/api/events/${event.id}`).set('Authorization', admin).send({ code: 'taken' });
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already exists/i);
  });

  it('allows keeping the same code on the same event', async () => {
    const event = await seedEvent({ code: 'MINE' });
    const res = await request(app).put(`/api/events/${event.id}`).set('Authorization', admin).send({ code: 'mine', name: 'Renamed' });
    expect(res.status).toBe(200);
  });

  it('returns 404 for unknown or malformed ids, 400 for invalid data, 403 for non-admins', async () => {
    const event = await seedEvent();
    expect((await request(app).put('/api/events/64b7f0f0f0f0f0f0f0f0f0f0').set('Authorization', admin).send({ name: 'x' })).status).toBe(404);
    expect((await request(app).put('/api/events/not-an-id').set('Authorization', admin).send({ name: 'x' })).status).toBe(404);
    expect((await request(app).put(`/api/events/${event.id}`).set('Authorization', admin).send({ price: -5 })).status).toBe(400);
    expect((await request(app).put(`/api/events/${event.id}`).set('Authorization', user).send({ name: 'x' })).status).toBe(403);
  });
});

describe('DELETE /api/events/:id', () => {
  it('lets an admin delete an event', async () => {
    const event = await seedEvent();
    const res = await request(app).delete(`/api/events/${event.id}`).set('Authorization', admin);
    expect(res.status).toBe(204);
    expect(await EventModel.countDocuments()).toBe(0);
  });

  it('returns 404 for an unknown event and 403 for non-admins', async () => {
    const event = await seedEvent();
    expect((await request(app).delete('/api/events/64b7f0f0f0f0f0f0f0f0f0f0').set('Authorization', admin)).status).toBe(404);
    expect((await request(app).delete(`/api/events/${event.id}`).set('Authorization', user)).status).toBe(403);
    expect(await EventModel.countDocuments()).toBe(1);
  });
});

describe('POST /api/events/:id/add-seats', () => {
  it('lets an admin add seats', async () => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set('Authorization', admin).send({ seats: 50 });
    expect(res.status).toBe(200);
    expect(res.body.event.seatsAvailable).toBe(60);
  });

  it.each([[0], [-5], [2.5], ['ten'], [undefined]])('rejects seats=%p with 400 and leaves seats unchanged', async (seats) => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const res = await request(app).post(`/api/events/${event.id}/add-seats`).set('Authorization', admin).send({ seats });
    expect(res.status).toBe(400);
    expect((await EventModel.findById(event.id))?.seatsAvailable).toBe(10);
  });

  it('returns 404 for an unknown event and 403 for non-admins', async () => {
    const event = await seedEvent();
    expect((await request(app).post('/api/events/64b7f0f0f0f0f0f0f0f0f0f0/add-seats').set('Authorization', admin).send({ seats: 5 })).status).toBe(404);
    expect((await request(app).post(`/api/events/${event.id}/add-seats`).set('Authorization', user).send({ seats: 5 })).status).toBe(403);
  });
});

