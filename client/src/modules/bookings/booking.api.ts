import { http } from '@/common/api/http';
import type { Booking } from './booking.types';

export const bookTickets = async (eventId: string, tickets: number) =>
  (await http<{ booking: Booking }>(`/api/events/${eventId}/book`, { method: 'POST', body: { tickets } })).booking;
