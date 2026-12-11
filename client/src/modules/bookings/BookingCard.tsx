import { Button } from '@/common/components/Button';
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
    <article className={`rounded-2xl bg-white p-5 shadow-md ring-1 ring-slate-200 ${isCancelled ? 'opacity-70' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900">{booking.event.name}</h3>
          <p className="text-sm text-slate-600">{booking.event.venue}</p>
          <p className="text-sm text-slate-500">{formatDateTime(booking.event.date)}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${isCancelled ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-700'}`}>
          {isCancelled ? 'Cancelled' : 'Confirmed'}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-slate-400">Tickets</dt>
          <dd className="font-semibold text-slate-800">{ticketsText}</dd>
        </div>
        <div>
          <dt className="text-slate-400">Total paid</dt>
          <dd className="font-semibold text-indigo-700">{formatPrice(booking.totalPrice)}</dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-slate-400">Booked on</dt>
          <dd className="font-semibold text-slate-800">{formatDateTime(booking.bookedAt)}</dd>
        </div>
      </dl>

      {booking.canCancel && (
        <div className="mt-4 flex justify-end">
          <Button variant="danger" onClick={() => onCancel(booking)}>
            Cancel booking
          </Button>
        </div>
      )}
      {!isCancelled && !booking.canCancel && (
        <p className="mt-4 text-sm text-slate-500">Event has started, so this booking can no longer be cancelled.</p>
      )}
    </article>
  );
}