// Conexión y esquema de SQLite, compartido por la app y por los scripts.
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

export const SCHEMA = `
CREATE TABLE IF NOT EXISTS cars (
  rid INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  casting TEXT, name TEXT NOT NULL, year INTEGER,
  series TEXT, series_number TEXT, collector_number TEXT, toy_number TEXT,
  color TEXT, tampo TEXT, base_color TEXT, window_color TEXT, interior_color TEXT,
  wheel_type TEXT, country TEXT, notes TEXT, image_url TEXT, source_url TEXT,
  tier TEXT NOT NULL DEFAULT 'mainline',
  est_price REAL NOT NULL DEFAULT 0,
  trend_30d REAL NOT NULL DEFAULT 0,
  kind TEXT NOT NULL DEFAULT 'car'
);
CREATE INDEX IF NOT EXISTS cars_year ON cars(year);
CREATE INDEX IF NOT EXISTS cars_series ON cars(series);
CREATE INDEX IF NOT EXISTS cars_casting ON cars(casting);
CREATE INDEX IF NOT EXISTS cars_price ON cars(est_price);
CREATE INDEX IF NOT EXISTS cars_trend ON cars(trend_30d);
CREATE INDEX IF NOT EXISTS cars_tier ON cars(tier);
CREATE VIRTUAL TABLE IF NOT EXISTS cars_fts USING fts5(
  name, casting, series, color, toy_number, tokenize = 'unicode61 remove_diacritics 2'
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  pass_hash TEXT NOT NULL,
  location TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS garage (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  car_id TEXT NOT NULL,
  condition TEXT NOT NULL DEFAULT 'Como nuevo',
  packaging TEXT NOT NULL DEFAULT 'Suelto',
  qty INTEGER NOT NULL DEFAULT 1,
  paid REAL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS garage_user ON garage(user_id);
CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  car_id TEXT NOT NULL,
  garage_id INTEGER,
  price REAL NOT NULL,
  condition TEXT NOT NULL,
  packaging TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  buyer_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  sold_at TEXT
);
CREATE INDEX IF NOT EXISTS listings_status ON listings(status, created_at);
CREATE INDEX IF NOT EXISTS listings_car ON listings(car_id);
CREATE INDEX IF NOT EXISTS listings_seller ON listings(seller_id);
CREATE TABLE IF NOT EXISTS wishlist (
  user_id INTEGER NOT NULL REFERENCES users(id),
  car_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, car_id)
);
CREATE INDEX IF NOT EXISTS garage_car ON garage(user_id, car_id);
`;

export function dbPath() {
  return path.join(process.cwd(), 'data', 'app.db');
}

export function openDb() {
  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
  db.exec(SCHEMA);
  // Bases creadas antes de existir la columna `kind` (coche / monster truck / otro producto).
  if (!db.prepare('PRAGMA table_info(cars)').all().some((c) => c.name === 'kind')) {
    db.exec("ALTER TABLE cars ADD COLUMN kind TEXT NOT NULL DEFAULT 'car'");
  }
  db.exec('CREATE INDEX IF NOT EXISTS cars_kind ON cars(kind)');
  // Marca del coche real (Porsche, Ford…), deducida del nombre; NULL en diseños propios.
  if (!db.prepare('PRAGMA table_info(cars)').all().some((c) => c.name === 'brand')) {
    db.exec('ALTER TABLE cars ADD COLUMN brand TEXT');
  }
  db.exec('CREATE INDEX IF NOT EXISTS cars_brand ON cars(brand)');
  // Foto propia de un coche del garaje (marca de versión; el archivo vive en data/uploads).
  if (!db.prepare('PRAGMA table_info(garage)').all().some((c) => c.name === 'photo')) {
    db.exec('ALTER TABLE garage ADD COLUMN photo TEXT');
  }
  // Modelo 3D del coche: NULL, 'pending', 'failed' o la versión lista (ver lib/model3d.ts).
  if (!db.prepare('PRAGMA table_info(garage)').all().some((c) => c.name === 'model')) {
    db.exec('ALTER TABLE garage ADD COLUMN model TEXT');
  }
  // Garaje público: lo decide cada usuario; por defecto es privado.
  if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'public')) {
    db.exec('ALTER TABLE users ADD COLUMN public INTEGER NOT NULL DEFAULT 0');
  }
  return db;
}
