import { z } from 'zod';
import { conflict, notFound, badRequest } from '../middleware/errors.js';

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];

export const eventCreateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Event code must be at least 3 characters')
    .max(20)
    .regex(/^[A-Z0-9-]+$/, 'Event code must be uppercase letters, digits and dashes'),
  name: z.string().trim().min(1, 'Name is required').max(150),
  venue: z.string().trim().min(1, 'Venue is required').max(150),
  category: z.enum(CATEGORIES, { message: 'Category must be one of: ' + CATEGORIES.join(', ') }),
  dateTime: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'dateTime must be a valid ISO-8601 date')
    .refine((v) => Date.parse(v) > Date.now(), 'Event dateTime must be in the future'),
  price: z.number({ invalid_type_error: 'Price must be a number' }).min(0, 'Price cannot be negative'),
  seatsAvailable: z
    .number({ invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(0, 'Seats cannot be negative')
});
export const eventUpdateSchema = eventCreateSchema
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'Nothing to update' });

export const toEventDTO = (row) => ({
  id: Number(row.id),
  code: row.code,
  name: row.name,
  venue: row.venue,
  category: row.category,
  dateTime: row.date_time,
  price: row.price,
  seatsAvailable: Number(row.seats_available),
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export function createEventRepository(db) {
  const insert = db.prepare(
    `INSERT INTO events (code, name, venue, category, date_time, price, seats_available)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const update = db.prepare(
    `UPDATE events
     SET code = ?, name = ?, venue = ?, category = ?, date_time = ?, price = ?, seats_available = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  );
  const byId = db.prepare('SELECT * FROM events WHERE id = ?');
  const byCode = db.prepare('SELECT id FROM events WHERE code = ?');
  const deleteStmt = db.prepare('DELETE FROM events WHERE id = ?');
  const listUpcoming = db.prepare(
    `SELECT * FROM events WHERE date_time > ? ORDER BY date_time ASC`
  );
  const search = db.prepare(
    `SELECT * FROM events
     WHERE date_time > ?
       AND ( (? IS NULL OR instr(lower(name), lower(?)) > 0) )
       AND ( (? IS NULL OR instr(lower(venue), lower(?)) > 0) )
       AND ( (? IS NULL OR category = ?) )
       AND ( (? IS NULL OR instr(lower(code), lower(?)) > 0) )
       AND ( (? IS NULL OR price >= ?) )
       AND ( (? IS NULL OR price <= ?) )
       AND ( (? IS NULL OR date_time >= ?) )
       AND ( (? IS NULL OR date_time <= ?) )
     ORDER BY date_time ASC`
  );
  const decrementSeats = db.prepare(
    `UPDATE events SET seats_available = seats_available - ? WHERE id = ? AND seats_available >= ?`
  );
  const addSeats = db.prepare(
    `UPDATE events SET seats_available = seats_available + ?, updated_at = datetime('now') WHERE id = ?`
  );
  const returnSeats = db.prepare(
    `UPDATE events SET seats_available = seats_available + ? WHERE id = ?`
  );

  return {
    create(data) {
      const clash = byCode.get(data.code);
      if (clash) throw conflict(`Event code "${data.code}" already exists`, 'EVENT_CODE_TAKEN');
      const r = insert.run(
        data.code, data.name, data.venue, data.category,
        new Date(data.dateTime).toISOString(), data.price, data.seatsAvailable
      );
      return toEventDTO(byId.get(Number(r.lastInsertRowid)));
    },

    findById(id) {
      const row = byId.get(id);
      return row ? toEventDTO(row) : null;
    },

    update(id, data) {
      const current = byId.get(id);
      if (!current) throw notFound('Event not found', 'EVENT_NOT_FOUND');

      const next = {
        code: data.code ?? current.code,
        name: data.name ?? current.name,
        venue: data.venue ?? current.venue,
        category: data.category ?? current.category,
        dateTime: data.dateTime ?? current.date_time,
        price: data.price ?? current.price,
        seatsAvailable: data.seatsAvailable ?? current.seats_available
      };

      if (next.code !== current.code) {
        const clash = byCode.get(next.code);
        if (clash) throw conflict(`Event code "${next.code}" already exists`, 'EVENT_CODE_TAKEN');
      }

      update.run(
        next.code, next.name, next.venue, next.category,
        new Date(next.dateTime).toISOString(), next.price, next.seatsAvailable, id
      );
      return toEventDTO(byId.get(id));
    },

    remove(id) {
      const current = byId.get(id);
      if (!current) throw notFound('Event not found', 'EVENT_NOT_FOUND');
      deleteStmt.run(id);
    },

    listUpcoming() {
      return listUpcoming.all(new Date().toISOString()).map(toEventDTO);
    },

    searchEvents({ q, venue, category, code, minPrice, maxPrice, dateFrom, dateTo }) {
      const rows = search.all(
        new Date().toISOString(),
        q ?? null, q ?? null,
        venue ?? null, venue ?? null,
        category ?? null, category ?? null,
        code ?? null, code ?? null,
        minPrice ?? null, minPrice ?? null,
        maxPrice ?? null, maxPrice ?? null,
        dateFrom ?? null, dateFrom ?? null,
        dateTo ?? null, dateTo ?? null
      );
      return rows.map(toEventDTO);
    },
    decrementSeats(eventId, count) {
      const r = decrementSeats.run(count, eventId, count);
      return Number(r.changes);
    },

    addSeats(eventId, count) {
      addSeats.run(count, eventId);
    },
    returnSeats(eventId, count) {
      returnSeats.run(count, eventId);
    }
  };
}