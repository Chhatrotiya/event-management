import request from 'supertest';
import { createApp } from '../../../src/app';
import { bookingRepository } from '../../../src/modules/bookings/booking.repository';
import { EventModel } from '../../../src/modules/events/event.model';
import { createUserWithToken } from '../../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

beforeAll(connectTestDb);
afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDb();
});
afterAll(disconnectTestDb);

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
