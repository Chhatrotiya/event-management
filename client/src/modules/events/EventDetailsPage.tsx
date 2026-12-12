import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/common/components/Button';
import { Icon, type IconName } from '@/common/components/Icon';
import { EmptyState, ErrorAlert } from '@/common/components/Notice';
import { PageHeader } from '@/common/components/PageHeader';
import { Spinner } from '@/common/components/Spinner';
import { errorMessage } from '@/common/utils/errors';
import { formatDateTime, formatPrice } from '@/common/utils/format';
import { listEventBookings } from '@/modules/bookings/booking.api';
import type { EventBookings } from '@/modules/bookings/booking.types';
import { categoryLabel, categoryStyles } from './categoryStyle';

type StatusFilter = 'all' | 'confirmed' | 'cancelled';

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-ink-100">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-brand-100">
        <Icon name={icon} className="h-5 w-5" />
      </span>
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{label}</p>
        <p className="font-display text-xl font-bold text-ink-950">{value}</p>
      </div>
    </div>
  );
}

/** Admin screen for one event: its details, sales summary and every booking with the user who made it. */
export function EventDetailsPage() {
  const { id = '' } = useParams();
  const [data, setData] = useState<EventBookings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await listEventBookings(id));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (data?.bookings ?? []).filter(
      (b) => (status === 'all' || b.status === status) && (!needle || b.user.name.toLowerCase().includes(needle) || b.user.email.toLowerCase().includes(needle)),
    );
  }, [data, status, query]);

  const event = data?.event;
  const summary = data?.summary;
  const tabs: { key: StatusFilter; label: string; count: number }[] = summary
    ? [
        { key: 'all', label: 'All', count: summary.totalBookings },
        { key: 'confirmed', label: 'Confirmed', count: summary.confirmedBookings },
        { key: 'cancelled', label: 'Cancelled', count: summary.cancelledBookings },
      ]
    : [];

  return (
    <div>
      <PageHeader
        eyebrow="Admin · Event details"
        title={event?.name ?? 'Event details'}
        subtitle={event ? `${event.venue} · ${formatDateTime(event.date)}` : 'Who booked tickets for this event.'}
        action={
          <Link
            to="/admin/events"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-ink-800 shadow-sm ring-1 ring-inset ring-ink-200 transition hover:bg-ink-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            <Icon name="arrowLeft" />
            Back to events
          </Link>
        }
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {loading && <Spinner label="Loading event" />}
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

        {!loading && !error && event && summary && (
          <div className="space-y-6">
            <section aria-label="Event overview" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl bg-white px-5 py-4 shadow-card ring-1 ring-ink-100">
              <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${categoryStyles[event.category].badge}`}>{categoryLabel(event.category)}</span>
              <span className="font-mono text-xs text-ink-500">{event.code}</span>
              <span className="flex items-center gap-1.5 text-sm text-ink-600">
                <Icon name="pin" className="h-4 w-4 text-brand-600" />
                {event.venue}
              </span>
              <span className="flex items-center gap-1.5 text-sm text-ink-600">
                <Icon name="clock" className="h-4 w-4 text-brand-600" />
                {formatDateTime(event.date)}
              </span>
              <span className="ml-auto text-sm font-semibold text-ink-900">{formatPrice(event.price)} per ticket</span>
            </section>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat icon="ticket" label="Tickets sold" value={String(summary.ticketsSold)} />
              <Stat icon="rupee" label="Revenue" value={formatPrice(summary.revenue)} />
              <Stat icon="users" label="Bookings" value={String(summary.totalBookings)} />
              <Stat icon="calendar" label="Seats left" value={String(event.seatsAvailable)} />
            </div>

            {data.bookings.length === 0 ? (
              <EmptyState icon="ticket" title="No bookings yet">
                When someone books tickets for this event, they will appear here.
              </EmptyState>
            ) : (
              <section aria-label="Bookings" className="rounded-3xl bg-white shadow-card ring-1 ring-ink-100">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-4 sm:px-5">
                  <div role="tablist" aria-label="Filter by status" className="inline-flex rounded-xl bg-ink-50 p-1 ring-1 ring-ink-100">
                    {tabs.map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={status === tab.key}
                        onClick={() => setStatus(tab.key)}
                        className={`cursor-pointer rounded-lg px-3.5 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${status === tab.key ? 'bg-white text-brand-800 shadow-sm ring-1 ring-ink-100' : 'text-ink-500 hover:text-ink-900'}`}
                      >
                        {tab.label} <span className="ml-1 text-xs text-ink-400">{tab.count}</span>
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                    <input
                      type="search"
                      aria-label="Search bookings"
                      placeholder="Search by name or email"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="w-full rounded-xl border-0 bg-white py-2.5 pl-9 pr-3 text-sm text-ink-900 ring-1 ring-inset ring-ink-200 transition placeholder:text-ink-400 focus:outline-none focus:ring-2 focus:ring-brand-500"
                    />
                  </div>
                </div>

                {visible.length === 0 ? (
                  <p className="px-6 py-12 text-center text-sm text-ink-500">No bookings match your filters.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead className="border-b border-ink-100 bg-ink-50/80 text-[11px] uppercase tracking-wider text-ink-500">
                        <tr>
                          <th className="px-5 py-3.5 font-bold">Attendee</th>
                          <th className="px-5 py-3.5 font-bold">Tickets</th>
                          <th className="px-5 py-3.5 font-bold">Total paid</th>
                          <th className="px-5 py-3.5 font-bold">Status</th>
                          <th className="px-5 py-3.5 font-bold">Booked on</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-100">
                        {visible.map((booking) => {
                          const cancelled = booking.status === 'cancelled';
                          return (
                            <tr key={booking.id} className="transition hover:bg-brand-50/40">
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-800">
                                    {initialsOf(booking.user.name)}
                                  </span>
                                  <div>
                                    <p className="font-semibold text-ink-950">{booking.user.name}</p>
                                    <p className="text-xs text-ink-500">{booking.user.email}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 font-semibold text-ink-900">{booking.tickets}</td>
                              <td className="whitespace-nowrap px-5 py-4 font-semibold text-ink-900">{formatPrice(booking.totalPrice)}</td>
                              <td className="px-5 py-4">
                                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ring-1 ring-inset ${cancelled ? 'bg-ink-100 text-ink-600 ring-ink-200' : 'bg-emerald-50 text-emerald-800 ring-emerald-200'}`}>
                                  <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${cancelled ? 'bg-ink-400' : 'bg-emerald-500'}`} />
                                  {cancelled ? 'Cancelled' : 'Confirmed'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-5 py-4 text-ink-600">{formatDateTime(booking.bookedAt)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
