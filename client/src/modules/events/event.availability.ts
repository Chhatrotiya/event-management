import type { Event } from './event.types';

export type AvailabilityState = 'available' | 'sold-out' | 'started';

export interface Availability {
  state: AvailabilityState;
  canBook: boolean;
  /** Text for the booking button. */
  label: string;
}

/** Mirrors the server rules: an event is closed from its start time, or when no seats remain. */
export function getAvailability(event: Event, now: Date = new Date()): Availability {
  if (new Date(event.date).getTime() <= now.getTime()) return { state: 'started', canBook: false, label: 'Already started' };
  if (event.seatsAvailable <= 0) return { state: 'sold-out', canBook: false, label: 'Sold out' };
  return { state: 'available', canBook: true, label: 'Book tickets' };
}
