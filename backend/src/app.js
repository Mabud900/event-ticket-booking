import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler.js';
import { createAuthRouter } from './routes/auth.js';
import { createEventRoutes } from './routes/events.js';
import { createBookingRoutes } from './routes/bookings.js';
import { requireAuth, requireAdmin } from './middleware/auth.js';
import { config } from './config.js';

export function createApp({ db, jwtSecret = config.jwtSecret, extraRoutes }) {
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter({ db, jwtSecret }));

  const auth = requireAuth(jwtSecret);
  app.use('/api/events', createEventRoutes({ db, requireAuth: auth, requireAdmin }));
  app.use('/api/bookings', createBookingRoutes({ db, requireAuth: auth }));

  if (extraRoutes) {
    extraRoutes(app, { requireAuth: auth, requireAdmin, db, jwtSecret });
  }

  app.use(errorHandler);

  return app;
}