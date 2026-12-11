import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/common/components/Button';
import { Spinner } from '@/common/components/Spinner';
import { errorMessage } from '@/common/utils/errors';
import { BookDialog } from '@/modules/bookings/BookDialog';
import type { Booking } from '@/modules/bookings/booking.types';
import { listEvents, searchEvents } from './event.api';
import type { Event, SearchFilters } from './event.types';
import { EventCard } from './EventCard';
import { EventFilters } from './EventFilters';

/** Home page: upcoming events with search/filters and the booking flow. */
/** `canBook` is false for the admin account, which only manages events. */
export function EventsPage({ canBook = true }: { canBook?: boolean }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [filters, setFilters] = useState<SearchFilters>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);
  const latestRequest = useRef(0);

  const hasFilters = Object.keys(filters).length > 0;

  const load = useCallback(async (active: SearchFilters) => {
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError('');
    try {
      const result = Object.keys(active).length > 0 ? await searchEvents(active) : await listEvents();
      if (requestId === latestRequest.current) setEvents(result); // ignore out-of-date responses
    } catch (err) {
      if (requestId === latestRequest.current) setError(errorMessage(err));
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load({});
  }, [load]);

  const applyFilters = (next: SearchFilters) => {
    setFilters(next);
    void load(next);
  };

  const onBooked = (booking: Booking) => {
    setBookingEvent(null);
    setNotice(`Booked ${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} for ${booking.event.name}`);
    void load(filters); // seat counts changed
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6">
        <h1 className="text-3xl font-extrabold text-slate-900">Upcoming events</h1>
        <p className="mt-1 text-slate-500">Find something great and grab your seats before they are gone.</p>
      </header>

      <EventFilters onSearch={applyFilters} onClear={() => applyFilters({})} disabled={loading} />

      {notice && (
        <p role="status" className="mt-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </p>
      )}

      <section className="mt-6" aria-live="polite">
        {loading && <Spinner label="Loading events" />}
        {!loading && error && (
          <div role="alert" className="flex items-center justify-between gap-4 rounded-lg bg-red-50 px-4 py-3 text-red-700">
            <span>{error}</span>
            <Button variant="secondary" onClick={() => void load(filters)}>
              Retry
            </Button>
          </div>
        )}
        {!loading && !error && events.length === 0 && (
          <p className="rounded-2xl bg-white py-16 text-center text-slate-500 ring-1 ring-slate-200">
            {hasFilters ? 'No events match your filters. Try widening your search.' : 'No upcoming events right now. Check back soon!'}
          </p>
        )}
        {!loading && !error && events.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} onBook={canBook ? setBookingEvent : undefined} />
            ))}
          </div>
        )}
      </section>

      {bookingEvent && <BookDialog event={bookingEvent} onClose={() => setBookingEvent(null)} onBooked={onBooked} onError={() => void load(filters)} />}
    </div>
  );
}
