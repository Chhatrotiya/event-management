import { HydratedDocument, InferSchemaType, Schema, model } from 'mongoose';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'] as const;
export type EventCategory = (typeof EVENT_CATEGORIES)[number];

const eventSchema = new Schema(
  {
    // Business identifier; unique and always stored upper-case so "rk-1" and "RK-1" collide.
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    category: { type: String, enum: EVENT_CATEGORIES, required: true },
    date: { type: Date, required: true, index: true },
    price: { type: Number, required: true, min: 0 },
    seatsAvailable: { type: Number, required: true, min: 0, validate: Number.isInteger },
  },
  { timestamps: true },
);

export type Event = InferSchemaType<typeof eventSchema>;
export type EventDocument = HydratedDocument<Event>;
export const EventModel = model<Event>('Event', eventSchema);

