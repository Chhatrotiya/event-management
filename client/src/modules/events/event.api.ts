import { http } from '@/common/api/http';
import type { Event, SearchFilters } from './event.types';

export const listEvents = async () => (await http<{ events: Event[] }>('/api/events')).events;

/**
 * Searches upcoming events. The date inputs give calendar days, so "from" means the start of that
 * day and "to" the end of it (in the visitor's time zone), making both ends inclusive.
 */
export async function searchEvents(filters: SearchFilters): Promise<Event[]> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    if (key === 'from') params.set(key, new Date(`${value}T00:00:00`).toISOString());
    else if (key === 'to') params.set(key, new Date(`${value}T23:59:59.999`).toISOString());
    else params.set(key, value);
  }
  return (await http<{ events: Event[] }>(`/api/events/search?${params}`)).events;
}
