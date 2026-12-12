import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { useAnchoredPopover } from '@/common/hooks/useAnchoredPopover';
import { addDays, addMonths, displayDateValue, formatDateValue, isSameDay, monthGrid, parseDateValue, partsFromDate, type DateParts } from '@/common/utils/date';
import { Icon } from './Icon';

interface DatePickerProps {
  label: string;
  /** "YYYY-MM-DD", or "YYYY-MM-DDTHH:mm" when `withTime`. Empty string means no date. */
  value: string;
  onChange: (value: string) => void;
  /** Also pick a time of day. */
  withTime?: boolean;
  error?: string;
  placeholder?: string;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = Array.from({ length: 12 }, (_, i) => new Date(2000, i, 1).toLocaleString('en-IN', { month: 'short' }));
const DEFAULT_HOUR = 18;
const MINUTE_STEP = 5;

const monthTitle = (d: Date) => d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
/** "Saturday, 1 May 2030": built by hand so the wording does not depend on the locale's punctuation. */
const fullDate = (d: Date) => `${d.toLocaleDateString('en-IN', { weekday: 'long' })}, ${d.getDate()} ${d.toLocaleDateString('en-IN', { month: 'long' })} ${d.getFullYear()}`;

function NavButton({ label, onClick, icon }: { label: string; onClick: () => void; icon: 'prev' | 'next' }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-500 transition hover:bg-ink-100 hover:text-ink-900">
      <Icon name="chevronDown" className={`h-4 w-4 ${icon === 'prev' ? 'rotate-90' : '-rotate-90'}`} />
    </button>
  );
}

function Stepper({ label, text, onStep }: { label: string; text: string; onStep: (delta: 1 | -1) => void }) {
  const arrow = 'flex h-4 w-full cursor-pointer items-center justify-center rounded text-ink-400 transition hover:bg-ink-100 hover:text-ink-800';
  return (
    <div className="flex w-10 flex-col items-center" role="group" aria-label={label}>
      <button type="button" aria-label={`Increase ${label.toLowerCase()}`} onClick={() => onStep(1)} className={arrow}>
        <Icon name="chevronDown" className="h-3 w-3 rotate-180" />
      </button>
      <span aria-live="polite" className="w-full rounded-lg bg-ink-50 py-0.5 text-center font-display text-base font-bold text-ink-950 ring-1 ring-ink-100">
        {text}
      </span>
      <button type="button" aria-label={`Decrease ${label.toLowerCase()}`} onClick={() => onStep(-1)} className={arrow}>
        <Icon name="chevronDown" className="h-3 w-3" />
      </button>
    </div>
  );
}

/**
 * Styled date (or date and time) picker: a labelled button that opens a calendar popover.
 * Keyboard: arrows move by day/week, PageUp/PageDown by month, Enter/Space picks, Escape closes.
 */
export function DatePicker({ label, value, onChange, withTime = false, error, placeholder }: DatePickerProps) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const focusPending = useRef(false);
  const parsed = parseDateValue(value);
  const today = new Date();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'days' | 'months'>('days');
  /** The highlighted day; its month is the month on screen. */
  const [cursor, setCursor] = useState(today);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  }, []);
  const position = useAnchoredPopover({ open, triggerRef, popoverRef, onDismiss: () => close(false), estimatedHeight: withTime ? 480 : 400, minWidth: 256 });

  const openPicker = () => {
    setCursor(parsed ? new Date(parsed.year, parsed.month, parsed.day) : new Date());
    setMode('days');
    focusPending.current = true;
    setOpen(true);
  };

  // After keyboard navigation (or opening), move focus onto the highlighted day.
  useEffect(() => {
    if (open && mode === 'days' && focusPending.current && position) {
      focusPending.current = false;
      popoverRef.current?.querySelector<HTMLElement>('[data-cursor="true"]')?.focus();
    }
  });

  const emit = (parts: DateParts) => onChange(formatDateValue(parts, withTime));
  const timeOf = (): Pick<DateParts, 'hour' | 'minute'> => (parsed ? { hour: parsed.hour, minute: parsed.minute } : { hour: DEFAULT_HOUR, minute: 0 });

  const pick = (day: Date) => {
    emit({ ...partsFromDate(day), ...(withTime ? timeOf() : { hour: 0, minute: 0 }) });
    setCursor(day);
    if (!withTime) close();
  };

  const stepTime = (field: 'hour12' | 'minute' | 'meridiem', delta: 1 | -1) => {
    const base = parsed ?? { ...partsFromDate(cursor), ...timeOf() };
    let { hour, minute } = base;
    if (field === 'hour12') hour = (((hour % 12) + delta + 12) % 12) + (hour >= 12 ? 12 : 0);
    else if (field === 'minute') minute = (((Math.floor(minute / MINUTE_STEP) + delta) * MINUTE_STEP) % 60 + 60) % 60;
    else hour = (hour + 12) % 24;
    emit({ ...base, hour, minute });
  };

  const onGridKey = (event: KeyboardEvent) => {
    const moves: Record<string, (d: Date) => Date> = {
      ArrowLeft: (d) => addDays(d, -1),
      ArrowRight: (d) => addDays(d, 1),
      ArrowUp: (d) => addDays(d, -7),
      ArrowDown: (d) => addDays(d, 7),
      PageUp: (d) => addMonths(d, -1),
      PageDown: (d) => addMonths(d, 1),
      Home: (d) => addDays(d, -d.getDay()),
      End: (d) => addDays(d, 6 - d.getDay()),
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    focusPending.current = true;
    setCursor((d) => move(d));
  };

  const onPopoverKey = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      // Close only the picker, not a dialog that may contain it.
      event.preventDefault();
      event.nativeEvent.stopPropagation();
      close();
    } else if (event.key === 'Tab') {
      event.preventDefault();
      close();
    }
  };

  const selectedDate = parsed ? new Date(parsed.year, parsed.month, parsed.day) : null;
  const hour12 = parsed ? parsed.hour % 12 || 12 : DEFAULT_HOUR % 12 || 12;
  const isPm = (parsed ? parsed.hour : DEFAULT_HOUR) >= 12;
  const minute = parsed?.minute ?? 0;
  const valueId = `${id}-value`;
  const labelId = `${id}-label`;

  return (
    <div>
      <label id={labelId} htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink-700">
        {label}
      </label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-invalid={error ? true : undefined}
        onClick={() => (open ? close() : openPicker())}
        className={`group flex w-full cursor-pointer items-center gap-2.5 rounded-xl border bg-white px-3.5 py-2.5 text-left text-sm shadow-sm outline-none transition hover:border-ink-300 focus-visible:border-brand-500 focus-visible:ring-4 focus-visible:ring-brand-500/15 ${
          open ? 'border-brand-500 ring-4 ring-brand-500/15' : error ? 'border-rose-400' : 'border-ink-200'
        }`}
      >
        <Icon name="calendar" className={`h-4 w-4 transition ${open ? 'text-brand-600' : 'text-ink-400 group-hover:text-ink-600'}`} />
        <span id={valueId} className={`flex-1 truncate ${parsed ? 'text-ink-900' : 'text-ink-300'}`}>
          {parsed ? displayDateValue(parsed, withTime) : (placeholder ?? (withTime ? 'Select date and time' : 'Select date'))}
        </span>
      </button>
      {error && (
        <p className="mt-1.5 flex items-center gap-1 text-xs font-medium text-rose-600">
          <Icon name="alert" className="h-3.5 w-3.5" />
          {error}
        </p>
      )}

      {open &&
        position &&
        createPortal(
          <div
            ref={popoverRef}
            role="group"
            aria-label={`Choose ${label.toLowerCase()}`}
            onKeyDown={onPopoverKey}
            style={{ left: position.left, minWidth: position.width, top: position.top, bottom: position.bottom, maxHeight: position.maxHeight }}
            className="scroll-thin fixed z-[70] w-64 animate-pop overflow-y-auto rounded-2xl border border-ink-100 bg-white shadow-pop ring-1 ring-ink-950/5"
          >
            <div className="h-1 bg-linear-to-r from-brand-600 via-brand-400 to-gold-400" />
            <div className="p-3">
              <div className="mb-2 flex items-center justify-between">
                {mode === 'days' ? <NavButton label="Previous month" icon="prev" onClick={() => setCursor((d) => addMonths(d, -1))} /> : <NavButton label="Previous year" icon="prev" onClick={() => setCursor((d) => addMonths(d, -12))} />}
                <button
                  type="button"
                  aria-live="polite"
                  onClick={() => setMode(mode === 'days' ? 'months' : 'days')}
                  className="flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-0.5 font-display text-[15px] font-bold text-ink-950 transition hover:bg-ink-100"
                >
                  {mode === 'days' ? monthTitle(cursor) : cursor.getFullYear()}
                  <Icon name="chevronDown" className={`h-3.5 w-3.5 text-ink-400 transition-transform ${mode === 'months' ? 'rotate-180' : ''}`} />
                </button>
                {mode === 'days' ? <NavButton label="Next month" icon="next" onClick={() => setCursor((d) => addMonths(d, 1))} /> : <NavButton label="Next year" icon="next" onClick={() => setCursor((d) => addMonths(d, 12))} />}
              </div>

              {mode === 'months' ? (
                <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Choose month">
                  {MONTHS.map((name, index) => {
                    const current = index === cursor.getMonth();
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={current}
                        onClick={() => {
                          setCursor((d) => new Date(d.getFullYear(), index, Math.min(d.getDate(), new Date(d.getFullYear(), index + 1, 0).getDate())));
                          setMode('days');
                        }}
                        className={`cursor-pointer rounded-lg py-2 text-sm font-semibold transition ${current ? 'bg-brand-700 text-white shadow-sm' : 'text-ink-700 hover:bg-brand-50 hover:text-brand-800'}`}
                      >
                        {name}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div role="group" aria-label={monthTitle(cursor)} onKeyDown={onGridKey}>
                  <div aria-hidden="true" className="mb-1 grid grid-cols-7">
                    {WEEKDAYS.map((d) => (
                      <span key={d} className="py-0.5 text-center text-[10px] font-bold uppercase tracking-wider text-ink-400">
                        {d}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-7">
                    {monthGrid(cursor).map((day) => {
                      const inMonth = day.getMonth() === cursor.getMonth();
                      const selected = selectedDate !== null && isSameDay(day, selectedDate);
                      const isToday = isSameDay(day, today);
                      const isCursor = isSameDay(day, cursor);
                      return (
                        <button
                          key={day.getTime()}
                          type="button"
                          aria-label={fullDate(day)}
                          aria-pressed={selected}
                          aria-current={isToday ? 'date' : undefined}
                          data-cursor={isCursor}
                          tabIndex={isCursor ? 0 : -1}
                          onClick={() => pick(day)}
                          className={`mx-auto flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[13px] transition ${
                            selected
                              ? 'bg-brand-700 font-bold text-white shadow-sm'
                              : `${inMonth ? 'font-medium text-ink-800' : 'text-ink-300'} hover:bg-brand-50 hover:text-brand-800 ${isToday ? 'font-bold text-brand-700 ring-1 ring-gold-400' : ''}`
                          }`}
                        >
                          {day.getDate()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {withTime && (
                <div className="mt-2 flex items-center justify-between rounded-xl bg-ink-50/70 px-3 py-1.5 ring-1 ring-ink-100">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-600">
                    <Icon name="clock" className="text-brand-600" />
                    Time
                  </span>
                  <div className="flex items-center gap-1">
                    <Stepper label="Hour" text={String(hour12)} onStep={(d) => stepTime('hour12', d)} />
                    <span className="pb-0.5 font-display text-base font-bold text-ink-400">:</span>
                    <Stepper label="Minute" text={String(minute).padStart(2, '0')} onStep={(d) => stepTime('minute', d)} />
                    <button
                      type="button"
                      aria-label={`Switch to ${isPm ? 'AM' : 'PM'}`}
                      onClick={() => stepTime('meridiem', 1)}
                      className="ml-1 w-10 cursor-pointer rounded-lg bg-brand-700 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-brand-800"
                    >
                      {isPm ? 'PM' : 'AM'}
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-2 flex items-center justify-between border-t border-ink-100 pt-2">
                <div className="flex gap-1">
                  <button type="button" onClick={() => pick(new Date())} className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-50">
                    Today
                  </button>
                  {value && (
                    <button
                      type="button"
                      onClick={() => {
                        onChange('');
                        close();
                      }}
                      className="cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold text-ink-500 transition hover:bg-ink-100 hover:text-ink-800"
                    >
                      Clear
                    </button>
                  )}
                </div>
                {withTime && (
                  <button type="button" onClick={() => close()} className="cursor-pointer rounded-lg bg-ink-950 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-ink-800">
                    Done
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
