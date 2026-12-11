const pad = (n: number) => String(n).padStart(2, '0');

/** A calendar value as the form inputs store it: "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm" (local time, no zone). */
export interface DateParts {
  year: number;
  /** 0-11, like Date#getMonth. */
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const PATTERN = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;

/** Parses a picker value; returns null for empty or malformed input. */
export function parseDateValue(value: string): DateParts | null {
  const match = PATTERN.exec(value);
  if (!match) return null;
  const [, y, m, d, h = '0', min = '0'] = match;
  const parts = { year: Number(y), month: Number(m) - 1, day: Number(d), hour: Number(h), minute: Number(min) };
  // Reject impossible dates such as 2027-02-31 instead of silently rolling them over.
  const check = new Date(parts.year, parts.month, parts.day);
  return check.getMonth() === parts.month && check.getDate() === parts.day ? parts : null;
}

export function formatDateValue(parts: DateParts, withTime: boolean): string {
  const date = `${parts.year}-${pad(parts.month + 1)}-${pad(parts.day)}`;
  return withTime ? `${date}T${pad(parts.hour)}:${pad(parts.minute)}` : date;
}

export const partsFromDate = (date: Date, hour = 0, minute = 0): DateParts => ({ year: date.getFullYear(), month: date.getMonth(), day: date.getDate(), hour, minute });

export const isSameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Moves by whole months, clamping the day (31 Jan + 1 month = 28/29 Feb, never March). */
export function addMonths(date: Date, delta: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(date.getDate(), lastDay));
}

export const addDays = (date: Date, delta: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta);

/** The six weeks (Sunday first) that cover the month of `date`, including spill-over days from its neighbours. */
export function monthGrid(date: Date): Date[] {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const start = addDays(first, -first.getDay());
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** e.g. "15 Jan 2027" or "15 Jan 2027, 5:30 pm". */
export function displayDateValue(parts: DateParts, withTime: boolean): string {
  const date = new Date(parts.year, parts.month, parts.day, parts.hour, parts.minute);
  const day = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  if (!withTime) return day;
  return `${day}, ${date.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`;
}
