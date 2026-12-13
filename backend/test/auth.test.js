import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createTestDatabase } from '../src/db/connection.js';
import { migrate } from '../src/db/migrate.js';
import { registerUser, loginUser } from './helpers.js';

let app;
let db;

beforeAll(() => {
  db = createTestDatabase();
  migrate(db);
  app = createApp({ db });
});

afterAll(() => {
  db?.close();
});

describe('POST /api/auth/register', () => {
  it('creates a user and returns 201 with a token and safe user payload', async () => {
    const res = await registerUser(app, { email: 'newuser@example.com' });

    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({
      name: 'Asha Verma',
      email: 'newuser@example.com',
      role: 'user'
    });
    expect(res.body.user.password).toBeUndefined();
  });

  it('rejects a duplicate email with 409', async () => {
    await registerUser(app, { email: 'dup@example.com' });
    const res = await registerUser(app, { email: 'dup@example.com' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('rejects an invalid email with 400', async () => {
    const res = await registerUser(app, { email: 'not-an-email' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a short password with 400', async () => {
    const res = await registerUser(app, { password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a missing name with 400', async () => {
    const res = await registerUser(app, { name: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in a registered user and returns a token and user payload', async () => {
    await registerUser(app, { email: 'login@example.com', password: 'Password123!' });
    const res = await loginUser(app, 'login@example.com', 'Password123!');

    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.user.email).toBe('login@example.com');
    expect(res.body.user.password).toBeUndefined();
  });

  it('rejects a wrong password with 401', async () => {
    await registerUser(app, { email: 'wrongpw@example.com', password: 'Password123!' });
    const res = await loginUser(app, 'wrongpw@example.com', 'nope');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects an unknown email with 401 (no user enumeration)', async () => {
    const res = await loginUser(app, 'ghost@example.com', 'Password123!');

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects a missing body with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});
