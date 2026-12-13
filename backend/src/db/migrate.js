import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const applied = new Set(
    db.prepare('SELECT name FROM schema_migrations').all().map((row) => row.name)
  );

  const dir = path.join(__dirname, 'migrations');
  const names = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

  const pending = names.filter((name) => !applied.has(name));
  for (const name of pending) {
    const sql = readFileSync(path.join(dir, name), 'utf8');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (name) VALUES (?)').run(name);
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      throw new Error(`Migration ${name} failed: ${error.message}`);
    }
  }
  return pending;
}

// --- Standalone entry point (`npm run migrate`) ----------------------------
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const { createDatabase } = await import('./connection.js');
  const { config } = await import('../config.js');
  const { mkdirSync } = await import('node:fs');
  mkdirSync(path.dirname(config.dbPath), { recursive: true });
  const db = createDatabase(config.dbPath);
  const applied = migrate(db);
  console.log(
    applied.length
      ? `Applied ${applied.length} migration(s): ${applied.join(', ')}`
      : 'Database is up to date'
  );
  db.close();
}
