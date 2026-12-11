import cors from 'cors';
import express, { Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './common/config';
import { authRouter } from './modules/auth/auth.routes';
import { eventRouter } from './modules/events/event.routes';
import { bookingRouter } from './modules/bookings/booking.routes';
import { errorHandler, notFoundHandler } from './common/middleware/error-handler';

/** Builds the Express app (no listening, no DB) so tests can import it directly. */
export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: config.corsOrigin, credentials: true }));
  app.use(express.json());
  if (config.env !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/events', eventRouter);
  app.use('/api', bookingRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}



