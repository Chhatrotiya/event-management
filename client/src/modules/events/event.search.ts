import type { Event, SearchFilters } from './event.types';

/** Filters chosen in the Filters panel and sent to the server (the text search is done on the page). */
export type PanelFilters = Pick<SearchFilters, 'category' | 'minPrice' | 'maxPrice' | 'from' | 'to'>;

/** Case-insensitive match of one search box against the event name, venue (city) and code. */
export function matchesQuery(event: Event, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [event.name, event.venue, event.code].some((field) => field.toLowerCase().includes(q));
}

/** How many filters in the panel are set, shown as a badge on the Filters button. */
export const countFilters = (filters: PanelFilters): number =>
  [filters.category, filters.minPrice || filters.maxPrice, filters.from || filters.to].filter(Boolean).length;
