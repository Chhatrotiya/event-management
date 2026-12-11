import express from 'express';
import request from 'supertest';
import { createApp } from '../src/app';
import { errorHandler } from '../src/common/middleware/error-handler';
import { bookingRepository } from '../src/modules/bookings/booking.repository';
import { EventModel } from '../src/modules/events/event.model';
import { createUserWithToken } from './helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from './helpers/db';

beforeAll(connectTestDb);
afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDb();
});
afterAll(disconnectTestDb);

describe('error handler', () => {
  it('hides internals of unexpected errors behind a generic 500', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = express();
    app.get('/boom', () => {
      throw new Error('secret db password leaked');
    });
    app.use(errorHandler);

    const res = await request(app).get('/boom');
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: { message: 'Internal server error' } });
    expect(JSON.stringify(res.body)).not.toContain('secret');
  });
});

describe('booking failure recovery', () => {
  it('gives the seats back if the booking record cannot be saved', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { authHeader } = await createUserWithToken('user');
    const event = await EventModel.create({ code: 'R1', name: 'E', venue: 'V', category: 'concert', date: new Date(Date.now() + 86_400_000), price: 10, seatsAvailable: 5 });
    jest.spyOn(bookingRepository, 'create').mockRejectedValueOnce(new Error('db down'));

    const res = await request(createApp()).post(`/api/events/${event.id}/book`).set('Authorization', authHeader).send({ tickets: 2 });
    expect(res.status).toBe(500);
    expect((await EventModel.findById(event.id))?.seatsAvailable).toBe(5);
  });
});

describe('simultaneous registration', () => {
  it('lets exactly one of two parallel sign-ups with the same email succeed', async () => {
    const app = createApp();
    const body = { name: 'Race', email: 'race@example.com', password: 'Passw0rd!' };
    const results = await Promise.all([request(app).post('/api/auth/register').send(body), request(app).post('/api/auth/register').send(body)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });
});
