import { Router } from 'express';
import { badRequest, notFound } from '../middleware/errors.js';
import {
  eventCreateSchema,
  eventUpdateSchema,
  createEventRepository
} from '../domain/eventService.js';
import { createBookingService, bookSchema, addSeatsSchema } from '../domain/bookingService.js';

export function createEventRoutes({ db, requireAuth, requireAdmin }) {
  const repo = createEventRepository(db);
  const bookings = createBookingService(db);
  const router = Router();
  router.use(requireAuth);

  const parseSearch = (query) => ({
    q: query.q || null,
    venue: query.venue || null,
    category: query.category || null,
    code: query.code || null,
    minPrice: query.minPrice != null && query.minPrice !== '' ? Number(query.minPrice) : null,
    maxPrice: query.maxPrice != null && query.maxPrice !== '' ? Number(query.maxPrice) : null,
    dateFrom: query.dateFrom || null,
    dateTo: query.dateTo || null
  });

  const validateSearch = (filters) => {
    if (filters.minPrice != null && Number.isNaN(filters.minPrice)) throw badRequest('minPrice must be a number', 'VALIDATION_ERROR');
    if (filters.maxPrice != null && Number.isNaN(filters.maxPrice)) throw badRequest('maxPrice must be a number', 'VALIDATION_ERROR');
    if (filters.dateFrom && Number.isNaN(Date.parse(filters.dateFrom))) throw badRequest('dateFrom must be a valid date', 'VALIDATION_ERROR');
    if (filters.dateTo && Number.isNaN(Date.parse(filters.dateTo))) throw badRequest('dateTo must be a valid date', 'VALIDATION_ERROR');
    return filters;
  };
  router.get('/search', (req, res, next) => {
    try {
      const events = repo.searchEvents(validateSearch(parseSearch(req.query)));
      res.json({ events });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', requireAdmin, (req, res, next) => {
    try {
      const parsed = eventCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw badRequest(parsed.error.issues[0].message, 'VALIDATION_ERROR');
      }
      res.status(201).json(repo.create(parsed.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/', (_req, res) => {
    res.json({ events: repo.listUpcoming() });
  });

  router.put('/:id', requireAdmin, (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) throw badRequest('Event id must be a number', 'VALIDATION_ERROR');

      const parsed = eventUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw badRequest(parsed.error.issues[0].message, 'VALIDATION_ERROR');
      }
      res.json(repo.update(id, parsed.data));
    } catch (error) {
      next(error);
    }
  });

  router.delete('/:id', requireAdmin, (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) throw badRequest('Event id must be a number', 'VALIDATION_ERROR');
      repo.remove(id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/book', (req, res, next) => {
    try {
      const parsed = bookSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest(parsed.error.issues[0].message, 'VALIDATION_ERROR');
      const result = bookings.book(Number(req.params.id), req.user.id, parsed.data.tickets);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  });

  router.post('/:id/add-seats', requireAdmin, (req, res, next) => {
    try {
      const parsed = addSeatsSchema.safeParse(req.body);
      if (!parsed.success) throw badRequest(parsed.error.issues[0].message, 'VALIDATION_ERROR');
      res.json(bookings.addSeats(Number(req.params.id), parsed.data.seats));
    } catch (error) {
      next(error);
    }
  });

  const notFoundHandler = () => {
    throw notFound('Route not found', 'ROUTE_NOT_FOUND');
  };
  router.use(notFoundHandler);

  return router;
}