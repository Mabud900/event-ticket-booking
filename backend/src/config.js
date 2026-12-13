import path from 'node:path';
import 'dotenv/config';

function resolveDbPath(raw) {
  const value = raw || 'file:./data/ticketvault.db';
  const withoutScheme = value.startsWith('file:') ? value.slice(5) : value;
  return path.isAbsolute(withoutScheme)
    ? withoutScheme
    : path.resolve(process.cwd(), withoutScheme);
}

export const config = {
  port: Number(process.env.PORT) || 4000,
  dbPath: resolveDbPath(process.env.DATABASE_URL),
  jwtSecret: process.env.JWT_SECRET || 'development-only-insecure-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  isProd: process.env.NODE_ENV === 'production'
};
export function assertProductionConfig() {
  if (config.isProd && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set when NODE_ENV=production');
  }
}