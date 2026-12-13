import { DatabaseSync } from 'node:sqlite';

export function createDatabase(dbPath) {
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

export function createTestDatabase() {
  return new DatabaseSync(':memory:');
}
