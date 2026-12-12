import { ConflictError, ForbiddenError, NotFoundError } from '../../common/errors';
import { EventDocument } from '../events/event.model';
import { toPublicEvent, PublicEvent as PublicEventSummary } from '../events/event.service';
import { eventRepository } from '../events/event.repository';
import { BookingDocument } from './booking.model';
import { bookingRepository } from './booking.repository';

export interface PublicBooking {
  id: string;
  eventId: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  status: string;
  bookedAt: string;
  cancelledAt: string | null;
  /** True while the booking is confirmed and its event has not started. */
  canCancel: boolean;
  event: { id: string; code: string; name: string; venue: string; category: string; date: string };
}

export interface EventBooking {
  id: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  status: string;
  bookedAt: string;
  cancelledAt: string | null;
  user: { id: string; name: string; email: string };
}

export interface EventBookingSummary {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  /** Tickets in confirmed bookings only. */
  ticketsSold: number;
  /** Money from confirmed bookings only. */
  revenue: number;
}

const hasStarted = (event: EventDocument) => event.date.getTime() <= Date.now();

/** Rounds to cents so e.g. 33.33 x 3 is 99.99 rather than 99.99000000000001. */
const roundMoney = (amount: number) => Math.round(amount * 100) / 100;

export const toPublicBooking = (booking: BookingDocument, event: EventDocument): PublicBooking => ({
  id: booking.id,
  eventId: event.id,
  tickets: booking.tickets,
  pricePerTicket: booking.pricePerTicket,
  totalPrice: booking.totalPrice,
  status: booking.status,
  bookedAt: booking.bookedAt.toISOString(),
  cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
  canCancel: booking.status === 'confirmed' && !hasStarted(event),
  event: {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    date: event.date.toISOString(),
  },
});

export const bookingService = {
  /** Admin view: who booked this event, with a summary. Cancelled bookings are listed but not counted in sales. */
  async listForEvent(eventId: string): Promise<{ event: PublicEventSummary; summary: EventBookingSummary; bookings: EventBooking[] }> {
    const event = await eventRepository.findById(eventId);
    if (!event) throw new NotFoundError('Event not found');
    const rows = await bookingRepository.findByEventWithUser(eventId);

    const bookings: EventBooking[] = rows.map((b) => ({
      id: b.id,
      tickets: b.tickets,
      pricePerTicket: b.pricePerTicket,
      totalPrice: b.totalPrice,
      status: b.status,
      bookedAt: b.bookedAt.toISOString(),
      cancelledAt: b.cancelledAt ? b.cancelledAt.toISOString() : null,
      user: { id: b.userId?.id ?? '', name: b.userId?.name ?? 'Deleted user', email: b.userId?.email ?? '' },
    }));
    const confirmed = rows.filter((b) => b.status === 'confirmed');
    const summary: EventBookingSummary = {
      totalBookings: rows.length,
      confirmedBookings: confirmed.length,
      cancelledBookings: rows.length - confirmed.length,
      ticketsSold: confirmed.reduce((sum, b) => sum + b.tickets, 0),
      revenue: roundMoney(confirmed.reduce((sum, b) => sum + b.totalPrice, 0)),
    };
    return { event: toPublicEvent(event), summary, bookings };
  },

  /**
   * Books tickets. Seats are reserved with one conditional atomic update (event not started AND
   * enough seats), so concurrent requests can never oversell. If saving the booking then fails,
   * the seats are released again.
   */
  async book(userId: string, eventId: string, tickets: number): Promise<PublicBooking> {
    const event = await eventRepository.reserveSeats(eventId, tickets);
    if (!event) throw await explainReservationFailure(eventId, tickets);

    try {
      const booking = await bookingRepository.create({
        userId,
        eventId,
        tickets,
        pricePerTicket: event.price,
        totalPrice: roundMoney(event.price * tickets),
      });
      return toPublicBooking(booking, event);
    } catch (err) {
      await eventRepository.releaseSeats(eventId, tickets);
      throw err;
    }
  },

  async listForUser(userId: string): Promise<PublicBooking[]> {
    const bookings = await bookingRepository.findByUser(userId);
    const events = await eventRepository.findByIds([...new Set(bookings.map((b) => String(b.eventId)))]);
    const eventsById = new Map(events.map((e) => [e.id, e]));
    // Events with bookings cannot be deleted, so every booking has its event.
    return bookings.map((b) => toPublicBooking(b, eventsById.get(String(b.eventId))!));
  },

  /** Cancels the caller's own booking before the event starts and returns its tickets. */
  async cancel(userId: string, bookingId: string): Promise<PublicBooking> {
    const booking = await bookingRepository.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found');
    if (String(booking.userId) !== userId) throw new ForbiddenError('You can only cancel your own bookings');
    if (booking.status === 'cancelled') throw new ConflictError('Booking is already cancelled');

    const event = await eventRepository.findById(String(booking.eventId));
    if (!event) throw new NotFoundError('Event not found');
    if (hasStarted(event)) throw new ConflictError('Event has already started; the booking can no longer be cancelled');

    // Only the request that wins this atomic flip may return the seats.
    const cancelled = await bookingRepository.markCancelled(bookingId);
    if (!cancelled) throw new ConflictError('Booking is already cancelled');
    const updatedEvent = (await eventRepository.releaseSeats(String(booking.eventId), booking.tickets)) ?? event;
    return toPublicBooking(cancelled, updatedEvent);
  },
};

/** Works out why the atomic reservation failed so the client gets a precise message. */
async function explainReservationFailure(eventId: string, tickets: number) {
  const event = await eventRepository.findById(eventId);
  if (!event) return new NotFoundError('Event not found');
  if (hasStarted(event)) return new ConflictError('Event has already started');
  if (event.seatsAvailable === 0) return new ConflictError('Event is sold out');
  return new ConflictError(
    event.seatsAvailable < tickets
      ? `Only ${event.seatsAvailable} seats are available`
      : 'Seats changed while booking, please try again',
  );
}
