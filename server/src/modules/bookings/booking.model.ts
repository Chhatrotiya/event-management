import { HydratedDocument, InferSchemaType, Schema, model } from 'mongoose';

export const BOOKING_STATUSES = ['confirmed', 'cancelled'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

const bookingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    eventId: { type: Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    tickets: { type: Number, required: true, min: 1, validate: Number.isInteger },
    // Price per ticket at the moment of booking; later price changes do not affect it.
    pricePerTicket: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: BOOKING_STATUSES, default: 'confirmed', required: true },
    bookedAt: { type: Date, default: Date.now, required: true },
    cancelledAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export type Booking = InferSchemaType<typeof bookingSchema>;
export type BookingDocument = HydratedDocument<Booking>;
export const BookingModel = model<Booking>('Booking', bookingSchema);
