import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTestDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';
import { createAdmin, createEvent, createUser, farFuture } from './helpers.js';

let app;
let db;
let adminToken;
let tokens = [];

beforeAll(async () => {
  db = createTestDatabase();
  migrate(db);
  app = createApp({ db });

  const admin = await createAdmin(app, db, { email: 'admin@concurrency.test' });
  adminToken = admin.token;
  for (let i = 0; i < 2; i++) {
    const { token } = await createUser(app, { email: `racer${i}@concurrency.test` });
    tokens.push(token);
  }
});

afterAll(() => {
  db?.close();
});

describe('concurrent booking of the last seat', () => {
  it('awards the seat to exactly one user and rejects the other', async () => {
    const res = await createEvent(app, adminToken, {
      code: 'RACE-1',
      name: 'One Seat Left',
      seatsAvailable: 1,
      dateTime: farFuture(9)
    });
    const eventId = res.body.id;

    const attempts = await Promise.all(
      tokens.map((token) =>
        request(app)
          .post(`/api/events/${eventId}/book`)
          .set('Authorization', `Bearer ${token}`)
          .send({ tickets: 1 })
      )
    );

    const statuses = attempts.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 400]);

    const winner = attempts.find((r) => r.status === 201);
    const loser = attempts.find((r) => r.status === 400);
    expect(winner.body.event.seatsAvailable).toBe(0);
    expect(loser.body.error.code).toBe('NOT_ENOUGH_SEATS');

    const rows = db
      .prepare('SELECT * FROM bookings WHERE event_id = ? AND status = ?')
      .all(eventId, 'confirmed');
    expect(rows).toHaveLength(1);
  });

  it('never sells more seats than available under parallel load', async () => {
    const res = await createEvent(app, adminToken, {
      code: 'RACE-2',
      name: 'Ten Seats Gone',
      seatsAvailable: 10,
      dateTime: farFuture(9)
    });
    const eventId = res.body.id;

    const many = Array.from({ length: 15 }, (_, i) =>
      request(app)
        .post(`/api/events/${eventId}/book`)
        .set('Authorization', `Bearer ${tokens[i % 2]}`)
        .send({ tickets: 1 })
    );
    const attempts = await Promise.all(many);

    const confirmed = attempts.filter((r) => r.status === 201).length;
    expect(confirmed).toBe(10);
  });
});