import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { Router } from 'express';
import { conflict, unauthorized, badRequest } from '../middleware/errors.js';
import { config } from '../config.js';

export function createAuthRouter({ db, jwtSecret = config.jwtSecret, expiresIn = config.jwtExpiresIn }) {
  const router = Router();

  const credentialsSchema = z.object({
    name: z.string().trim().min(1, 'Name is required').max(100),
    email: z.string().trim().toLowerCase().email('A valid email is required'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(72)
  });

  const loginSchema = z.object({
    email: z.string().trim().toLowerCase().email('A valid email is required'),
    password: z.string().min(1, 'Password is required')
  });

  const signToken = (user) =>
    jwt.sign({ sub: user.id, role: user.role }, jwtSecret, { expiresIn });

  const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });

  router.post('/register', async (req, res, next) => {
    try {
      const parsed = credentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        throw badRequest(parsed.error.issues[0].message, 'VALIDATION_ERROR');
      }
      const { name, email, password } = parsed.data;

      const existing = db
        .prepare('SELECT id FROM users WHERE email = ?')
        .get(email);
      if (existing) throw conflict('That email is already registered', 'EMAIL_TAKEN');

      const hash = await bcrypt.hash(password, 10);
      const result = db
        .prepare('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)')
        .run(name, email, hash, 'user');
      const id = Number(result.lastInsertRowid);

      const user = { id, name, email, role: 'user' };
      res.status(201).json({ token: signToken(user), user: publicUser(user) });
    } catch (error) {
      next(error);
    }
  });

  router.post('/login', async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw badRequest(parsed.error.issues[0].message, 'VALIDATION_ERROR');
      }
      const { email, password } = parsed.data;

      const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
      if (!row) throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');

      const ok = await bcrypt.compare(password, row.password);
      if (!ok) throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');

      const user = { id: row.id, name: row.name, email: row.email, role: row.role };
      res.json({ token: signToken(user), user: publicUser(user) });
    } catch (error) {
      next(error);
    }
  });

  return router;
}