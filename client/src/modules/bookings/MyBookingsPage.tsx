import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/common/components/Button';
import { ConfirmDialog } from '@/common/components/ConfirmDialog';
import { EmptyState, ErrorAlert, Notice } from '@/common/components/Notice';
import { PageHeader } from '@/common/components/PageHeader';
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
    <div>
      <PageHeader eyebrow="Your tickets" title="My bookings" subtitle="Everything you have booked, in one place." />

      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        {notice && <Notice className="mb-5" onDismiss={() => setNotice('')}>{notice}</Notice>}

        {loading && <Spinner label="Loading bookings" />}
        {!loading && error && (
          <ErrorAlert
            action={
              <Button variant="secondary" size="sm" onClick={() => void load()}>
                Retry
              </Button>
            }
          >
            {error}
          </ErrorAlert>
        )}
        {!loading && !error && bookings.length === 0 && (
          <EmptyState icon="ticket" title="You have no bookings yet.">
            <Link to="/" className="mt-3 inline-block rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700">
              Browse events
            </Link>
          </EmptyState>
        )}
        {!loading && !error && bookings.length > 0 && (
          <div className="space-y-4">
            {bookings.map((booking) => (
              <BookingCard key={booking.id} booking={booking} onCancel={setCancelTarget} />
            ))}
          </div>
        )}
      </div>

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