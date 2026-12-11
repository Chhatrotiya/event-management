import type { User } from '@/modules/auth/auth.types';
import type { Event } from '@/modules/events/event.types';

export const aliceUser: User = { id: 'u1', name: 'Alice', email: 'alice@example.com', role: 'user' };
export const adminUser: User = { id: 'u2', name: 'Root', email: 'root@example.com', role: 'admin' };
export const tokens = { accessToken: 'AT', refreshToken: 'RT' };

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

