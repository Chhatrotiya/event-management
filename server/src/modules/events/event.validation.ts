import { z } from 'zod';
import { EVENT_CATEGORIES } from './event.model';

/** An event can only be scheduled for a moment that has not passed yet. */
const futureDate = z.coerce.date({ error: 'A valid date and time is required' }).refine((d) => d.getTime() > Date.now(), {
  message: 'Date must be in the future',
});

const eventFields = {
  code: z.string().trim().min(1, 'Event code is required').max(30),
  name: z.string().trim().min(1, 'Name is required').max(150),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.enum(EVENT_CATEGORIES),
  date: futureDate,
  price: z.number({ error: 'Price must be a number' }).min(0, 'Price cannot be negative'),
};

export const createEventSchema = z.object({
  ...eventFields,
  seatsAvailable: z.number({ error: 'Seats must be a number' }).int('Seats must be a whole number').min(0),
});

/** Partial update. Seats are deliberately excluded: use the add-seats endpoint. */
export const updateEventSchema = z.object(eventFields).partial();

export const addSeatsSchema = z.object({
  seats: z.number({ error: 'Seats must be a number' }).int('Seats must be a whole number').min(1, 'Seats must be at least 1'),
});

/** Query-string filters; numbers and dates arrive as strings and are coerced. */
export const searchQuerySchema = z.object({
  name: z.string().trim().min(1).optional(),
  venue: z.string().trim().min(1).optional(),
  category: z.enum(EVENT_CATEGORIES).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchQuerySchema>;
