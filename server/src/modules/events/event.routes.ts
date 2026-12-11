import { Router } from 'express';
import { validateBody } from '../../common/middleware/validate';
import { authenticate, requireRole } from '../auth/auth.middleware';
import { eventController } from './event.controller';
import { addSeatsSchema, createEventSchema, updateEventSchema } from './event.validation';

export const eventRouter = Router();

// Every event route is protected; mutations are admin-only.
eventRouter.use(authenticate);

eventRouter.get('/', eventController.list);
eventRouter.get('/search', eventController.search); // must stay before '/:id'
eventRouter.post('/', requireRole('admin'), validateBody(createEventSchema), eventController.create);
eventRouter.put('/:id', requireRole('admin'), validateBody(updateEventSchema), eventController.update);
eventRouter.delete('/:id', requireRole('admin'), eventController.remove);
eventRouter.post('/:id/add-seats', requireRole('admin'), validateBody(addSeatsSchema), eventController.addSeats);
