import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/common/components/Button';
import { ConfirmDialog } from '@/common/components/ConfirmDialog';
import { Spinner } from '@/common/components/Spinner';
import { errorMessage } from '@/common/utils/errors';
import { formatDateTime, formatPrice } from '@/common/utils/format';
import { AddSeatsDialog } from './AddSeatsDialog';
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Manage events</h1>
          <p className="mt-1 text-slate-500">Create events, adjust details and open up more seats.</p>
        </div>
        <Button onClick={() => setDialog({ kind: 'create' })}>Add event</Button>
      </header>

      {notice && (
        <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </p>
      )}

      {loading && <Spinner label="Loading events" />}
      {!loading && error && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-lg bg-red-50 px-4 py-3 text-red-700">
          <span>{error}</span>
          <Button variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {!loading && !error && events.length === 0 && (
        <p className="rounded-2xl bg-white py-16 text-center text-slate-500 ring-1 ring-slate-200">No upcoming events. Add the first one!</p>
      )}
      {!loading && !error && events.length > 0 && (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-md ring-1 ring-slate-200">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Venue</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.map((event) => (
                <tr key={event.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{event.code}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{event.name}</td>
                  <td className="px-4 py-3 text-slate-600">{event.venue}</td>
                  <td className="px-4 py-3 capitalize text-slate-600">{event.category}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">{formatDateTime(event.date)}</td>
                  <td className="px-4 py-3 text-slate-800">{formatPrice(event.price)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{event.seatsAvailable === 0 ? <span className="font-semibold text-red-600">Sold out</span> : event.seatsAvailable}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <Button variant="secondary" aria-label={`Edit ${event.name}`} onClick={() => setDialog({ kind: 'edit', event })}>
                        Edit
                      </Button>
                      <Button variant="secondary" aria-label={`Add seats to ${event.name}`} onClick={() => setDialog({ kind: 'seats', event })}>
                        Add seats
                      </Button>
                      <Button variant="danger" aria-label={`Delete ${event.name}`} onClick={() => setDialog({ kind: 'delete', event })}>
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