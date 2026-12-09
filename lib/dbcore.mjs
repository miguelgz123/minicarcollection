// Conexión y esquema de SQLite, compartido por la app y por los scripts.
// El esquema va por versiones numeradas (PRAGMA user_version): cada cambio es una migración nueva al final de
// MIGRATIONS y nunca se edita una que ya se haya publicado. Al abrir la base se aplican las que falten, en orden
// y cada una en su transacción: una base vacía llega sola a la última versión y una antigua no pierde nada.
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { dataPath } from './paths.mjs';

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
CREATE TABLE IF NOT EXISTS deals (
  id INTEGER PRIMARY KEY,
  listing_id INTEGER NOT NULL,
  car_id TEXT NOT NULL,
  seller_id INTEGER NOT NULL REFERENCES users(id),
  buyer_id INTEGER NOT NULL REFERENCES users(id),
  price REAL NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  buyer_seen TEXT,
  seller_seen TEXT
);
CREATE INDEX IF NOT EXISTS deals_seller ON deals(seller_id);
CREATE INDEX IF NOT EXISTS deals_buyer ON deals(buyer_id);
CREATE INDEX IF NOT EXISTS deals_listing ON deals(listing_id);
CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY,
  deal_id INTEGER NOT NULL REFERENCES deals(id),
  sender_id INTEGER,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS messages_deal ON messages(deal_id);
CREATE TABLE IF NOT EXISTS ratings (
  id INTEGER PRIMARY KEY,
  deal_id INTEGER NOT NULL,
  from_id INTEGER NOT NULL REFERENCES users(id),
  to_id INTEGER NOT NULL REFERENCES users(id),
  stars INTEGER NOT NULL,
  comment TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (deal_id, from_id)
);
CREATE INDEX IF NOT EXISTS ratings_to ON ratings(to_id);
`;

/** Resumen con el que se guardan las sesiones y los enlaces de recuperación. @param {string} t */
export const tokenHash = (t) => `h:${crypto.createHash('sha256').update(t).digest('hex')}`;

export function dbPath() {
  return dataPath('app.db');
}

/**
 * Migraciones en orden. La 1 es el esquema que existía antes de numerar: está escrita para que valga igual sobre
 * una base vacía que sobre una de antes de numerar (user_version 0), comprobando lo que ya hay.
 * @type {{ v: number, what: string, up: (db: DatabaseSync) => void }[]}
 */
export const MIGRATIONS = [
  { v: 1, what: 'esquema base (todo lo anterior a las migraciones numeradas)', up: (db) => {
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
    if (!db.prepare('PRAGMA table_info(users)').all().some((c) => c.name === 'bio')) {
      db.exec('ALTER TABLE users ADD COLUMN bio TEXT');
    }
    // Moderación y legales: aceptación de condiciones, suspensión, borrado de cuenta y denuncias.
    const ucols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
    if (!ucols.includes('terms_at')) db.exec('ALTER TABLE users ADD COLUMN terms_at TEXT');
    if (!ucols.includes('suspended')) db.exec('ALTER TABLE users ADD COLUMN suspended INTEGER NOT NULL DEFAULT 0');
    if (!ucols.includes('suspended_reason')) db.exec('ALTER TABLE users ADD COLUMN suspended_reason TEXT');
    if (!ucols.includes('deleted_at')) db.exec('ALTER TABLE users ADD COLUMN deleted_at TEXT');
    // Avisos por correo: el correo es opcional y solo se usa una vez verificado.
    for (const [col, def] of [['email', 'TEXT'], ['email_pending', 'TEXT'], ['email_token', 'TEXT'], ['email_sent_at', 'TEXT'],
      ['unsub_token', 'TEXT'], ['lang', 'TEXT'], ['notify_wish', 'INTEGER NOT NULL DEFAULT 1'], ['notify_msgs', 'INTEGER NOT NULL DEFAULT 1']]) {
      if (!ucols.includes(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
    }
    // Enlaces para recuperar la contraseña: solo se guarda su resumen, valen una hora y una vez.
    db.exec(`CREATE TABLE IF NOT EXISTS resets (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
    // Las sesiones se guardan como resumen («h:…»): quien lea la base o una copia no puede entrar con ellas.
    for (const s of db.prepare("SELECT token FROM sessions WHERE token NOT LIKE 'h:%'").all()) {
      db.prepare('UPDATE sessions SET token = ? WHERE token = ?').run(tokenHash(String(s.token)), s.token);
    }
    // Navegadores desde los que cada usuario ya ha entrado: el tope de intentos de otros no les afecta.
    db.exec(`CREATE TABLE IF NOT EXISTS devices (
      token_hash TEXT NOT NULL, user_id INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (token_hash, user_id))`);
    // Usuarios bloqueados: no pueden abrir tratos con quien los bloqueó.
    db.exec(`CREATE TABLE IF NOT EXISTS blocks (
      user_id INTEGER NOT NULL REFERENCES users(id), blocked_id INTEGER NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (user_id, blocked_id))`);
    // Motivo de la última limpieza de perfil hecha por moderación: lo ve el usuario en «Mi cuenta».
    if (!ucols.includes('mod_note')) db.exec('ALTER TABLE users ADD COLUMN mod_note TEXT');
    if (!ucols.includes('susp_token')) db.exec('ALTER TABLE users ADD COLUMN susp_token TEXT');
    db.exec(`CREATE TABLE IF NOT EXISTS throttle (key TEXT NOT NULL, at TEXT NOT NULL DEFAULT (datetime('now')))`);
    db.exec('CREATE INDEX IF NOT EXISTS throttle_key ON throttle(key, at)');
    // Listas propias, seguir a coleccionistas y avisos sobre el catálogo.
    db.exec(`CREATE TABLE IF NOT EXISTS lists (
      id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id), name TEXT NOT NULL, note TEXT,
      public INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
    db.exec('CREATE INDEX IF NOT EXISTS lists_user ON lists(user_id)');
    db.exec(`CREATE TABLE IF NOT EXISTS list_items (
      list_id INTEGER NOT NULL REFERENCES lists(id), car_id TEXT NOT NULL, added_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (list_id, car_id))`);
    db.exec(`CREATE TABLE IF NOT EXISTS follows (
      follower_id INTEGER NOT NULL REFERENCES users(id), followed_id INTEGER NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (follower_id, followed_id))`);
    db.exec('CREATE INDEX IF NOT EXISTS follows_followed ON follows(followed_id)');
    db.exec(`CREATE TABLE IF NOT EXISTS suggestions (
      id INTEGER PRIMARY KEY, user_id INTEGER, car_id TEXT, kind TEXT NOT NULL, details TEXT NOT NULL, url TEXT,
      status TEXT NOT NULL DEFAULT 'open', created_at TEXT NOT NULL DEFAULT (datetime('now')), resolved_at TEXT)`);
    const dcols = db.prepare('PRAGMA table_info(deals)').all().map((c) => c.name);
    // Fecha del último paso: de ella salen los plazos automáticos (lib/dealcore.mjs).
    if (!dcols.includes('step_at')) db.exec('ALTER TABLE deals ADD COLUMN step_at TEXT');
    // Cuándo se indicó el pago: si lo hubo, la conversación sigue abierta aunque el trato se cancele.
    if (!dcols.includes('paid_at')) db.exec('ALTER TABLE deals ADD COLUMN paid_at TEXT');
    if (!dcols.includes('buyer_mailed_at')) db.exec('ALTER TABLE deals ADD COLUMN buyer_mailed_at TEXT');
    if (!dcols.includes('seller_mailed_at')) db.exec('ALTER TABLE deals ADD COLUMN seller_mailed_at TEXT');
    if (!db.prepare('PRAGMA table_info(listings)').all().some((c) => c.name === 'removed_reason')) {
      db.exec('ALTER TABLE listings ADD COLUMN removed_reason TEXT');
    }
    db.exec(`CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY,
      kind TEXT NOT NULL,
      target_id INTEGER NOT NULL,
      reporter_id INTEGER,
      about_user_id INTEGER,
      listing_id INTEGER,
      reason TEXT NOT NULL,
      details TEXT,
      contact TEXT,
      status TEXT NOT NULL DEFAULT 'open',
      action TEXT,
      resolution TEXT,
      resolved_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS reports_status ON reports(status)');
    // Foto real del artículo en venta (marca de versión; el archivo vive en data/uploads/anuncio-<id>.webp).
    if (!db.prepare('PRAGMA table_info(listings)').all().some((c) => c.name === 'photo')) {
      db.exec('ALTER TABLE listings ADD COLUMN photo TEXT');
    }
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
  } },
  { v: 2, what: 'índices del catálogo: modelos por clase y orden por foto, año y nombre', up: (db) => {
    // searchModels agrupa por modelo dentro de una clase: con este índice no hace falta ordenar a mano (25 → 5 ms).
    db.exec('CREATE INDEX IF NOT EXISTS cars_kind_casting ON cars(kind, casting, year)');
    // Orden por defecto de las versiones: primero con foto, luego las más recientes (30 → 0,1 ms en la página 50).
    db.exec('CREATE INDEX IF NOT EXISTS cars_kind_order ON cars(kind, (image_url IS NULL), year DESC, name)');
  } },
  { v: 3, what: 'app móvil: topes de fotos del escáner (scan_usage) y teléfonos para los avisos (push_devices)', up: (db) => {
    // Fotos enviadas a Claude por día. scope = «u:<id>» (usuario) o «web» (toda la web). Solo cuentas, sin fotos ni datos personales.
    db.exec(`CREATE TABLE IF NOT EXISTS scan_usage (
      scope TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (scope, day))`);
    // Token de FCM de cada teléfono. No es la tabla `devices`, que es del inicio de sesión. La cuenta se borra de forma
    // lógica, así que ON DELETE CASCADE no actúa: app/account-actions.ts borra estas filas a mano.
    db.exec(`CREATE TABLE IF NOT EXISTS push_devices (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      platform TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      seen_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS push_devices_user ON push_devices(user_id)');
  } },
];
export const SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].v;

/** @param {DatabaseSync} db */
export const schemaVersion = (db) => Number(/** @type {{ user_version: number }} */ (db.prepare('PRAGMA user_version').get()).user_version);

/**
 * Aplica las migraciones que falten. Si dos procesos abren la base a la vez, el segundo espera y no repite nada.
 * @param {DatabaseSync} db
 * @returns {{ from: number, to: number }}
 */
export function migrate(db) {
  const from = schemaVersion(db);
  if (from > SCHEMA_VERSION) {
    throw new Error(`La base está en la versión ${from} del esquema y este programa solo conoce hasta la ${SCHEMA_VERSION}: actualiza el código o restaura una copia de esa versión.`);
  }
  for (const m of MIGRATIONS) {
    if (m.v <= from) continue;
    db.exec('BEGIN IMMEDIATE');
    try {
      if (schemaVersion(db) < m.v) {
        m.up(db);
        db.exec(`PRAGMA user_version = ${m.v}`);
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw new Error(`Falla la migración ${m.v} (${m.what}): ${/** @type {Error} */ (e).message}`);
    }
  }
  const to = schemaVersion(db);
  if (to !== from) console.log(`[base] esquema de la versión ${from} a la ${to}`);
  return { from, to };
}

export function openDb() {
  const file = dbPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL; PRAGMA cache_size = -64000;');
  migrate(db);
  return db;
}
