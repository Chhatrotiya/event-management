import { isValidObjectId } from 'mongoose';
import { ConflictError, NotFoundError } from '../../common/errors';
import { bookingRepository } from '../bookings/booking.repository';
import { EventDocument } from './event.model';
import { eventRepository } from './event.repository';
import { CreateEventInput, SearchEventsQuery, UpdateEventInput } from './event.validation';

export interface PublicEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  date: string;
  price: number;
  seatsAvailable: number;
}

export const toPublicEvent = (e: EventDocument): PublicEvent => ({
  id: e.id,
  code: e.code,
  name: e.name,
  venue: e.venue,
  category: e.category,
  date: e.date.toISOString(),
  price: e.price,
  seatsAvailable: e.seatsAvailable,
});

const isDuplicateKey = (err: unknown) => (err as { code?: number }).code === 11000;
const duplicateCode = (code: string) => new ConflictError(`Event code ${code} already exists`);
const notFound = () => new NotFoundError('Event not found');

export const eventService = {
  async create(input: CreateEventInput): Promise<PublicEvent> {
    try {
      return toPublicEvent(await eventRepository.create(input));
    } catch (err) {
      // The unique index is the source of truth; it also covers concurrent creates.
      if (isDuplicateKey(err)) throw duplicateCode(input.code.toUpperCase());
      throw err;
    }
  },

  async list(filters: SearchEventsQuery = {}): Promise<PublicEvent[]> {
    return (await eventRepository.findUpcoming(filters)).map(toPublicEvent);
  },

  async update(id: string, input: UpdateEventInput): Promise<PublicEvent> {
    try {
      const event = await eventRepository.update(id, input);
      if (!event) throw notFound();
      return toPublicEvent(event);
    } catch (err) {
      if (isDuplicateKey(err)) throw duplicateCode(input.code?.toUpperCase() ?? 'provided');
      throw err;
    }
  },

  async remove(id: string): Promise<void> {
    if (!isValidObjectId(id)) throw notFound();
    // Deleting would orphan users' bookings, so events with any booking are kept.
    if (await bookingRepository.existsForEvent(id)) throw new ConflictError('Event has bookings and cannot be deleted');
    if (!(await eventRepository.delete(id))) throw notFound();
  },

  async addSeats(id: string, seats: number): Promise<PublicEvent> {
    const event = await eventRepository.addSeats(id, seats);
    if (!event) throw notFound();
    return toPublicEvent(event);
  },
};


