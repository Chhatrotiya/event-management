import { isValidObjectId } from 'mongoose';
import { UserDocument } from '../users/user.model';
import { BookingModel } from './booking.model';

/** Data access for bookings. */
export const bookingRepository = {
  create: (data: { userId: string; eventId: string; tickets: number; pricePerTicket: number; totalPrice: number }) =>
    BookingModel.create(data),

  findById: (id: string) => (isValidObjectId(id) ? BookingModel.findById(id) : null),

  findByUser: (userId: string) => BookingModel.find({ userId }).sort({ bookedAt: -1 }),

  /** Bookings of one event with the booking user attached, newest first. */
  findByEventWithUser: (eventId: string) =>
    BookingModel.find({ eventId }).sort({ bookedAt: -1 }).populate<{ userId: UserDocument | null }>('userId'),

  existsForUser: async (eventId: string, userId: string) =>
    isValidObjectId(userId) && (await BookingModel.exists({ eventId, userId })) !== null,

  existsForEvent: async (eventId: string) => (await BookingModel.exists({ eventId })) !== null,

  /**
   * Flips a confirmed booking to cancelled. Returns null if it was no longer confirmed, so
   * when several cancel requests race exactly one of them wins.
   */
  markCancelled: (id: string) =>
    BookingModel.findOneAndUpdate({ _id: id, status: 'confirmed' }, { status: 'cancelled', cancelledAt: new Date() }, { new: true }),
};
