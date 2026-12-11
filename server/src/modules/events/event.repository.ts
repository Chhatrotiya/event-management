import { FilterQuery, isValidObjectId } from 'mongoose';
import { escapeRegex } from '../../common/utils/escape-regex';
import { Event, EventModel } from './event.model';
import { CreateEventInput, SearchEventsQuery, UpdateEventInput } from './event.validation';

/** Data access for events. */
export const eventRepository = {
  create: (data: CreateEventInput) => EventModel.create(data),

  findById: (id: string) => (isValidObjectId(id) ? EventModel.findById(id) : null),

  /** Upcoming events (starting after now) matching the optional filters, soonest first. */
  findUpcoming: (filters: SearchEventsQuery = {}) => {
    const query: FilterQuery<Event> = { date: { $gt: new Date() } };
    if (filters.from) query.date.$gte = filters.from;
    if (filters.to) query.date.$lte = filters.to;
    if (filters.name) query.name = { $regex: escapeRegex(filters.name), $options: 'i' };
    if (filters.venue) query.venue = { $regex: escapeRegex(filters.venue), $options: 'i' };
    if (filters.category) query.category = filters.category;
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      query.price = {
        ...(filters.minPrice !== undefined && { $gte: filters.minPrice }),
        ...(filters.maxPrice !== undefined && { $lte: filters.maxPrice }),
      };
    }
    return EventModel.find(query).sort({ date: 1 });
  },

  update: (id: string, data: UpdateEventInput) =>
    isValidObjectId(id) ? EventModel.findByIdAndUpdate(id, data, { new: true, runValidators: true }) : null,

  delete: (id: string) => (isValidObjectId(id) ? EventModel.findByIdAndDelete(id) : null),

  findByIds: (ids: string[]) => EventModel.find({ _id: { $in: ids } }),

  /**
   * Atomically takes 	ickets seats, but only if the event has not started and has enough seats.
   * Returns the updated event, or null if the condition failed (nothing is changed then).
   */
  reserveSeats: (id: string, tickets: number) =>
    isValidObjectId(id)
      ? EventModel.findOneAndUpdate(
          { _id: id, date: { $gt: new Date() }, seatsAvailable: { $gte: tickets } },
          { $inc: { seatsAvailable: -tickets } },
          { new: true },
        )
      : null,

  /** Gives seats back (cancellation, or rollback of a failed booking). */
  releaseSeats: (id: string, tickets: number) =>
    EventModel.findByIdAndUpdate(id, { $inc: { seatsAvailable: tickets } }, { new: true }),

  /** Atomically increases seats so concurrent admins cannot overwrite each other. */
  addSeats: (id: string, seats: number) =>
    isValidObjectId(id) ? EventModel.findByIdAndUpdate(id, { $inc: { seatsAvailable: seats } }, { new: true }) : null,
};

