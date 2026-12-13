import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTestDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';

let app;
let db;

beforeAll(async () => {
  db = createTestDatabase();
  migrate(db);
  app = createApp({ db });
});

afterAll(() => {
  db?.close();
});

describe('GET /api/health', () => {
  it('reports that the API is alive', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});