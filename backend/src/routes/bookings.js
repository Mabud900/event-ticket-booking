import { Router } from 'express';
import { badRequest } from '../middleware/errors.js';
import { createBookingService, bookSchema } from '../domain/bookingService.js';

export function createBookingRoutes({ db, requireAuth }) {
  const service = createBookingService(db);
  const router = Router();
  router.use(requireAuth);

  router.get('/me', (req, res) => {
    res.json({ bookings: service.listForUser(req.user.id) });
  });

  router.post('/:id/cancel', (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) throw badRequest('Booking id must be a number', 'VALIDATION_ERROR');
      res.json(service.cancel(id, req.user.id));
    } catch (error) {
      next(error);
    }
  });

  return router;
}