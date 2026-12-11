import { http } from '@/common/api/http';
import type { Booking } from './booking.types';

export const bookTickets = async (eventId: string, tickets: number) =>
  (await http<{ booking: Booking }>(`/api/events/${eventId}/book`, { method: 'POST', body: { tickets } })).booking;

export const listMyBookings = async () => (await http<{ bookings: Booking[] }>('/api/bookings/me')).bookings;

export const cancelBooking = async (bookingId: string) =>
  (await http<{ booking: Booking }>(`/api/bookings/${bookingId}/cancel`, { method: 'POST' })).booking;