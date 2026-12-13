import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './connection.js';
import { migrate } from './migrate.js';
import { config } from '../config.js';
import { eventCreateSchema } from '../domain/eventService.js';
import bcrypt from 'bcryptjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.argv[2]
  ? path.resolve(process.argv[2])
  : config.dbPath;

mkdirSync(path.dirname(dbPath), { recursive: true });
const db = createDatabase(dbPath);
migrate(db);

const days = (n) => new Date(Date.now() + n * 24 * 3600 * 1000).toISOString();

const seedUsers = [
  { name: 'Demo Admin', email: 'admin@ticketvault.dev', password: 'Admin123!', role: 'admin' },
  { name: 'Demo User', email: 'user@ticketvault.dev', password: 'User1234!', role: 'user' }
];

const seedEvents = [
  {
    code: 'CP-LIVE-27',
    name: 'Coldplay: Music of the Spheres',
    venue: 'DY Patil Stadium, Navi Mumbai',
    category: 'concert',
    dateTime: days(21),
    price: 4500,
    seatsAvailable: 120
  },
  {
    code: 'JSCONF-IN',
    name: 'JSConf India 2027',
    venue: 'Bengaluru International Exhibition Centre',
    category: 'conference',
    dateTime: days(35),
    price: 2500,
    seatsAvailable: 300
  },
  {
    code: 'IPL-FIN',
    name: 'T20 Finals — Mumbai vs Chennai',
    venue: 'Wankhede Stadium, Mumbai',
    category: 'sports',
    dateTime: days(12),
    price: 3000,
    seatsAvailable: 0 
  },
  {
    code: 'HAM-BOM',
    name: 'Hamilton — The Musical (Bumbai run)',
    venue: 'NMACC Theatre, Mumbai',
    category: 'theatre',
    dateTime: days(50),
    price: 1800,
    seatsAvailable: 85
  }
];

for (const u of seedUsers) {
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(u.email);
  if (exists) continue;
  const hash = await bcrypt.hash(u.password, 10);
  db.prepare(
    'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
  ).run(u.name, u.email, hash, u.role);
  console.log(`+ user ${u.email} (${u.role})`);
}

const insert = db.prepare(
  `INSERT INTO events (code, name, venue, category, date_time, price, seats_available)
   VALUES (?, ?, ?, ?, ?, ?, ?)`
);

for (const e of seedEvents) {
  const parsed = eventCreateSchema.safeParse(e);
  if (!parsed.success) {
    console.warn(`! skipping invalid seed event ${e.code}: ${parsed.error.issues[0].message}`);
    continue;
  }
  const exists = db.prepare('SELECT id FROM events WHERE code = ?').get(e.code);
  if (exists) continue;
  insert.run(e.code, e.name, e.venue, e.category, e.dateTime, e.price, e.seatsAvailable);
  console.log(`+ event ${e.code}`);
}

console.log('Seed complete.');
console.log('  admin: admin@ticketvault.dev / Admin123!');
console.log('  user:  user@ticketvault.dev  / User1234!');
db.close();
