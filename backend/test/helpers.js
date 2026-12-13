import { describe, it, expect } from 'vitest';
import request from 'supertest';

export function registerUser(app, overrides = {}) {
  return request(app)
    .post('/api/auth/register')
    .send({
      name: 'Asha Verma',
      email: `asha-${Date.now()}@example.com`,
      password: 'Password123!',
      ...overrides
    });
}

export function loginUser(app, email, password) {
  return request(app).post('/api/auth/login').send({ email, password });
}
export async function createUser(app, overrides = {}) {
  const reg = await registerUser(app, overrides);
  if (reg.status !== 201) throw new Error(`register failed: ${JSON.stringify(reg.body)}`);
  return reg.body;
}
export async function getToken(app, overrides = {}) {
  const { token } = await createUser(app, overrides);
  return token;
}
export async function createAdmin(app, db, overrides = {}) {
  const { default: bcrypt } = await import('bcryptjs');
  const email = overrides.email || `admin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  const hash = await bcrypt.hash(overrides.password || 'Password123!', 10);
  db.prepare(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
  ).run(overrides.name || 'Admin', email, hash, 'admin');
  const res = await loginUser(app, email, overrides.password || 'Password123!');
  return res.body;
}

export const farFuture = (plusDays = 120) =>
  new Date(Date.now() + plusDays * 24 * 60 * 60 * 1000).toISOString();

export function createEvent(app, token, overrides = {}) {
  return request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${token}`)
    .send({
      code: `EVT-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      name: 'Sunburn Music Festival',
      venue: 'Mumbai Arena',
      category: 'concert',
      dateTime: farFuture(30),
      price: 1500,
      seatsAvailable: 100,
      ...overrides
    });
}