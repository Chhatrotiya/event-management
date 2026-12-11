import { Request, Response } from 'express';
import { parseOrThrow } from '../../common/middleware/validate';
import { eventService } from './event.service';
import { searchQuerySchema } from './event.validation';

/** Thin HTTP layer for events; request bodies are already validated by route middleware. */
export const eventController = {
  create: async (req: Request, res: Response) => {
    res.status(201).json({ event: await eventService.create(req.body) });
  },
  list: async (_req: Request, res: Response) => {
    res.json({ events: await eventService.list() });
  },
  search: async (req: Request, res: Response) => {
    // Express 5 makes req.query read-only, so it is parsed here rather than in middleware.
    res.json({ events: await eventService.list(parseOrThrow(searchQuerySchema, req.query)) });
  },
  update: async (req: Request, res: Response) => {
    res.json({ event: await eventService.update(String(req.params.id), req.body) });
  },
  remove: async (req: Request, res: Response) => {
    await eventService.remove(String(req.params.id));
    res.status(204).end();
  },
  addSeats: async (req: Request, res: Response) => {
    res.json({ event: await eventService.addSeats(String(req.params.id), req.body.seats) });
  },
};
