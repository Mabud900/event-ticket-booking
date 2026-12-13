import path from 'node:path';
import { mkdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { createDatabase } from './db/connection.js';
import { migrate } from './db/migrate.js';
import { config, assertProductionConfig } from './config.js';

assertProductionConfig();

mkdirSync(path.dirname(config.dbPath), { recursive: true });
const db = createDatabase(config.dbPath);
migrate(db);

const app = createApp({ db });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distCandidates = [
  path.resolve(__dirname, '../../frontend/dist'), 
  path.resolve(__dirname, '../frontend/dist') 
];
const dist = distCandidates.find((p) => existsSync(p));
if (dist) {
  app.use((await import('express')).default.static(dist));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(dist, 'index.html'));
  });
}

const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`TicketVault API listening on http://0.0.0.0:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => db.close());
  });
}
