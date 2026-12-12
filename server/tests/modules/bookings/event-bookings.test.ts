import request from 'supertest';
import { createApp } from '../../../src/app';
import { BookingModel } from '../../../src/modules/bookings/booking.model';
import { EventModel } from '../../../src/modules/events/event.model';
import { createAdminWithToken, createUserWithToken } from '../../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

const app = createApp();
const DAY = 24 * 60 * 60 * 1000;

let alice: Awaited<ReturnType<typeof createUserWithToken>>;
let bob: Awaited<ReturnType<typeof createUserWithToken>>;
let admin: Awaited<ReturnType<typeof createAdminWithToken>>;

const seedEvent = (overrides: Record<string, unknown> = {}) =>
  EventModel.create({ code: `EV-${Math.random()}`, name: 'Rock Night', venue: 'City Arena', category: 'concert', date: new Date(Date.now() + 10 * DAY), price: 500, seatsAvailable: 10, ...overrides });

const seedBooking = (userId: string, eventId: string, overrides: Record<string, unknown> = {}) =>
  BookingModel.create({ userId, eventId, tickets: 2, pricePerTicket: 500, totalPrice: 1000, ...overrides });

const list = (eventId: string, who: { authHeader: string } = admin) =>
  request(app).get(`/api/events/${eventId}/bookings`).set('Authorization', who.authHeader);

beforeAll(connectTestDb);
beforeEach(async () => {
  alice = await createUserWithToken('alice@example.com');
  bob = await createUserWithToken('bob@example.com');
  admin = await createAdminWithToken();
});
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('GET /api/events/:id/bookings (admin)', () => {
  it('lists every booking for the event with the user who made it, newest first', async () => {
    const event = await seedEvent();
    await seedBooking(alice.user.id, event.id, { bookedAt: new Date(Date.now() - 2 * DAY) });
    await seedBooking(bob.user.id, event.id, { tickets: 1, totalPrice: 500, bookedAt: new Date(Date.now() - DAY) });

    const res = await list(event.id);
    expect(res.status).toBe(200);
    expect(res.body.event).toMatchObject({ id: event.id, code: event.code, name: 'Rock Night' });
    expect(res.body.bookings.map((b: { user: { email: string } }) => b.user.email)).toEqual(['bob@example.com', 'alice@example.com']);
    expect(res.body.bookings[1]).toMatchObject({
      tickets: 2,
      pricePerTicket: 500,
      totalPrice: 1000,
      status: 'confirmed',
      user: { id: alice.user.id, name: 'Test user', email: 'alice@example.com' },
    });
    expect(res.body.bookings[1].user.passwordHash).toBeUndefined();
  });

  it('only includes bookings of the requested event', async () => {
    const event = await seedEvent();
    const other = await seedEvent({ name: 'Other' });
    await seedBooking(alice.user.id, other.id);
    expect((await list(event.id)).body.bookings).toEqual([]);
  });

  it('summarises bookings: confirmed tickets and revenue ignore cancelled bookings', async () => {
    const event = await seedEvent();
    await seedBooking(alice.user.id, event.id, { tickets: 2, totalPrice: 1000 });
    await seedBooking(bob.user.id, event.id, { tickets: 3, totalPrice: 1500 });
    await seedBooking(bob.user.id, event.id, { tickets: 4, totalPrice: 2000, status: 'cancelled', cancelledAt: new Date() });

    const { summary } = (await list(event.id)).body;
    expect(summary).toEqual({ totalBookings: 3, confirmedBookings: 2, cancelledBookings: 1, ticketsSold: 5, revenue: 2500 });
  });

  it('returns an empty list and zero summary when nobody has booked', async () => {
    const event = await seedEvent();
    const res = await list(event.id);
    expect(res.body.bookings).toEqual([]);
    expect(res.body.summary).toEqual({ totalBookings: 0, confirmedBookings: 0, cancelledBookings: 0, ticketsSold: 0, revenue: 0 });
  });

  it('is admin-only: 403 for users, 401 without a token', async () => {
    const event = await seedEvent();
    expect((await list(event.id, alice)).status).toBe(403);
    expect((await request(app).get(`/api/events/${event.id}/bookings`)).status).toBe(401);
  });

  it('returns 404 for an unknown or malformed event id', async () => {
    expect((await list('64b7f0f0f0f0f0f0f0f0f0f0')).status).toBe(404);
    expect((await list('nope')).status).toBe(404);
  });
});
