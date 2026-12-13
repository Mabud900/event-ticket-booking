import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { Router } from 'express';
import { createApp } from '../src/app.js';
import { createTestDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';
import { requireAuth, requireAdmin } from '../src/middleware/auth.js';
import { createUser } from './helpers.js';

const SECRET = 'test-secret';

let app;
let db;
let token;

beforeAll(async () => {
  db = createTestDatabase();
  migrate(db);
  app = createApp({
    db,
    jwtSecret: SECRET,
    extraRoutes: (a, { requireAuth: ra, requireAdmin }) => {
      const probe = Router();
      probe.get('/me', ra, requireAdmin, (req, res) => {
        res.json({ user: req.user });
      });
      a.use('/api/probe', probe);
    }
  });

  const { token: t } = await createUser(app, { email: 'probe@example.com' });
  token = t;
});

afterAll(() => {
  db?.close();
});

describe('requireAuth middleware', () => {
  it('rejects a request without an Authorization header (401 TOKEN_MISSING)', async () => {
    const res = await request(app).get('/api/probe/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_MISSING');
  });

  it('rejects a garbage token (401 TOKEN_INVALID)', async () => {
    const res = await request(app)
      .get('/api/probe/me')
      .set('Authorization', 'Bearer not-a-jwt');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('rejects a token signed with the wrong secret (401 TOKEN_INVALID)', async () => {
    const forged = jwt.sign({ sub: 1, role: 'user' }, 'other-secret');
    const res = await request(app)
      .get('/api/probe/me')
      .set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });

  it('rejects an expired token (401 TOKEN_INVALID)', async () => {
    const expired = jwt.sign({ sub: 1, role: 'user' }, SECRET, { expiresIn: '-1h' });
    const res = await request(app)
      .get('/api/probe/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_INVALID');
  });
});

describe('requireAdmin middleware', () => {
  it('rejects a valid but non-admin token (403 ADMIN_REQUIRED)', async () => {
    const res = await request(app)
      .get('/api/probe/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ADMIN_REQUIRED');
  });

  it('admits an admin token and attaches req.user', async () => {
    const admin = jwt.sign({ sub: 42, role: 'admin' }, SECRET);
    const res = await request(app)
      .get('/api/probe/me')
      .set('Authorization', `Bearer ${admin}`);
    expect(res.status).toBe(200);
    expect(res.body.user).toEqual({ id: 42, role: 'admin' });
  });
});