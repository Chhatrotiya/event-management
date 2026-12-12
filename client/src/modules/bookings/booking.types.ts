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

/** A booking as the admin sees it for one event, with the user who made it. */
export interface EventBooking {
  id: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  user: { id: string; name: string; email: string };
}

export interface EventBookingSummary {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  /** Confirmed bookings only. */
  ticketsSold: number;
  revenue: number;
}

export interface EventBookings {
  event: Event;
  summary: EventBookingSummary;
  bookings: EventBooking[];
}
