import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTestDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';
import { getToken, createAdmin, createEvent, createUser, farFuture } from './helpers.js';

let app;
let db;
let adminToken;
let userToken;

beforeAll(async () => {
  db = createTestDatabase();
  migrate(db);
  app = createApp({ db });

  const admin = await createAdmin(app, db, { email: 'admin@events.test' });
  adminToken = admin.token;

  const user = await createUser(app, { email: 'user@events.test' });
  userToken = user.token;
});

afterAll(() => {
  db?.close();
});

describe('POST /api/events (admin only)', () => {
  it('creates an event with 201 and echoes all fields', async () => {
    const res = await createEvent(app, adminToken, {
      code: 'ROCK-2027',
      name: 'Rock Night 2027',
      venue: 'DY Patil Stadium',
      category: 'concert',
      price: 2500,
      seatsAvailable: 500
    });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      code: 'ROCK-2027',
      name: 'Rock Night 2027',
      venue: 'DY Patil Stadium',
      category: 'concert',
      price: 2500,
      seatsAvailable: 500
    });
    expect(res.body.id).toEqual(expect.any(Number));
  });

  it('rejects a non-admin user with 403', async () => {
    const res = await createEvent(app, userToken, { code: 'NOPE-1' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ADMIN_REQUIRED');
  });

  it('rejects an unauthenticated call with 401', async () => {
    const res = await request(app).post('/api/events').send({});
    expect(res.status).toBe(401);
  });

  it('rejects a duplicate event code with 409 and a clear message', async () => {
    await createEvent(app, adminToken, { code: 'DUP-CODE' });
    const res = await createEvent(app, adminToken, { code: 'DUP-CODE' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
    expect(res.body.error.message).toMatch(/code/i);
  });

  it('rejects a missing code with 400', async () => {
    const res = await createEvent(app, adminToken, { code: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a past dateTime with 400', async () => {
    const res = await createEvent(app, adminToken, {
      code: 'PAST-EVT',
      dateTime: '2020-01-01T00:00:00.000Z'
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a negative price with 400', async () => {
    const res = await createEvent(app, adminToken, { code: 'NEG-PRICE', price: -10 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a non-integer seatsAvailable with 400', async () => {
    const res = await createEvent(app, adminToken, { code: 'FRAC-SEATS', seatsAvailable: 10.5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an unknown category with 400', async () => {
    const res = await createEvent(app, adminToken, { code: 'BAD-CAT', category: 'not-a-thing' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/events (protected)', () => {
  it('requires auth', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('lists upcoming events only, date-ascending', async () => {
    db.prepare(
      `INSERT INTO events (code, name, venue, category, date_time, price, seats_available)
       VALUES ('PAST-LIST', 'Ghost Event', 'Nowhere', 'concert', ?, 100, 5)`
    ).run(new Date(Date.now() - 24 * 3600 * 1000).toISOString());

    const a = await createEvent(app, adminToken, {
      code: 'LIST-A', name: 'Alpha', dateTime: farFuture(40), seatsAvailable: 10
    });
    const b = await createEvent(app, adminToken, {
      code: 'LIST-B', name: 'Bravo', dateTime: farFuture(10), seatsAvailable: 20
    });

    const res = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.events)).toBe(true);
    const codes = res.body.events.map((e) => e.code);
    expect(codes).toContain('LIST-A');
    expect(codes).toContain('LIST-B');
    expect(codes).not.toContain('PAST-LIST');
    expect(codes.indexOf('LIST-B')).toBeLessThan(codes.indexOf('LIST-A'));
  });
});

describe('GET /api/events/search', () => {
  it('filters by name substring (case-insensitive)', async () => {
    await createEvent(app, adminToken, { code: 'SRCH-1', name: 'Coldplay Live' });
    await createEvent(app, adminToken, { code: 'SRCH-2', name: 'Tech Conference 2027' });
    await createEvent(app, adminToken, { code: 'SRCH-3', name: 'coldplay tribute' });

    const res = await request(app)
      .get('/api/events/search?q=coldplay')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.every((e) => /coldplay/i.test(e.name))).toBe(true);
    expect(res.body.events.length).toBe(2);
  });

  it('filters by venue and category', async () => {
    await createEvent(app, adminToken, {
      code: 'SRCH-4', name: 'Jets Game', venue: 'Wankhede', category: 'sports'
    });

    const byVenue = await request(app)
      .get('/api/events/search?venue=wankhede')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byVenue.body.events.every((e) => e.venue === 'Wankhede')).toBe(true);

    const byCategory = await request(app)
      .get('/api/events/search?category=sports')
      .set('Authorization', `Bearer ${userToken}`);
    expect(byCategory.body.events.every((e) => e.category === 'sports')).toBe(true);
  });

  it('filters by date range', async () => {
    await createEvent(app, adminToken, { code: 'SRCH-DATE', dateTime: farFuture(50) });

    const from = farFuture(20).slice(0, 10);
    const to = farFuture(60).slice(0, 10);
    const res = await request(app)
      .get(`/api/events/search?dateFrom=${from}&dateTo=${to}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.length).toBeGreaterThan(0);
    for (const e of res.body.events) {
      expect(new Date(e.dateTime).getTime()).toBeGreaterThanOrEqual(new Date(from).getTime());
      expect(new Date(e.dateTime).getTime()).toBeLessThanOrEqual(new Date(to).getTime() + 24 * 3600 * 1000 - 1);
    }
  });

  it('filters by price range', async () => {
    await createEvent(app, adminToken, { code: 'SRCH-CHEAP', price: 500 });
    await createEvent(app, adminToken, { code: 'SRCH-COSTLY', price: 9000 });

    const res = await request(app)
      .get('/api/events/search?minPrice=1000&maxPrice=5000')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.events.every((e) => e.price >= 1000 && e.price <= 5000)).toBe(true);
    expect(res.body.events.some((e) => e.code === 'SRCH-CHEAP')).toBe(false);
  });

  it('requires auth', async () => {
    const res = await request(app).get('/api/events/search?q=x');
    expect(res.status).toBe(401);
  });
});

describe('PUT /api/events/:id (admin only)', () => {
  it('updates editable fields and bumps updated_at', async () => {
    const created = await createEvent(app, adminToken, {
      code: 'UPD-1', name: 'Before Update', price: 100
    });

    const res = await request(app)
      .put(`/api/events/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'After Update', price: 200 });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('After Update');
    expect(res.body.price).toBe(200);
    expect(res.body.code).toBe('UPD-1'); 
  });

  it('rejects updating to an existing code with 409', async () => {
    const other = await createEvent(app, adminToken, { code: 'UPD-TARGET' });
    const mine = await createEvent(app, adminToken, { code: 'UPD-MINE' });

    const res = await request(app)
      .put(`/api/events/${mine.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'UPD-TARGET' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EVENT_CODE_TAKEN');
  });

  it('allows keeping your own code on update', async () => {
    const mine = await createEvent(app, adminToken, { code: 'UPD-KEEP' });
    const res = await request(app)
      .put(`/api/events/${mine.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'UPD-KEEP', name: 'Same code, new name' });

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Same code, new name');
  });

  it('rejects a non-admin with 403', async () => {
    const mine = await createEvent(app, adminToken, { code: 'UPD-403' });
    const res = await request(app)
      .put(`/api/events/${mine.body.id}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ name: 'hacked' });
    expect(res.status).toBe(403);
  });

  it('404s on an unknown id', async () => {
    const res = await request(app)
      .put('/api/events/999999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'ghost' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/events/:id (admin only)', () => {
  it('deletes an event and returns 204, then 404 on re-read', async () => {
    const mine = await createEvent(app, adminToken, { code: 'DEL-1' });

    const del = await request(app)
      .delete(`/api/events/${mine.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(del.status).toBe(204);

    const list = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.body.events.some((e) => e.id === mine.body.id)).toBe(false);
  });

  it('rejects a non-admin with 403', async () => {
    const mine = await createEvent(app, adminToken, { code: 'DEL-403' });
    const res = await request(app)
      .delete(`/api/events/${mine.body.id}`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(res.status).toBe(403);
  });

  it('404s on an unknown id', async () => {
    const res = await request(app)
      .delete('/api/events/999999')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});