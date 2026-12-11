import { Button } from '@/common/components/Button';
import { formatDateTime, formatPrice } from '@/common/utils/format';
import { getAvailability } from './event.availability';
import type { Event, EventCategory } from './event.types';

const categoryStyles: Record<EventCategory, string> = {
  concert: 'bg-fuchsia-100 text-fuchsia-700',
  conference: 'bg-sky-100 text-sky-700',
  sports: 'bg-emerald-100 text-emerald-700',
  theatre: 'bg-amber-100 text-amber-700',
  other: 'bg-slate-100 text-slate-700',
};

const LOW_SEATS = 10;

export function EventCard({ event, onBook }: { event: Event; onBook?: (event: Event) => void }) {
  const availability = getAvailability(event);
  const seatsText = event.seatsAvailable === 1 ? '1 seat left' : `${event.seatsAvailable} seats left`;

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-md ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:shadow-xl">
      <div className="h-2 bg-gradient-to-r from-indigo-500 to-fuchsia-500" />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center justify-between">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${categoryStyles[event.category]}`}>{event.category}</span>
          <span className="text-xs font-medium text-slate-400">{event.code}</span>
        </div>
        <h3 className="text-lg font-bold text-slate-900">{event.name}</h3>
        <dl className="space-y-1 text-sm text-slate-600">
          <div className="flex gap-2">
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="sr-only">Date</dt>
            <dd>{formatDateTime(event.date)}</dd>
          </div>
        </dl>
        <div className="mt-auto flex items-end justify-between pt-2">
          <p className="text-xl font-extrabold text-indigo-700">{formatPrice(event.price)}</p>
          {availability.state === 'available' && (
            <p className={`text-xs font-semibold ${event.seatsAvailable <= LOW_SEATS ? 'text-amber-600' : 'text-slate-500'}`}>{seatsText}</p>
          )}
        </div>
        {onBook && (
          <Button disabled={!availability.canBook} onClick={() => onBook(event)} className="w-full">
            {availability.label}
          </Button>
        )}
      </div>
    </article>
  );
}
