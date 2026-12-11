export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** ISO 8601 start date and time. */
  date: string;
  price: number;
  seatsAvailable: number;
}

/** Filters as typed in the search form (all strings; empty ones are left out). */
export interface SearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  /** Dates as YYYY-MM-DD from the date inputs. */
  from?: string;
  to?: string;
}

/** Fields an admin can edit on an existing event (seats are changed with "add seats"). */
export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  /** ISO 8601 start date and time. */
  date: string;
  price: number;
}

export interface NewEventInput extends EventInput {
  seatsAvailable: number;
}