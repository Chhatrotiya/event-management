import { Button } from '@/common/components/Button';
import { Icon } from '@/common/components/Icon';
import { formatDateTime, formatPrice } from '@/common/utils/format';
import type { Booking } from './booking.types';

interface BookingCardProps {
  booking: Booking;
  onCancel: (booking: Booking) => void;
}

/** One booking: what was booked, what it cost, and whether it can still be cancelled. */
export function BookingCard({ booking, onCancel }: BookingCardProps) {
  const isCancelled = booking.status === 'cancelled';
  const ticketsText = `${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'}`;

  return (
    <article className={`overflow-hidden rounded-2xl border-l-4 bg-white shadow-card ring-1 ring-ink-100 transition hover:shadow-lift ${isCancelled ? 'border-ink-300 opacity-80' : 'border-brand-500'}`}>
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-xl font-bold text-ink-950">{booking.event.name}</h3>
            <p className="mt-1.5 flex items-center gap-2 text-sm text-ink-600">
              <Icon name="pin" className="h-4 w-4 text-brand-600" />
              {booking.event.venue}
            </p>
            <p className="mt-1 flex items-center gap-2 text-sm text-ink-600">
              <Icon name="clock" className="h-4 w-4 text-brand-600" />
              {formatDateTime(booking.event.date)}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${
              isCancelled ? 'bg-ink-100 text-ink-600 ring-ink-200' : 'bg-emerald-50 text-emerald-800 ring-emerald-200'
            }`}
          >
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${isCancelled ? 'bg-ink-400' : 'bg-emerald-500'}`} />
            {isCancelled ? 'Cancelled' : 'Confirmed'}
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-dashed border-ink-200 pt-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Tickets</dt>
            <dd className="mt-0.5 font-semibold text-ink-900">{ticketsText}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Total paid</dt>
            <dd className="mt-0.5 font-display text-lg font-bold text-brand-700">{formatPrice(booking.totalPrice)}</dd>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <dt className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Booked on</dt>
            <dd className="mt-0.5 font-semibold text-ink-900">{formatDateTime(booking.bookedAt)}</dd>
          </div>
        </dl>

        {booking.canCancel && (
          <div className="mt-5 flex justify-end">
            <Button variant="danger" size="sm" onClick={() => onCancel(booking)}>
              Cancel booking
            </Button>
          </div>
        )}
        {!isCancelled && !booking.canCancel && (
          <p className="mt-5 flex items-center gap-2 rounded-xl bg-ink-50 px-3.5 py-2.5 text-sm text-ink-500">
            <Icon name="info" />
            Event has started, so this booking can no longer be cancelled.
          </p>
        )}
      </div>
    </article>
  );
}
