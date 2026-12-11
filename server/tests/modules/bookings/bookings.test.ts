import request from 'supertest';
import { createApp } from '../../../src/app';
import { BookingModel } from '../../../src/modules/bookings/booking.model';
import { EventModel } from '../../../src/modules/events/event.model';
import { createAdminWithToken, createUserWithToken } from '../../helpers/auth';
import { clearTestDb, connectTestDb, disconnectTestDb } from '../../helpers/db';

const app = createApp();
const DAY = 24 * 60 * 60 * 1000;
const inDays = (n: number) => new Date(Date.now() + n * DAY);

let alice: Awaited<ReturnType<typeof createUserWithToken>>;
let bob: Awaited<ReturnType<typeof createUserWithToken>>;
let admin: Awaited<ReturnType<typeof createAdminWithToken>>;

const seedEvent = (overrides: Record<string, unknown> = {}) =>
  EventModel.create({ code: `EV-${Math.random()}`, name: 'Rock Night', venue: 'City Arena', category: 'concert', date: inDays(10), price: 500, seatsAvailable: 10, ...overrides });

const book = (eventId: string, tickets: unknown, who: { authHeader: string } = alice) =>
  request(app).post(`/api/events/${eventId}/book`).set('Authorization', who.authHeader).send({ tickets });
const cancel = (bookingId: string, who: { authHeader: string } = alice) =>
  request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', who.authHeader);
const seatsOf = async (eventId: string) => (await EventModel.findById(eventId))!.seatsAvailable;

beforeAll(connectTestDb);
beforeEach(async () => {
  alice = await createUserWithToken('alice@example.com');
  bob = await createUserWithToken('bob@example.com');
  admin = await createAdminWithToken();
});
afterEach(clearTestDb);
afterAll(disconnectTestDb);

describe('POST /api/events/:id/book', () => {
  it('stores a confirmed booking and decreases seats by the ticket count', async () => {
    const event = await seedEvent({ price: 500, seatsAvailable: 10 });
    const res = await book(event.id, 3);
    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({ eventId: event.id, tickets: 3, pricePerTicket: 500, totalPrice: 1500, status: 'confirmed' });
    expect(new Date(res.body.booking.bookedAt).getTime()).toBeLessThanOrEqual(Date.now());
    expect(res.body.booking.event).toMatchObject({ code: event.code, name: 'Rock Night' });

    expect(await seatsOf(event.id)).toBe(7);
    const stored = await BookingModel.findOne().lean();
    expect(String(stored?.userId)).toBe(alice.user.id);
    expect(String(stored?.eventId)).toBe(event.id);
  });

  it('prices the booking at the price on the day of booking, even if the price changes later', async () => {
    const event = await seedEvent({ price: 500 });
    const { body } = await book(event.id, 1);
    await EventModel.findByIdAndUpdate(event.id, { price: 900 });
    const list = await request(app).get('/api/bookings/me').set('Authorization', alice.authHeader);
    expect(list.body.bookings[0].totalPrice).toBe(500);
    expect(body.booking.totalPrice).toBe(500);
  });

  it('avoids floating point drift in the total (33.33 x 3 = 99.99)', async () => {
    const event = await seedEvent({ price: 33.33 });
    expect((await book(event.id, 3)).body.booking.totalPrice).toBe(99.99);
  });

  it('allows booking exactly the remaining seats, then reports sold out', async () => {
    const event = await seedEvent({ seatsAvailable: 4 });
    expect((await book(event.id, 4)).status).toBe(201);
    expect(await seatsOf(event.id)).toBe(0);
    const res = await book(event.id, 1, bob);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/sold out/i);
  });

  it('requires authentication', async () => {
    const event = await seedEvent();
    expect((await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 })).status).toBe(401);
  });

  it.each([[0], [-2], [1.5], ['two'], [null], [undefined]])('rejects tickets=%p with 400 and keeps seats unchanged', async (tickets) => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const res = await book(event.id, tickets);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/validation/i);
    expect(await seatsOf(event.id)).toBe(10);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it('rejects more tickets than seats available with a clear 409 and keeps seats unchanged', async () => {
    const event = await seedEvent({ seatsAvailable: 3 });
    const res = await book(event.id, 4);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toBe('Only 3 seats are available');
    expect(await seatsOf(event.id)).toBe(3);
    expect(await BookingModel.countDocuments()).toBe(0);
  });

  it('rejects booking an event that has already started', async () => {
    const event = await seedEvent({ date: new Date(Date.now() - 60 * 1000) });
    const res = await book(event.id, 1);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already started/i);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('returns 404 for an unknown or malformed event id', async () => {
    expect((await book('64b7f0f0f0f0f0f0f0f0f0f0', 1)).status).toBe(404);
    expect((await book('not-an-id', 1)).status).toBe(404);
  });

  it('never oversells under concurrent requests', async () => {
    const event = await seedEvent({ seatsAvailable: 5 });
    const results = await Promise.all(Array.from({ length: 12 }, () => book(event.id, 1)));
    expect(results.filter((r) => r.status === 201)).toHaveLength(5);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await seatsOf(event.id)).toBe(0);
    expect(await BookingModel.countDocuments()).toBe(5);
  });
});

describe('GET /api/bookings/me', () => {
  it('requires authentication', async () => {
    expect((await request(app).get('/api/bookings/me')).status).toBe(401);
  });

  it("lists only the caller's bookings, newest first, with event details", async () => {
    const first = await seedEvent({ name: 'First' });
    const second = await seedEvent({ name: 'Second' });
    await book(first.id, 1);
    await new Promise((r) => setTimeout(r, 15));
    await book(second.id, 2);
    await book(second.id, 1, bob);

    const res = await request(app).get('/api/bookings/me').set('Authorization', alice.authHeader);
    expect(res.status).toBe(200);
    expect(res.body.bookings.map((b: { event: { name: string } }) => b.event.name)).toEqual(['Second', 'First']);
    expect(res.body.bookings).toHaveLength(2);
  });

  it('flags canCancel only for confirmed bookings on events that have not started', async () => {
    const upcoming = await seedEvent();
    const { body } = await book(upcoming.id, 1);
    await cancel(body.booking.id);
    const second = (await book((await seedEvent()).id, 1)).body.booking;

    const started = await seedEvent({ date: new Date(Date.now() - 1000) });
    await BookingModel.create({ userId: alice.user.id, eventId: started.id, tickets: 1, pricePerTicket: 500, totalPrice: 500, status: 'confirmed', bookedAt: new Date(Date.now() - DAY) });

    const res = await request(app).get('/api/bookings/me').set('Authorization', alice.authHeader);
    const byId = Object.fromEntries(res.body.bookings.map((b: { id: string; canCancel: boolean; status: string }) => [b.id, b]));
    expect(byId[body.booking.id]).toMatchObject({ status: 'cancelled', canCancel: false });
    expect(byId[second.id]).toMatchObject({ status: 'confirmed', canCancel: true });
    expect(res.body.bookings.filter((b: { canCancel: boolean }) => !b.canCancel)).toHaveLength(2);
  });

  it('returns an empty list for a user with no bookings', async () => {
    const res = await request(app).get('/api/bookings/me').set('Authorization', bob.authHeader);
    expect(res.body.bookings).toEqual([]);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('marks the booking cancelled and returns its tickets to the event', async () => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const { body } = await book(event.id, 4);
    expect(await seatsOf(event.id)).toBe(6);

    const res = await cancel(body.booking.id);
    expect(res.status).toBe(200);
    expect(res.body.booking).toMatchObject({ status: 'cancelled', canCancel: false });
    expect(res.body.booking.cancelledAt).toBeDefined();
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('requires authentication', async () => {
    const event = await seedEvent();
    const { body } = await book(event.id, 1);
    expect((await request(app).post(`/api/bookings/${body.booking.id}/cancel`)).status).toBe(401);
  });

  it("forbids cancelling someone else's booking (even for admins) and changes nothing", async () => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const { body } = await book(event.id, 2);
    for (const who of [bob, admin]) {
      const res = await cancel(body.booking.id, who);
      expect(res.status).toBe(403);
    }
    expect(await seatsOf(event.id)).toBe(8);
    expect((await BookingModel.findById(body.booking.id))?.status).toBe('confirmed');
  });

  it('cannot cancel twice and returns seats only once', async () => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const { body } = await book(event.id, 3);
    await cancel(body.booking.id);
    const again = await cancel(body.booking.id);
    expect(again.status).toBe(409);
    expect(again.body.error.message).toMatch(/already cancelled/i);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('returns seats only once when two cancel requests race', async () => {
    const event = await seedEvent({ seatsAvailable: 10 });
    const { body } = await book(event.id, 3);
    const results = await Promise.all([cancel(body.booking.id), cancel(body.booking.id), cancel(body.booking.id)]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await seatsOf(event.id)).toBe(10);
  });

  it('cannot cancel once the event has started', async () => {
    const event = await seedEvent({ date: new Date(Date.now() - 1000), seatsAvailable: 5 });
    const booking = await BookingModel.create({ userId: alice.user.id, eventId: event.id, tickets: 2, pricePerTicket: 500, totalPrice: 1000, status: 'confirmed', bookedAt: new Date(Date.now() - DAY) });
    const res = await cancel(booking.id);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already started/i);
    expect(await seatsOf(event.id)).toBe(5);
    expect((await BookingModel.findById(booking.id))?.status).toBe('confirmed');
  });

  it('returns 404 for an unknown or malformed booking id', async () => {
    expect((await cancel('64b7f0f0f0f0f0f0f0f0f0f0')).status).toBe(404);
    expect((await cancel('not-an-id')).status).toBe(404);
  });
});

describe('DELETE /api/events/:id with bookings', () => {
  it('refuses to delete an event that has bookings', async () => {
    const event = await seedEvent();
    await book(event.id, 1);
    const res = await request(app).delete(`/api/events/${event.id}`).set('Authorization', admin.authHeader);
    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/has bookings/i);
    expect(await EventModel.countDocuments()).toBe(1);
  });
});

