import { useState, type FormEvent } from 'react';
import { Button } from '@/common/components/Button';
import { Modal } from '@/common/components/Modal';
import { TextField } from '@/common/components/TextField';
import { errorMessage } from '@/common/utils/errors';
import type { FieldErrors } from '@/modules/auth/auth.validation';
import { createEvent, updateEvent } from './event.api';
import { toDateTimeLocal, validateEventForm, type EventFormValues } from './event.validation';
import { EVENT_CATEGORIES, type Event } from './event.types';

interface EventFormProps {
  /** Present when editing; absent when creating a new event. */
  event?: Event;
  onSaved: (event: Event) => void;
  onClose: () => void;
}

/** Create / edit dialog for an event. Seats are only entered on create (later: "Add seats"). */
export function EventForm({ event, onSaved, onClose }: EventFormProps) {
  const editing = Boolean(event);
  const [values, setValues] = useState<EventFormValues>({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? 'concert',
    date: event ? toDateTimeLocal(event.date) : '',
    price: event ? String(event.price) : '',
    seatsAvailable: '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const set = (key: keyof EventFormValues) => (e: { target: { value: string } }) => setValues({ ...values, [key]: e.target.value });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateEventForm(values, { requireSeats: !editing });
    setErrors(found);
    setServerError('');
    if (Object.keys(found).length > 0) return;

    const fields = {
      code: values.code.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      category: values.category as Event['category'],
      date: new Date(values.date).toISOString(),
      price: Number(values.price),
    };
    setSubmitting(true);
    try {
      const saved = event ? await updateEvent(event.id, fields) : await createEvent({ ...fields, seatsAvailable: Number(values.seatsAvailable) });
      onSaved(saved);
    } catch (err) {
      setServerError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <Modal title={editing ? 'Edit event' : 'Add event'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3">
        {serverError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {serverError}
          </p>
        )}
        <TextField label="Event code" value={values.code} error={errors.code} onChange={set('code')} placeholder="e.g. ROCK-2027" />
        <TextField label="Name" value={values.name} error={errors.name} onChange={set('name')} />
        <TextField label="Venue" value={values.venue} error={errors.venue} onChange={set('venue')} />
        <div>
          <label htmlFor="event-category" className="mb-1 block text-sm font-medium text-slate-700">
            Category
          </label>
          <select id="event-category" value={values.category} onChange={set('category')} className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 capitalize shadow-sm outline-none focus:ring-2 focus:ring-indigo-500">
            {EVENT_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <TextField label="Date and time" type="datetime-local" value={values.date} error={errors.date} onChange={set('date')} />
        <div className={`grid gap-3 ${editing ? '' : 'grid-cols-2'}`}>
          <TextField label="Ticket price" type="number" min={0} step="0.01" value={values.price} error={errors.price} onChange={set('price')} />
          {!editing && <TextField label="Seats available" type="number" min={0} step={1} value={values.seatsAvailable} error={errors.seatsAvailable} onChange={set('seatsAvailable')} />}
        </div>
        {editing && <p className="text-xs text-slate-500">To change the number of seats, use "Add seats" on the events list.</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Saving...' : editing ? 'Save changes' : 'Create event'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}