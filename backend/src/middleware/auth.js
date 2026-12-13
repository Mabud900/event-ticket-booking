import jwt from 'jsonwebtoken';
import { unauthorized, forbidden } from './errors.js';

export function requireAuth(jwtSecret) {
  return (req, _res, next) => {
    try {
      const header = req.headers.authorization || '';
      const match = header.match(/^Bearer (.+)$/);
      if (!match) throw unauthorized('Missing bearer token', 'TOKEN_MISSING');

      const payload = jwt.verify(match[1], jwtSecret);
      req.user = { id: payload.sub, role: payload.role };
      next();
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
        return next(unauthorized('Invalid or expired token', 'TOKEN_INVALID'));
      }
      next(error);
    }
  };
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') {
    return next(forbidden('Admin privileges required', 'ADMIN_REQUIRED'));
  }
  next();
}