import { useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react';
import { Button } from '@/common/components/Button';
import { Modal } from '@/common/components/Modal';
import { TextField } from '@/common/components/TextField';
import { errorMessage } from '@/common/utils/errors';
import { formatDateTime, formatPrice } from '@/common/utils/format';
import type { Event } from '@/modules/events/event.types';
import { bookTickets } from './booking.api';
import type { Booking } from './booking.types';

interface BookDialogProps {
  event: Event;
  onClose: () => void;
  onBooked: (booking: Booking) => void;
  /** Called when the server rejects the booking (e.g. seats changed), so the caller can refresh. */
  onError?: (error: unknown) => void;
}

/** Returns an error message for an invalid ticket count, or undefined when it is fine. */
function validateTickets(raw: string, seatsAvailable: number): string | undefined {
  const count = Number(raw);
  if (raw.trim() === '' || !Number.isInteger(count) || count < 1) return 'Enter a whole number of tickets (at least 1)';
  if (count > seatsAvailable) return `Only ${seatsAvailable} seats are available`;
  return undefined;
}

export function BookDialog({ event, onClose, onBooked, onError }: BookDialogProps) {
  const [tickets, setTickets] = useState('1');
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const count = Number(tickets);
  const validCount = Number.isInteger(count) && count >= 1;
  // Rounded to cents, the same way the server computes the total.
  const total = Math.round(event.price * (validCount ? count : 1) * 100) / 100;

  /** Keeps only digits and never lets the count pass the seats left (typing more stops at the limit). */
  const changeTickets = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = e.target.value.replace(/\D/g, '');
    const overLimit = digits !== '' && (digits.length > String(event.seatsAvailable).length || Number(digits) > event.seatsAvailable);
    setTickets(overLimit ? String(event.seatsAvailable) : digits);
    setFieldError(overLimit ? `Only ${event.seatsAvailable} seats are available` : undefined);
  };
  // Number inputs also accept e, +, - and . ; none of them make sense for a ticket count.
  const blockNonDigits = (e: KeyboardEvent<HTMLInputElement>) => {
    if (['e', 'E', '+', '-', '.', ','].includes(e.key)) e.preventDefault();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validateTickets(tickets, event.seatsAvailable);
    setFieldError(problem);
    setServerError('');
    if (problem) return;

    setSubmitting(true);
    try {
      onBooked(await bookTickets(event.id, count));
    } catch (err) {
      setServerError(errorMessage(err));
      setSubmitting(false);
      onError?.(err);
    }
  };

  return (
    <Modal title={`Book tickets for ${event.name}`} description={`${event.venue} \u00b7 ${formatDateTime(event.date)}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
            {serverError}
          </p>
        )}
        <TextField label="Number of tickets" type="number" min={1} max={event.seatsAvailable} step={1} autoFocus value={tickets} error={fieldError} onChange={changeTickets} onKeyDown={blockNonDigits} />
        <p className="text-sm text-ink-500">
          {formatPrice(event.price)} per ticket · {event.seatsAvailable} seats left
        </p>
        <p className="flex items-center justify-between rounded-2xl bg-gold-50 px-5 py-4 text-sm font-semibold text-ink-700 ring-1 ring-gold-200">
          Total <span className="font-display text-2xl font-bold text-brand-700">{formatPrice(total)}</span>
        </p>
        <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Booking…' : 'Confirm booking'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
