import type { Event } from '@/modules/events/event.types';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  eventId: string;
  tickets: number;
  /** Ticket price at the time of booking. */
  pricePerTicket: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  /** True while the booking is confirmed and its event has not started. */
  canCancel: boolean;
  event: Pick<Event, 'id' | 'code' | 'name' | 'venue' | 'category' | 'date'>;
}
