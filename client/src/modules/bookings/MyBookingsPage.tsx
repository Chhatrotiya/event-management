import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/common/components/Button';
import { ConfirmDialog } from '@/common/components/ConfirmDialog';
import { Spinner } from '@/common/components/Spinner';
import { errorMessage } from '@/common/utils/errors';
import { cancelBooking, listMyBookings } from './booking.api';
import type { Booking } from './booking.types';
import { BookingCard } from './BookingCard';

/** The signed-in user's bookings, newest first, with cancellation where still allowed. */
export function MyBookingsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBookings(await listMyBookings());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmCancel = async (target: Booking) => {
    const updated = await cancelBooking(target.id);
    setBookings((current) => current.map((b) => (b.id === updated.id ? updated : b)));
    const returned = `${target.tickets} ${target.tickets === 1 ? 'ticket was' : 'tickets were'} returned`;
    setNotice(`Booking for ${target.event.name} cancelled. ${returned}.`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="text-3xl font-extrabold text-slate-900">My bookings</h1>
        <p className="mt-1 text-slate-500">Everything you have booked, in one place.</p>
      </header>

      {notice && (
        <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </p>
      )}

      {loading && <Spinner label="Loading bookings" />}
      {!loading && error && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg bg-red-50 px-4 py-3 text-red-700">
          <span>{error}</span>
          <Button variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {!loading && !error && bookings.length === 0 && (
        <div className="rounded-2xl bg-white py-16 text-center ring-1 ring-slate-200">
          <p className="text-slate-500">You have no bookings yet.</p>
          <Link to="/" className="mt-3 inline-block font-semibold text-indigo-600 hover:underline">
            Browse events
          </Link>
        </div>
      )}
      {!loading && !error && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard key={booking.id} booking={booking} onCancel={setCancelTarget} />
          ))}
        </div>
      )}

      {cancelTarget && (
        <ConfirmDialog
          title="Cancel this booking?"
          message={`Your booking of ${cancelTarget.tickets} ${cancelTarget.tickets === 1 ? 'ticket' : 'tickets'} for ${cancelTarget.event.name} will be cancelled and the tickets returned to sale.`}
          confirmLabel="Yes, cancel it"
          cancelLabel="Keep booking"
          danger
          onConfirm={() => confirmCancel(cancelTarget)}
          onClose={() => setCancelTarget(null)}
        />
      )}
    </div>
  );
}