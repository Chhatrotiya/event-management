import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/common/components/Button';
import { ConfirmDialog } from '@/common/components/ConfirmDialog';
import { Icon } from '@/common/components/Icon';
import { EmptyState, ErrorAlert, Notice } from '@/common/components/Notice';
import { PageHeader } from '@/common/components/PageHeader';
import { Spinner } from '@/common/components/Spinner';
import { errorMessage } from '@/common/utils/errors';
import { formatDateTime, formatPrice } from '@/common/utils/format';
import { AddSeatsDialog } from './AddSeatsDialog';
import { categoryStyles } from './categoryStyle';
import { deleteEvent, listEvents } from './event.api';
import type { Event } from './event.types';
import { EventForm } from './EventForm';

/** What the open dialog is for. `null` means no dialog. */
type Dialog = { kind: 'create' } | { kind: 'edit'; event: Event } | { kind: 'seats'; event: Event } | { kind: 'delete'; event: Event } | null;

/** Admin screen: manage events (add, edit, delete, add seats). Route-guarded for admins. */
export function AdminEventsPage() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setEvents(await listEvents());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const closeDialog = () => setDialog(null);
  const replace = (updated: Event) => setEvents((current) => current.map((e) => (e.id === updated.id ? updated : e)));

  const onSaved = (saved: Event) => {
    const wasCreate = dialog?.kind === 'create';
    closeDialog();
    if (wasCreate) {
      setNotice(`${saved.name} created`);
      void load(); // new event may sort anywhere in the list
    } else {
      replace(saved);
      setNotice(`Event updated: ${saved.name}`);
    }
  };

  const onSeatsAdded = (updated: Event, added: number) => {
    closeDialog();
    replace(updated);
    setNotice(`Added ${added} ${added === 1 ? 'seat' : 'seats'} to ${updated.name}`);
  };

  const confirmDelete = async (target: Event) => {
    await deleteEvent(target.id);
    setEvents((current) => current.filter((e) => e.id !== target.id));
    setNotice(`${target.name} deleted`);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Admin"
        title="Manage events"
        subtitle="Create events, adjust details and open up more seats."
        action={
          <Button variant="gold" onClick={() => setDialog({ kind: 'create' })}>
            <Icon name="plus" />
            Add event
          </Button>
        }
      />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {notice && <Notice className="mb-5" onDismiss={() => setNotice('')}>{notice}</Notice>}

        {loading && <Spinner label="Loading events" />}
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
        {!loading && !error && events.length === 0 && (
          <EmptyState icon="calendar" title="No upcoming events. Add the first one!">
            Events you create show up here and on the public events page.
          </EmptyState>
        )}
        {!loading && !error && events.length > 0 && (
          <div className="overflow-x-auto rounded-3xl bg-white shadow-card ring-1 ring-ink-100">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-ink-100 bg-ink-50/80 text-[11px] uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3.5 font-bold">Code</th>
                  <th className="px-5 py-3.5 font-bold">Name</th>
                  <th className="px-5 py-3.5 font-bold">Venue</th>
                  <th className="px-5 py-3.5 font-bold">Category</th>
                  <th className="px-5 py-3.5 font-bold">Date</th>
                  <th className="px-5 py-3.5 font-bold">Price</th>
                  <th className="px-5 py-3.5 font-bold">Seats</th>
                  <th className="px-5 py-3.5 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {events.map((event) => (
                  <tr key={event.id} className="transition hover:bg-brand-50/40">
                    <td className="px-5 py-4 font-mono text-xs text-ink-500">{event.code}</td>
                    <td className="px-5 py-4 font-semibold text-ink-950">{event.name}</td>
                    <td className="px-5 py-4 text-ink-600">{event.venue}</td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold capitalize ring-1 ring-inset ${categoryStyles[event.category].badge}`}>{event.category}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-ink-600">{formatDateTime(event.date)}</td>
                    <td className="px-5 py-4 font-semibold text-ink-900">{formatPrice(event.price)}</td>
                    <td className="whitespace-nowrap px-5 py-4">
                      {event.seatsAvailable === 0 ? <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700 ring-1 ring-inset ring-rose-200">Sold out</span> : <span className="font-semibold text-ink-800">{event.seatsAvailable}</span>}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      <div className="inline-flex gap-2">
                        <Link
                          to={`/admin/events/${event.id}`}
                          aria-label={`Details for ${event.name}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-800 ring-1 ring-inset ring-brand-200 transition hover:bg-brand-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                        >
                          <Icon name="eye" className="h-3.5 w-3.5" />
                          Details
                        </Link>
                        <Button variant="secondary" size="sm" aria-label={`Edit ${event.name}`} onClick={() => setDialog({ kind: 'edit', event })}>
                          <Icon name="edit" className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button variant="secondary" size="sm" aria-label={`Add seats to ${event.name}`} onClick={() => setDialog({ kind: 'seats', event })}>
                          <Icon name="users" className="h-3.5 w-3.5" />
                          Add seats
                        </Button>
                        <Button variant="danger" size="sm" aria-label={`Delete ${event.name}`} onClick={() => setDialog({ kind: 'delete', event })}>
                          <Icon name="trash" className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {dialog?.kind === 'create' && <EventForm onSaved={onSaved} onClose={closeDialog} />}
      {dialog?.kind === 'edit' && <EventForm event={dialog.event} onSaved={onSaved} onClose={closeDialog} />}
      {dialog?.kind === 'seats' && <AddSeatsDialog event={dialog.event} onAdded={onSeatsAdded} onClose={closeDialog} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title="Delete this event?"
          message={`${dialog.event.name} will be removed permanently. Events that already have bookings cannot be deleted.`}
          confirmLabel="Yes, delete"
          cancelLabel="Keep event"
          danger
          onConfirm={() => confirmDelete(dialog.event)}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}