// Conexión y esquema de SQLite, compartido por la app y por los scripts.
// El esquema va por versiones numeradas (PRAGMA user_version): cada cambio es una migración nueva al final de
// MIGRATIONS y nunca se edita una que ya se haya publicado. Al abrir la base se aplican las que falten, en orden
// y cada una en su transacción: una base vacía llega sola a la última versión y una antigua no pierde nada.
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { dataPath } from './paths.mjs';
import { commerce, reconciliation, providerState, coverImages } from './commerce-schema.mjs';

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
  { v: 4, what: 'comunidad: publicaciones (posts), comentarios (post_comments) y «me gusta» (post_likes)', up: (db) => {
    // Texto corto (tope en lib/posts.ts), foto opcional en data/uploads/post-<id>.webp (photo = versión, como en
    // los anuncios) y un coche opcional: del catálogo (car_id) o de un coche del garaje del autor (garage_id).
    // La cuenta se borra de forma lógica, así que ON DELETE CASCADE no actúa: app/account-actions.ts lo borra a mano.
    db.exec(`CREATE TABLE IF NOT EXISTS posts (
      id INTEGER PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      car_id TEXT REFERENCES cars(id) ON DELETE SET NULL,
      garage_id INTEGER REFERENCES garage(id) ON DELETE SET NULL,
      photo TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS post_comments (
      id INTEGER PRIMARY KEY,
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )`);
    db.exec(`CREATE TABLE IF NOT EXISTS post_likes (
      post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (post_id, user_id)
    )`);
    // Feed «Todo» (por fecha), «Siguiendo» y perfil (por autor y fecha), comentarios de cada publicación y borrados por usuario.
    db.exec('CREATE INDEX IF NOT EXISTS posts_recent ON posts(created_at DESC, id DESC)');
    db.exec('CREATE INDEX IF NOT EXISTS posts_user ON posts(user_id, created_at DESC, id DESC)');
    db.exec('CREATE INDEX IF NOT EXISTS post_comments_post ON post_comments(post_id, created_at, id)');
    db.exec('CREATE INDEX IF NOT EXISTS post_comments_user ON post_comments(user_id)');
    db.exec('CREATE INDEX IF NOT EXISTS post_likes_user ON post_likes(user_id)');
  } },
  { v: 5, what: 'varias marcas: fabricante del juguete (maker), escala, referencia del fabricante, licencia por fila y fichas de usuario', up: (db) => {
    // `brand` es la marca del coche real (Porsche, Ford…; lib/brand.mjs). La del juguete (Hot Wheels, Matchbox…) va
    // en `maker`; todo lo anterior a esta versión era de Hot Wheels, así que el valor por defecto rellena las filas viejas.
    const cols = new Set(db.prepare('PRAGMA table_info(cars)').all().map((c) => /** @type {any} */ (c).name));
    if (!cols.has('maker')) db.exec("ALTER TABLE cars ADD COLUMN maker TEXT NOT NULL DEFAULT 'Hot Wheels'");
    if (!cols.has('scale')) db.exec('ALTER TABLE cars ADD COLUMN scale TEXT');
    if (!cols.has('maker_ref')) db.exec('ALTER TABLE cars ADD COLUMN maker_ref TEXT');
    if (!cols.has('licence')) db.exec('ALTER TABLE cars ADD COLUMN licence TEXT');
    // Ficha aportada por un usuario (marca sin fuente abierta): quién la creó. Las del catálogo importado van a NULL.
    if (!cols.has('added_by')) db.exec('ALTER TABLE cars ADD COLUMN added_by INTEGER REFERENCES users(id) ON DELETE SET NULL');
    db.exec("UPDATE cars SET licence = 'CC BY-SA 3.0' WHERE licence IS NULL AND source_url LIKE 'https://hotwheels.fandom.com/%'");
    // Referencia del fabricante = Toy # cuando es un código limpio y no lo comparte otra versión (la wiki repite el
    // mismo Toy # en variantes de color o lo escribe como lista): así la unicidad (maker, maker_ref) se cumple.
    db.exec(`UPDATE cars SET maker_ref = toy_number WHERE maker_ref IS NULL AND toy_number IS NOT NULL
      AND length(toy_number) BETWEEN 3 AND 24 AND toy_number NOT GLOB '*[^A-Za-z0-9-]*'
      AND toy_number IN (SELECT toy_number FROM cars WHERE toy_number IS NOT NULL GROUP BY maker, toy_number HAVING COUNT(*) = 1)`);
    db.exec('CREATE INDEX IF NOT EXISTS cars_maker ON cars(maker, kind)');
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS cars_maker_ref ON cars(maker, maker_ref) WHERE maker_ref IS NOT NULL');
    db.exec('CREATE INDEX IF NOT EXISTS cars_added_by ON cars(added_by) WHERE added_by IS NOT NULL');
  } },
  { v: 6, what: 'precios: caché de resúmenes de eBay (price_cache), llamadas por día (price_calls) y tasas del BCE (fx_rates)', up: (db) => {
    // lib/precios-core.mjs. De eBay solo se guarda el resumen (mín., mediana, máx., nº de muestras y enlace a la
    // búsqueda), nunca los anuncios; vale 6 h y se borra a las 24 h. status: 'ok' o 'pocas' (menos de 5 muestras).
    db.exec(`CREATE TABLE IF NOT EXISTS price_cache (
      car_id TEXT NOT NULL,
      source TEXT NOT NULL,
      market TEXT NOT NULL,
      status TEXT NOT NULL,
      min REAL, median REAL, max REAL,
      n INTEGER NOT NULL DEFAULT 0,
      url TEXT,
      fetched_at TEXT NOT NULL,
      PRIMARY KEY (car_id, source, market)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS price_cache_fetched ON price_cache(source, fetched_at)');
    // Tope diario de llamadas por API (día UTC).
    db.exec(`CREATE TABLE IF NOT EXISTS price_calls (
      api TEXT NOT NULL,
      day TEXT NOT NULL,
      n INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (api, day)
    )`);
    // Tipos de referencia del BCE del día, en JSON ({ "USD": 1.08, … } por 1 EUR).
    db.exec(`CREATE TABLE IF NOT EXISTS fx_rates (
      day TEXT PRIMARY KEY,
      rates TEXT NOT NULL,
      fetched_at TEXT NOT NULL
    )`);
  } },
  { v: 7, what: 'varias marcas: índices para agrupar modelos por (fabricante, casting)', up: (db) => {
    // searchModels agrupa por (maker, casting) desde la v5. Sin estos índices, SQLite ordena las 92.000 fichas en un
    // árbol temporal y /descubrir sin filtros pasaba de 150 ms; con ellos baja a unos 15 ms (trabajo/marcas/entrega.md).
    db.exec('CREATE INDEX IF NOT EXISTS cars_maker_casting ON cars(maker, casting, year)');
    db.exec('CREATE INDEX IF NOT EXISTS cars_kind_maker_casting ON cars(kind, maker, casting, year)');
  } },
  { v: 8, what: 'precios: foto diaria del resumen de eBay (price_history, tras PRECIOS_EBAY_HISTORICO) y cuándo se refrescó cada coche (price_refresh)', up: (db) => {
    // lib/precios-core.mjs. price_history: como mucho una fila por coche, mercado y día (UTC), con SOLO el resumen
    // (mín., mediana, máx., nº de muestras); nunca anuncios. Se borra a los 30 días y entera con el interruptor apagado.
    db.exec(`CREATE TABLE IF NOT EXISTS price_history (
      car_id TEXT NOT NULL,
      market TEXT NOT NULL,
      day TEXT NOT NULL,
      min REAL NOT NULL, median REAL NOT NULL, max REAL NOT NULL,
      n INTEGER NOT NULL,
      fetched_at TEXT NOT NULL,
      PRIMARY KEY (car_id, market, day)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS price_history_day ON price_history(day)');
    // price_refresh: datos nuestros, no de eBay (cuándo preguntamos y si salió bien), para que scripts/refrescar-precios.mjs
    // sepa qué toca refrescar aunque la caché ya se haya borrado a las 24 h. status: 'ok', 'pocas' o 'error'.
    db.exec(`CREATE TABLE IF NOT EXISTS price_refresh (
      car_id TEXT NOT NULL,
      market TEXT NOT NULL,
      last_at TEXT NOT NULL,
      status TEXT NOT NULL,
      PRIMARY KEY (car_id, market)
    )`);
  } },
  { v: 9, what: 'carrito: anuncios que cada usuario aparta para pasar por caja (cart_items)', up: (db) => {
    // lib/carrito.mjs. Cada anuncio es una pieza única: una fila por usuario y anuncio, sin cantidades. No reserva
    // nada; reservar lo hace la caja (que crea un trato «reservado» por anuncio). Si el anuncio deja de estar a la
    // venta, la fila se queda y el carrito lo enseña aparte como «ya no disponible».
    db.exec(`CREATE TABLE IF NOT EXISTS cart_items (
      user_id INTEGER NOT NULL REFERENCES users(id),
      listing_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, listing_id)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS cart_items_listing ON cart_items(listing_id)');
  } },
  { v: 10, what: 'lotes y tiendas: anuncio de varios coches (listings.is_lot) y vendedor tienda o particular (users.seller_type)', up: (db) => {
    // Lo marca cada uno: «Es un lote de varios coches» al publicar y «Vendo como tienda / particular» en la cuenta.
    // Todo lo que ya existía queda como pieza suelta y particular: no se reclasifica nada a ojo.
    const lcols = db.prepare('PRAGMA table_info(listings)').all().map((c) => c.name);
    if (!lcols.includes('is_lot')) db.exec('ALTER TABLE listings ADD COLUMN is_lot INTEGER NOT NULL DEFAULT 0');
    const ucols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
    if (!ucols.includes('seller_type')) db.exec("ALTER TABLE users ADD COLUMN seller_type TEXT NOT NULL DEFAULT 'particular'");
  } },
  { v: 11, what: 'fotos del catálogo: varias por modelo (car_photos), páginas ya repasadas (photo_pages) e imagen de la importación (cars.image_wiki)', up: (db) => {
    // scripts/fotos-catalogo.mjs y lib/fotos.mjs. Las fotos se enlazan, no se guardan (hoja de ruta §9): aquí solo va
    // la URL y sus datos. kind: 'blister' (en su blíster, cartón o caja), 'suelto' (fuera) u 'otro' (base, trasera del
    // cartón, paquete de varios, sin decidir). ok = pasa el filtro de calidad; why = por qué ese tipo y, si no pasa,
    // por qué. ord 0 = la principal. licence: la que declare el archivo; NULL si no declara ninguna.
    db.exec(`CREATE TABLE IF NOT EXISTS car_photos (
      car_id TEXT NOT NULL,
      url TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('blister', 'suelto', 'otro')),
      file TEXT,
      source TEXT NOT NULL,
      page_url TEXT,
      author TEXT,
      licence TEXT,
      width INTEGER, height INTEGER,
      ord INTEGER NOT NULL DEFAULT 0,
      ok INTEGER NOT NULL DEFAULT 1,
      why TEXT,
      origin TEXT,
      fetched_at TEXT NOT NULL,
      PRIMARY KEY (car_id, url)
    )`);
    db.exec('CREATE INDEX IF NOT EXISTS car_photos_car ON car_photos(car_id, ord)');
    // Una fila por página de la wiki ya repasada: el script se puede cortar y seguir donde iba.
    db.exec(`CREATE TABLE IF NOT EXISTS photo_pages (
      source_url TEXT PRIMARY KEY,
      done_at TEXT NOT NULL,
      cars INTEGER NOT NULL DEFAULT 0,
      photos INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL
    )`);
    // image_url pasa a ser la foto que se enseña (la principal); image_wiki guarda la que trae la importación, para
    // volver a ella si un modelo se queda sin fotos nuevas. image_kind: tipo de la principal si la eligió el script.
    const cols = new Set(db.prepare('PRAGMA table_info(cars)').all().map((c) => c.name));
    if (!cols.has('image_wiki')) db.exec('ALTER TABLE cars ADD COLUMN image_wiki TEXT');
    if (!cols.has('image_kind')) db.exec('ALTER TABLE cars ADD COLUMN image_kind TEXT');
    db.exec('UPDATE cars SET image_wiki = image_url WHERE image_wiki IS NULL AND image_url IS NOT NULL AND added_by IS NULL');
  } },
  commerce, reconciliation, providerState, coverImages,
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
