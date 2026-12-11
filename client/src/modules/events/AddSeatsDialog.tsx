import { useState, type FormEvent } from 'react';
import { Button } from '@/common/components/Button';
import { Modal } from '@/common/components/Modal';
import { TextField } from '@/common/components/TextField';
import { errorMessage } from '@/common/utils/errors';
import { addSeats } from './event.api';
import type { Event } from './event.types';

interface AddSeatsDialogProps {
  event: Event;
  onAdded: (event: Event, seatsAdded: number) => void;
  onClose: () => void;
}

export function AddSeatsDialog({ event, onAdded, onClose }: AddSeatsDialogProps) {
  const [seats, setSeats] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const count = Number(seats);
    const valid = seats.trim() !== '' && Number.isInteger(count) && count >= 1;
    setFieldError(valid ? undefined : 'Enter a whole number of seats (at least 1)');
    setServerError('');
    if (!valid) return;

    setSubmitting(true);
    try {
      onAdded(await addSeats(event.id, count), count);
    } catch (err) {
      setServerError(errorMessage(err));
      setSubmitting(false);
    }
  };

  return (
    <Modal title={`Add seats to ${event.name}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {serverError && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {serverError}
          </p>
        )}
        <p className="text-sm text-slate-500">Currently {event.seatsAvailable} seats available.</p>
        <TextField label="Seats to add" type="number" min={1} step={1} autoFocus value={seats} error={fieldError} onChange={(e) => setSeats(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Adding...' : 'Add seats'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}