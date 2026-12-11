import { Router } from 'express';
import { validateBody } from '../../common/middleware/validate';
import { authenticate, requireRole } from '../auth/auth.middleware';
import { bookingController } from './booking.controller';
import { bookTicketsSchema } from './booking.validation';

/** Mounted at `/api`; spans both `/events/:id/book` and `/bookings/*`. */
export const bookingRouter = Router();

bookingRouter.post('/events/:id/book', authenticate, requireRole('user'), validateBody(bookTicketsSchema), bookingController.book);
bookingRouter.get('/bookings/me', authenticate, requireRole('user'), bookingController.listMine);
bookingRouter.post('/bookings/:id/cancel', authenticate, requireRole('user'), bookingController.cancel);
