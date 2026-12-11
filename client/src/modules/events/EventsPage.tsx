import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/common/components/Button';
import { Icon } from '@/common/components/Icon';
import { EmptyState, ErrorAlert, Notice } from '@/common/components/Notice';
import { CardSkeletons } from '@/common/components/Spinner';
import { parseDateValue, displayDateValue } from '@/common/utils/date';
import { errorMessage } from '@/common/utils/errors';
import { formatPrice } from '@/common/utils/format';
import { BookDialog } from '@/modules/bookings/BookDialog';
import type { Booking } from '@/modules/bookings/booking.types';
import { listEvents, searchEvents } from './event.api';
import { categoryLabel } from './categoryStyle';
import { countFilters, matchesQuery, type PanelFilters } from './event.search';
import type { Event } from './event.types';
import { EventCard } from './EventCard';
import { EventFilters } from './EventFilters';
import { EventSearchBar } from './EventSearchBar';

/** Home page: upcoming events with search/filters and the booking flow. */
/** `canBook` is false for the admin account, which only manages events. */
export function EventsPage({ canBook = true }: { canBook?: boolean }) {
  const [events, setEvents] = useState<Event[]>([]);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<PanelFilters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [bookingEvent, setBookingEvent] = useState<Event | null>(null);
  const latestRequest = useRef(0);

  const activeFilters = countFilters(filters);
  const hasFilters = activeFilters > 0 || query.trim() !== '';
  // The text box filters the loaded list as the user types; the panel filters are applied by the server.
  const visible = useMemo(() => events.filter((event) => matchesQuery(event, query)), [events, query]);

  const load = useCallback(async (active: PanelFilters) => {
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

  const applyFilters = (next: PanelFilters) => {
    setFilters(next);
    setFiltersOpen(false);
    void load(next);
  };

  const removeFilter = (keys: (keyof PanelFilters)[]) => applyFilters(Object.fromEntries(Object.entries(filters).filter(([k]) => !keys.includes(k as keyof PanelFilters))));

  const onBooked = (booking: Booking) => {
    setBookingEvent(null);
    setNotice(`Booked ${booking.tickets} ${booking.tickets === 1 ? 'ticket' : 'tickets'} for ${booking.event.name}`);
    void load(filters); // seat counts changed
  };

  const chips: { label: string; keys: (keyof PanelFilters)[] }[] = [];
  if (filters.category) chips.push({ label: categoryLabel(filters.category), keys: ['category'] });
  if (filters.minPrice || filters.maxPrice) {
    const price = filters.minPrice && filters.maxPrice ? `${formatPrice(Number(filters.minPrice))} - ${formatPrice(Number(filters.maxPrice))}` : filters.minPrice ? `From ${formatPrice(Number(filters.minPrice))}` : `Up to ${formatPrice(Number(filters.maxPrice))}`;
    chips.push({ label: price, keys: ['minPrice', 'maxPrice'] });
  }
  if (filters.from || filters.to) {
    const day = (v: string) => displayDateValue(parseDateValue(v)!, false);
    const range = filters.from && filters.to ? `${day(filters.from)} - ${day(filters.to)}` : filters.from ? `From ${day(filters.from)}` : `Until ${day(filters.to!)}`;
    chips.push({ label: range, keys: ['from', 'to'] });
  }

  return (
    <div>
      <header className="texture-dots-light relative border-b border-brand-100 bg-linear-to-br from-brand-50 via-white to-gold-50">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-16 -top-24 h-64 w-64 rounded-full bg-brand-200/50 blur-3xl" />
          <div className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-gold-200/60 blur-3xl" />
        </div>
        <div className="relative mx-auto max-w-7xl px-4 py-7 sm:px-6 sm:py-9">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-brand-700">What&apos;s on</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-ink-950 sm:text-4xl">Upcoming events</h1>
          <p className="mt-1.5 text-ink-500">Find something great and grab your seats before they are gone.</p>

          <div className="mt-5 max-w-3xl">
            <EventSearchBar query={query} onQueryChange={setQuery} onOpenFilters={() => setFiltersOpen(true)} activeFilters={activeFilters} />
            {chips.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Active filters">
                {chips.map((chip) => (
                  <li key={chip.label} className="flex items-center gap-1 rounded-full bg-white py-1 pl-3 pr-1 text-xs font-semibold text-brand-800 shadow-sm ring-1 ring-brand-200">
                    {chip.label}
                    <button type="button" aria-label={`Remove filter ${chip.label}`} onClick={() => removeFilter(chip.keys)} className="cursor-pointer rounded-full p-1 text-brand-600 transition hover:bg-brand-100">
                      <Icon name="x" className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {notice && <Notice className="mb-5" onDismiss={() => setNotice('')}>{notice}</Notice>}

        <section aria-live="polite">
          {!loading && !error && visible.length > 0 && (
            <p className="mb-4 text-sm font-semibold text-ink-500">
              {visible.length} {visible.length === 1 ? 'event' : 'events'} {hasFilters ? 'match your search' : 'coming up'}
            </p>
          )}
          {loading && <CardSkeletons label="Loading events" />}
          {!loading && error && (
            <ErrorAlert
              action={
                <Button variant="secondary" size="sm" onClick={() => void load(filters)}>
                  Retry
                </Button>
              }
            >
              {error}
            </ErrorAlert>
          )}
          {!loading && !error && visible.length === 0 && (
            <EmptyState icon={hasFilters ? 'search' : 'calendar'} title={hasFilters ? 'No matching events' : 'Nothing on the calendar yet'}>
              {hasFilters ? 'No events match your filters. Try widening your search.' : 'No upcoming events right now. Check back soon!'}
            </EmptyState>
          )}
          {!loading && !error && visible.length > 0 && (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((event) => (
                <EventCard key={event.id} event={event} onBook={canBook ? setBookingEvent : undefined} />
              ))}
            </div>
          )}
        </section>
      </div>

      {filtersOpen && <EventFilters value={filters} onApply={applyFilters} onClose={() => setFiltersOpen(false)} />}
      {bookingEvent && <BookDialog event={bookingEvent} onClose={() => setBookingEvent(null)} onBooked={onBooked} onError={() => void load(filters)} />}
    </div>
  );
}
