import { Router } from 'express';
import { validateBody } from '../../common/middleware/validate';
import { authenticate, requireRole } from '../auth/auth.middleware';
import { bookingController } from './booking.controller';
import { bookTicketsSchema } from './booking.validation';

/** Mounted at `/api`; spans both `/events/:id/book` and `/bookings/*`. Any signed-in user, admins included, can book. */
export const bookingRouter = Router();

bookingRouter.post('/events/:id/book', authenticate, validateBody(bookTicketsSchema), bookingController.book);
bookingRouter.get('/events/:id/bookings', authenticate, requireRole('admin'), bookingController.listForEvent);
bookingRouter.get('/bookings/me', authenticate, bookingController.listMine);
bookingRouter.post('/bookings/:id/cancel', authenticate, bookingController.cancel);
