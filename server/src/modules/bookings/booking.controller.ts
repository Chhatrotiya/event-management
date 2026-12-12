import { Request, Response } from 'express';
import { bookingService } from './booking.service';

export const bookingController = {
  book: async (req: Request, res: Response) => {
    const booking = await bookingService.book(req.auth!.userId, String(req.params.id), req.body.tickets);
    res.status(201).json({ booking });
  },
  listMine: async (req: Request, res: Response) => {
    res.json({ bookings: await bookingService.listForUser(req.auth!.userId) });
  },
  listForEvent: async (req: Request, res: Response) => {
    res.json(await bookingService.listForEvent(String(req.params.id)));
  },
  cancel: async (req: Request, res: Response) => {
    res.json({ booking: await bookingService.cancel(req.auth!.userId, String(req.params.id)) });
  },
};
