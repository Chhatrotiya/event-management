import type { FieldErrors } from '@/modules/auth/auth.validation';

export interface EventFormValues {
  code: string;
  name: string;
  venue: string;
  category: string;
  /** Value of a datetime-local input (YYYY-MM-DDTHH:mm, local time). */
  date: string;
  price: string;
  seatsAvailable: string;
}

const isWholeNumberAtLeast = (raw: string, min: number) => raw.trim() !== '' && Number.isInteger(Number(raw)) && Number(raw) >= min;

/** Client-side checks that mirror the server rules; `requireSeats` is only for creating events. */
export function validateEventForm(values: EventFormValues, { requireSeats }: { requireSeats: boolean }, now = new Date()): FieldErrors {
  const errors: FieldErrors = {};
  if (!values.code.trim()) errors.code = 'Event code is required';
  if (!values.name.trim()) errors.name = 'Name is required';
  if (!values.venue.trim()) errors.venue = 'Venue is required';

  if (!values.date) errors.date = 'Date and time is required';
  else if (new Date(values.date).getTime() <= now.getTime()) errors.date = 'Date must be in the future';

  if (values.price.trim() === '' || Number.isNaN(Number(values.price)) || Number(values.price) < 0) {
    errors.price = 'Price must be a number of 0 or more';
  }
  if (requireSeats && !isWholeNumberAtLeast(values.seatsAvailable, 0)) {
    errors.seatsAvailable = 'Seats must be a whole number of 0 or more';
  }
  return errors;
}

/** Converts an ISO timestamp to the local "YYYY-MM-DDTHH:mm" a datetime-local input expects. */
export function toDateTimeLocal(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}