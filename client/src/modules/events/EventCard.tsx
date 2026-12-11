import { Button } from '@/common/components/Button';
import { Icon } from '@/common/components/Icon';
import { formatDateTime, formatPrice } from '@/common/utils/format';
import { categoryLabel, categoryStyles } from './categoryStyle';
import { getAvailability } from './event.availability';
import type { Event } from './event.types';

const LOW_SEATS = 10;

export function EventCard({ event, onBook }: { event: Event; onBook?: (event: Event) => void }) {
  const availability = getAvailability(event);
  const style = categoryStyles[event.category];
  const when = new Date(event.date);
  const seatsText = event.seatsAvailable === 1 ? '1 seat left' : `${event.seatsAvailable} seats left`;
  const low = availability.state === 'available' && event.seatsAvailable <= LOW_SEATS;
  const closed = availability.state !== 'available';

  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl bg-white shadow-card ring-1 ring-ink-100 transition duration-300 hover:-translate-y-1 hover:shadow-lift">
      <div className={`texture-dots-light relative flex h-32 items-start justify-between bg-linear-to-br p-4 ${style.cover} ${closed ? 'saturate-50' : ''}`}>
        <div aria-hidden="true" className="absolute -bottom-10 -right-6 h-32 w-32 rounded-full bg-white/70 blur-2xl transition group-hover:bg-gold-200/70" />
        <div aria-hidden="true" className="relative w-14 overflow-hidden rounded-2xl bg-white text-center shadow-md ring-1 ring-ink-950/5">
          <span className="block bg-gold-400 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-ink-950">{when.toLocaleString('en-IN', { month: 'short' })}</span>
          <span className="block py-1 font-display text-2xl font-bold leading-none text-ink-950">{when.getDate()}</span>
        </div>
        <span className={`relative rounded-full px-3 py-1 text-xs font-bold capitalize ring-1 ring-inset ${style.badge}`}>{categoryLabel(event.category)}</span>
        {closed && (
          <span className="absolute bottom-3 left-4 rounded-md bg-ink-950/70 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-white backdrop-blur">
            {availability.state === 'sold-out' ? 'Sold out' : 'Closed'}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-4 p-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-ink-400">{event.code}</p>
          <h3 className="mt-1 font-display text-xl font-bold leading-snug text-ink-950">{event.name}</h3>
        </div>

        <dl className="space-y-2 text-sm text-ink-600">
          <div className="flex items-center gap-2.5">
            <dt className="sr-only">Venue</dt>
            <Icon name="pin" className="h-4 w-4 text-brand-600" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2.5">
            <dt className="sr-only">Date</dt>
            <Icon name="clock" className="h-4 w-4 text-brand-600" />
            <dd>{formatDateTime(event.date)}</dd>
          </div>
        </dl>

        <div className="mt-auto flex items-end justify-between border-t border-dashed border-ink-200 pt-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">From</p>
            <p className="font-display text-2xl font-bold text-ink-950">{formatPrice(event.price)}</p>
          </div>
          {availability.state === 'available' && (
            <p className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${low ? 'bg-gold-100 text-gold-700' : 'bg-brand-50 text-brand-700'}`}>
              <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${low ? 'bg-gold-500' : 'bg-brand-500'}`} />
              {seatsText}
            </p>
          )}
        </div>

        {onBook && (
          <Button disabled={!availability.canBook} onClick={() => onBook(event)} className="w-full">
            {availability.canBook && <Icon name="ticket" className="h-4 w-4" />}
            {availability.label}
          </Button>
        )}
      </div>
    </article>
  );
}
