import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTestDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';
import { createAdmin, createEvent, createUser, farFuture } from './helpers.js';

let app;
let db;
let adminToken;
let userToken;
let otherUserToken;
let user;
let otherUser;

beforeAll(async () => {
  db = createTestDatabase();
  migrate(db);
  app = createApp({ db });

  const admin = await createAdmin(app, db, { email: 'admin@bookings.test' });
  adminToken = admin.token;

  const first = await createUser(app, { email: 'booker@bookings.test' });
  user = first.user; 
  userToken = first.token;
  const second = await createUser(app, { email: 'other@bookings.test' });
  otherUser = second.user;
  otherUserToken = second.token;
});

afterAll(() => {
  db?.close();
});
async function seedEvent(overrides = {}) {
  const res = await createEvent(app, adminToken, {
    name: 'Bookable Event',
    venue: 'Test Hall',
    category: 'concert',
    price: 100,
    seatsAvailable: 10,
    dateTime: farFuture(15),
    ...overrides
  });
  if (res.status !== 201) throw new Error(`seedEvent failed: ${JSON.stringify(res.body)}`);
  return res.body;
}

describe('POST /api/events/:id/book', () => {
  it('books tickets, decrements seats, and stores total price at booking time', async () => {
    const event = await seedEvent({ code: 'BOOK-1', price: 250, seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.booking).toMatchObject({
      eventId: event.id,
      tickets: 3,
      totalPrice: 750,
      status: 'confirmed'
    });
    expect(res.body.booking.userId).toBeUndefined();
    expect(res.body.event.seatsAvailable).toBe(7);

    const list = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    expect(list.body.bookings.length).toBe(1);
  });

  it('rejects 0 tickets with 400 and does not change seats', async () => {
    const event = await seedEvent({ code: 'BOOK-2' });
    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 0 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const after = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    const ev = after.body.events.find((e) => e.id === event.id);
    expect(ev.seatsAvailable).toBe(10);
  });

  it('rejects a non-integer ticket count with 400', async () => {
    const event = await seedEvent({ code: 'BOOK-3' });
    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2.5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects booking more tickets than seats available with 400', async () => {
    const event = await seedEvent({ code: 'BOOK-4', seatsAvailable: 5 });
    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 6 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOT_ENOUGH_SEATS');
    expect(res.body.error.message).toMatch(/seats/i);
  });

  it('rejects a sold-out event with 400 and a clear error', async () => {
    const event = await seedEvent({ code: 'BOOK-5', seatsAvailable: 1 });
    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const res = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('NOT_ENOUGH_SEATS');
  });

  it('rejects booking a past event with 400', async () => {

    const info = db.prepare(
      `INSERT INTO events (code, name, venue, category, date_time, price, seats_available)
       VALUES ('BOOK-PAST', 'Ghost Concert', 'Old Hall', 'concert', ?, 100, 10)`
    ).run(new Date(Date.now() - 48 * 3600 * 1000).toISOString());
    const eventId = Number(info.lastInsertRowid);

    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('404s when the event does not exist', async () => {
    const res = await request(app)
      .post('/api/events/999999/book')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
    expect(res.status).toBe(404);
  });

  it('requires auth', async () => {
    const event = await seedEvent({ code: 'BOOK-6' });
    const res = await request(app).post(`/api/events/${event.id}/book`).send({ tickets: 1 });
    expect(res.status).toBe(401);
  });
});

describe('POST /api/events/:id/add-seats (admin only)', () => {
  it('adds seats and returns the updated event', async () => {
    const event = await seedEvent({ code: 'SEAT-1', seatsAvailable: 10 });
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 50 });

    expect(res.status).toBe(200);
    expect(res.body.seatsAvailable).toBe(60);
  });

  it('rejects a non-admin with 403', async () => {
    const event = await seedEvent({ code: 'SEAT-2' });
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ seats: 10 });
    expect(res.status).toBe(403);
  });

  it('rejects a non-positive seat count with 400', async () => {
    const event = await seedEvent({ code: 'SEAT-3' });
    const res = await request(app)
      .post(`/api/events/${event.id}/add-seats`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ seats: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/bookings/me', () => {
  it('lists only the logged-in user bookings (never other users)', async () => {
    const event = await seedEvent({ code: 'ME-1', price: 50 });
    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2 });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    const other = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${otherUserToken}`);

    expect(res.status).toBe(200);
    expect(res.body.bookings.length).toBeGreaterThanOrEqual(1);
    expect(other.body.bookings.filter((b) => b.eventId === event.id)).toHaveLength(0);
  });

  it('includes event details on each booking', async () => {
    const event = await seedEvent({ code: 'ME-2', name: 'Detailed Event' });
    await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const res = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    const mine = res.body.bookings.find((b) => b.eventId === event.id);
    expect(mine.event.name).toBe('Detailed Event');
    expect(mine.totalPrice).toBe(100);
  });

  it('requires auth', async () => {
    const res = await request(app).get('/api/bookings/me');
    expect(res.status).toBe(401);
  });
});

describe('POST /api/bookings/:id/cancel', () => {
  it('cancels a booking and returns tickets to the event', async () => {
    const event = await seedEvent({ code: 'CXL-1', seatsAvailable: 10 });
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    const bookingId = booked.body.booking.id;

    const res = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.booking.status).toBe('cancelled');

    const after = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);
    const ev = after.body.events.find((e) => e.id === event.id);
    expect(ev.seatsAvailable).toBe(10); // 10 - 4 + 4
  });

  it('rejects cancellation by a different user with 403', async () => {
    const event = await seedEvent({ code: 'CXL-2' });
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    const res = await request(app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(res.status).toBe(403);
  });

  it('rejects cancelling twice with 409', async () => {
    const event = await seedEvent({ code: 'CXL-3' });
    const booked = await request(app)
      .post(`/api/events/${event.id}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });

    await request(app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    const second = await request(app)
      .post(`/api/bookings/${booked.body.booking.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('ALREADY_CANCELLED');
  });

  it('rejects cancelling once the event has started with 400', async () => {
    // Book on a live event inserted directly into the DB.
    const info = db.prepare(
      `INSERT INTO events (code, name, venue, category, date_time, price, seats_available)
       VALUES ('CXL-LIVE', 'Live Now', 'Main Stage', 'concert', ?, 80, 10)`
    ).run(new Date(Date.now() - 60 * 1000).toISOString());
    const eventId = Number(info.lastInsertRowid);

    const booked = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1 });
   
    if (booked.status !== 201) {
      db.prepare(
        `INSERT INTO bookings (user_id, event_id, tickets, total_price, status)
         VALUES (?, ?, 1, 80, 'confirmed')`
      ).run(user.id, eventId);
    }
    const list = await request(app)
      .get('/api/bookings/me')
      .set('Authorization', `Bearer ${userToken}`);
    const target = list.body.bookings.find((b) => b.eventId === eventId);

    const res = await request(app)
      .post(`/api/bookings/${target.id}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });

  it('404s on an unknown booking', async () => {
    const res = await request(app)
      .post('/api/bookings/999999/cancel')
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(404);
  });
});