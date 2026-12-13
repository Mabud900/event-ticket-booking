import { z } from 'zod';
import { badRequest, notFound, forbidden, conflict } from '../middleware/errors.js';
import { createEventRepository } from './eventService.js';


export const bookSchema = z.object({
  tickets: z
    .number({ invalid_type_error: 'tickets must be a number' })
    .int('tickets must be a whole number')
    .min(1, 'tickets must be at least 1')
});

export const addSeatsSchema = z.object({
  seats: z
    .number({ invalid_type_error: 'seats must be a number' })
    .int('seats must be a whole number')
    .min(1, 'seats must be at least 1')
});

export const toBookingDTO = (row) => ({
  id: Number(row.id),
  eventId: Number(row.event_id),
  tickets: Number(row.tickets),
  totalPrice: Number(row.total_price),
  bookedAt: row.booked_at,
  status: row.status,
  event: {
    id: Number(row.event_id),
    code: row.code,
    name: row.name,
    venue: row.venue,
    category: row.category,
    dateTime: row.date_time,
    price: row.price
  }
});

export function createBookingService(db) {
  const events = createEventRepository(db);

  const insertBooking = db.prepare(
    `INSERT INTO bookings (user_id, event_id, tickets, total_price)
     VALUES (?, ?, ?, ?)`
  );
  const bookingById = db.prepare('SELECT * FROM bookings WHERE id = ?');
  const bookingsByUser = db.prepare(
    `SELECT b.*, e.code, e.name, e.venue, e.category, e.date_time, e.price
     FROM bookings b JOIN events e ON e.id = b.event_id
     WHERE b.user_id = ?
     ORDER BY b.booked_at DESC, b.id DESC`
  );
  const markCancelled = db.prepare(
    `UPDATE bookings SET status = 'cancelled' WHERE id = ?`
  );

  function getEventOr404(eventId) {
    const event = events.findById(eventId);
    if (!event) throw notFound('Event not found', 'EVENT_NOT_FOUND');
    return event;
  }
  const asUserId = (value) => Number(value);
  function joinedRow(bookingRow, event) {
    return {
      ...bookingRow,
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      date_time: event.dateTime,
      price: event.price
    };
  }

  function inTransaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  return {
    book(eventId, userId, tickets) {
      userId = asUserId(userId);
      const event = getEventOr404(eventId);

      if (Date.parse(event.dateTime) <= Date.now()) {
        throw badRequest('This event has already started or finished', 'EVENT_ALREADY_STARTED');
      }
      if (tickets > event.seatsAvailable) {
        throw badRequest(
          `Not enough seats available: only ${event.seatsAvailable} left, requested ${tickets}`,
          'NOT_ENOUGH_SEATS'
        );
      }

      const totalPrice = Math.round(event.price * tickets * 100) / 100;

      const bookingId = inTransaction(() => {
        const changed = events.decrementSeats(eventId, tickets);
        if (changed !== 1) {
          throw badRequest('Not enough seats available', 'NOT_ENOUGH_SEATS');
        }
        const r = insertBooking.run(userId, eventId, tickets, totalPrice);
        return Number(r.lastInsertRowid);
      });

      const fresh = events.findById(eventId);
      return {
        booking: toBookingDTO(joinedRow(bookingById.get(bookingId), fresh)),
        event: fresh
      };
    },
    addSeats(eventId, seats) {
      const event = getEventOr404(eventId);
      events.addSeats(eventId, seats);
      return events.findById(eventId);
    },
    listForUser(userId) {
      return bookingsByUser.all(asUserId(userId)).map(toBookingDTO);
    },

    cancel(bookingId, userId) {
      userId = asUserId(userId);
      const row = bookingById.get(bookingId);
      if (!row) throw notFound('Booking not found', 'BOOKING_NOT_FOUND');
      if (row.user_id !== userId) {
        throw forbidden('You can only cancel your own booking', 'NOT_YOUR_BOOKING');
      }
      if (row.status === 'cancelled') {
        throw conflict('This booking is already cancelled', 'ALREADY_CANCELLED');
      }

      const event = events.findById(row.event_id);
      if (Date.parse(event.dateTime) <= Date.now()) {
        throw badRequest('The event has already started — booking can no longer be cancelled', 'EVENT_ALREADY_STARTED');
      }

      inTransaction(() => {
        markCancelled.run(bookingId);
        events.returnSeats(row.event_id, row.tickets);
      });

      const updated = bookingById.get(bookingId);
      return { booking: toBookingDTO(joinedRow(updated, events.findById(row.event_id))) };
    }
  };
}
