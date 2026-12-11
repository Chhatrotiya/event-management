import { useState, type FormEvent } from 'react';
import { Button } from '@/common/components/Button';
import { Select, type SelectOption } from '@/common/components/Select';
import { DatePicker } from '@/common/components/DatePicker';
import { Modal } from '@/common/components/Modal';
import { TextField } from '@/common/components/TextField';
import { errorMessage } from '@/common/utils/errors';
import type { FieldErrors } from '@/modules/auth/auth.validation';
import { createEvent, updateEvent } from './event.api';
import { toDateTimeLocal, validateEventForm, type EventFormValues } from './event.validation';
import { categoryLabel, categoryStyles } from './categoryStyle';
import { EVENT_CATEGORIES, type Event } from './event.types';

const CATEGORY_OPTIONS: SelectOption[] = EVENT_CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c), dot: categoryStyles[c].dot }));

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
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
            {serverError}
          </p>
        )}
        <TextField label="Event code" value={values.code} error={errors.code} onChange={set('code')} placeholder="e.g. ROCK-2027" />
        <TextField label="Name" value={values.name} error={errors.name} onChange={set('name')} />
        <TextField label="Venue" value={values.venue} error={errors.venue} onChange={set('venue')} />
        <Select label="Category" value={values.category} options={CATEGORY_OPTIONS} onChange={(category) => setValues({ ...values, category })} />
        <DatePicker label="Date and time" withTime value={values.date} error={errors.date} onChange={(date) => setValues({ ...values, date })} />
        <div className={`grid gap-3 ${editing ? '' : 'grid-cols-2'}`}>
          <TextField label="Ticket price" type="number" min={0} step="0.01" value={values.price} error={errors.price} onChange={set('price')} />
          {!editing && <TextField label="Seats available" type="number" min={0} step={1} value={values.seatsAvailable} error={errors.seatsAvailable} onChange={set('seatsAvailable')} />}
        </div>
        {editing && <p className="rounded-xl bg-ink-50 px-3.5 py-2.5 text-xs text-ink-500">To change the number of seats, use "Add seats" on the events list.</p>}
        <div className="flex justify-end gap-2 border-t border-ink-100 pt-4">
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