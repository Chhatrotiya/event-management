import type { User } from '@/modules/auth/auth.types';
import type { Booking, EventBooking } from '@/modules/bookings/booking.types';
import type { Event } from '@/modules/events/event.types';

export const aliceUser: User = { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' };
export const adminUser: User = { id: 'u2', name: 'Root', email: 'root@example.com', role: 'admin' };

const DAY = 24 * 60 * 60 * 1000;

/** An upcoming concert with seats left; override any field per test. */
export const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  id: 'e1',
  code: 'RK-2027',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'concert',
  date: new Date(Date.now() + 30 * DAY).toISOString(),
  price: 500,
  seatsAvailable: 40,
  ...overrides,
});


/** A confirmed booking for an upcoming event that can still be cancelled. */
export const makeBooking = (overrides: Partial<Booking> = {}): Booking => ({
  id: 'b1',
  eventId: 'e1',
  tickets: 2,
  pricePerTicket: 500,
  totalPrice: 1000,
  status: 'confirmed',
  bookedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  cancelledAt: null,
  canCancel: true,
  event: { id: 'e1', code: 'RK-2027', name: 'Rock Night', venue: 'City Arena', category: 'concert', date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() },
  ...overrides,
});

/** A confirmed booking as the admin sees it on the event details page (with the booking user). */
export const makeEventBooking = (overrides: Partial<EventBooking> = {}): EventBooking => ({
  id: 'b1',
  tickets: 2,
  pricePerTicket: 500,
  totalPrice: 1000,
  status: 'confirmed',
  bookedAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  cancelledAt: null,
  user: { id: 'u1', name: 'Alice Johnson', email: 'alice@example.com' },
  ...overrides,
});
