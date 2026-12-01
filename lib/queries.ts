import { all, get } from './db';

export type Car = {
  rid: number; id: string; casting: string | null; name: string; year: number | null;
  series: string | null; series_number: string | null; collector_number: string | null;
  toy_number: string | null; color: string | null; tampo: string | null; base_color: string | null;
  window_color: string | null; interior_color: string | null; wheel_type: string | null;
  country: string | null; notes: string | null; image_url: string | null; source_url: string | null;
  tier: string; est_price: number; trend_30d: number; kind: string; brand: string | null;
};

export type Filters = {
  q?: string; year?: number; tier?: string; series?: string; casting?: string;
  img?: boolean; sort?: string; page?: number;
  /** 'car' | 'monster' | 'other'; sin valor no se filtra por clase de producto. */
  kind?: string;
  /** Marca del coche real. */
  brand?: string;
  /** Década (1970, 1980…): años de `decade` a `decade + 9`. */
  decade?: number;
};
export const PAGE_SIZE = 48;

function ftsQuery(q: string) {
  const toks = q.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return toks ? toks.slice(0, 8).map((t) => `"${t}"*`).join(' ') : null;
}

/** FROM y WHERE comunes a la búsqueda por versiones y por modelos. */
function scope(f: Filters) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  let from = 'cars c';
  const match = f.q ? ftsQuery(f.q) : null;
  if (match) {
    from = 'cars_fts JOIN cars c ON c.rid = cars_fts.rowid';
    where.push('cars_fts MATCH ?');
    params.push(match);
  }
  if (f.year) { where.push('c.year = ?'); params.push(f.year); }
  if (f.tier) { where.push('c.tier = ?'); params.push(f.tier); }
  if (f.series) { where.push('c.series = ?'); params.push(f.series); }
  if (f.casting) { where.push('c.casting = ?'); params.push(f.casting); }
  if (f.img) where.push('c.image_url IS NOT NULL');
  if (f.kind) { where.push('c.kind = ?'); params.push(f.kind); }
  if (f.brand) { where.push('c.brand = ?'); params.push(f.brand); }
  if (f.decade) { where.push('c.year BETWEEN ? AND ?'); params.push(f.decade, f.decade + 9); }
  return { from, w: where.length ? `WHERE ${where.join(' AND ')}` : '', params, match };
}

export function searchCars(f: Filters) {
  const { from, w, params, match } = scope(f);
  const sorts: Record<string, string> = {
    nombre: 'c.name',
    antiguos: 'c.year IS NULL, c.year ASC, c.name',
    recientes: 'c.year DESC, c.name',
  };
  const order = sorts[f.sort ?? ''] ?? (match ? '(c.image_url IS NULL), cars_fts.rank, c.year DESC' : '(c.image_url IS NULL), c.year DESC, c.name');
  const page = Math.max(1, f.page ?? 1);
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM ${from} ${w}`, ...params)!.n;
  const cars = all<Car>(
    `SELECT c.* FROM ${from} ${w} ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    ...params,
  );
  return { cars, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Unidades que el usuario tiene de cada coche (para marcar las tarjetas). Sin usuario: todo a 0. */
export function ownedMap(userId: number | undefined, ids: string[]) {
  const m: Record<string, number> = {};
  if (!userId || ids.length === 0) return m;
  const rows = all<{ car_id: string; n: number }>(
    `SELECT car_id, SUM(qty) n FROM garage WHERE user_id = ? AND car_id IN (${ids.map(() => '?').join(',')}) GROUP BY car_id`,
    userId, ...ids,
  );
  for (const r of rows) m[r.car_id] = r.n;
  return m;
}

/** Cuántas versiones cumplen los filtros en cada clase de producto (ignorando el filtro de clase). */
export function kindCounts(f: Filters) {
  const { from, w, params } = scope({ ...f, kind: undefined });
  const out: Record<string, number> = { car: 0, monster: 0, other: 0 };
  for (const r of all<{ kind: string; n: number }>(`SELECT c.kind, COUNT(*) n FROM ${from} ${w} GROUP BY c.kind`, ...params)) out[r.kind] = r.n;
  return out;
}

export type Model = {
  casting: string; n: number; miny: number | null; maxy: number | null;
  image_url: string | null; color: string | null; owned: number;
  /** Mercado real: cuántos anuncios activos hay de este modelo y el precio más bajo. */
  offers: number; from: number | null;
};

/** Modelos (castings) que cumplen los filtros, con el resumen de sus versiones. */
export function searchModels(f: Filters, userId?: number) {
  const { from, w, params } = scope(f);
  const sorts: Record<string, string> = {
    antiguos: 'miny IS NULL, miny ASC, c.casting', recientes: 'maxy DESC, c.casting', nombre: 'c.casting',
  };
  // Sin orden explícito: primero los modelos cuyo nombre contiene lo buscado, luego los de más versiones.
  const q = (f.q ?? '').trim();
  const order = sorts[f.sort ?? ''] ?? (q ? 'hit DESC, n DESC, c.casting' : 'n DESC, c.casting');
  const page = Math.max(1, f.page ?? 1);
  const total = get<{ n: number }>(`SELECT COUNT(DISTINCT c.casting) n FROM ${from} ${w}`, ...params)!.n;
  const rows = all<Model & { hit: number }>(
    `SELECT c.casting, COUNT(*) n, MIN(c.year) miny, MAX(c.year) maxy, (c.casting LIKE ? ESCAPE '\\') hit
     FROM ${from} ${w} GROUP BY c.casting ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    `%${q.replace(/[\\%_]/g, '\\$&')}%`, ...params,
  );
  if (rows.length) {
    const names = rows.map((r) => r.casting);
    const marks = names.map(() => '?').join(',');
    // Foto representativa: la versión con foto más reciente de cada modelo (columna «suelta» junto a MAX).
    const pics = all<{ casting: string; image_url: string; color: string | null }>(
      `SELECT casting, image_url, color, MAX(COALESCE(year, 0)) FROM cars WHERE casting IN (${marks}) AND image_url IS NOT NULL GROUP BY casting`,
      ...names,
    );
    const mine = userId
      ? all<{ casting: string; n: number }>(
          `SELECT c.casting, SUM(g.qty) n FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ? AND c.casting IN (${marks}) GROUP BY c.casting`,
          userId, ...names,
        )
      : [];
    const market = all<{ casting: string; n: number; p: number }>(
      `SELECT c.casting, COUNT(*) n, MIN(l.price) p FROM listings l JOIN cars c ON c.id = l.car_id
       WHERE l.status = 'active' AND c.casting IN (${marks}) GROUP BY c.casting`,
      ...names,
    );
    for (const r of rows) {
      const mk = market.find((x) => x.casting === r.casting);
      r.offers = mk?.n ?? 0;
      r.from = mk?.p ?? null;
      const p = pics.find((x) => x.casting === r.casting);
      r.image_url = p?.image_url ?? null;
      r.color = p?.color ?? null;
      r.owned = mine.find((x) => x.casting === r.casting)?.n ?? 0;
    }
  }
  return { models: rows as Model[], total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export const getCar = (id: string) => get<Car>('SELECT * FROM cars WHERE id = ?', id);
export const years = () =>
  all<{ year: number }>('SELECT DISTINCT year FROM cars WHERE year IS NOT NULL ORDER BY year DESC').map((r) => r.year);

export type Listing = {
  id: number; seller_id: number; seller: string; seller_location: string | null; seller_public: number; car_id: string;
  garage_id: number | null; price: number; condition: string; packaging: string;
  description: string | null; status: string; buyer_id: number | null; buyer: string | null;
  created_at: string; sold_at: string | null;
  name: string; year: number | null; series: string | null; color: string | null;
  image_url: string | null; est_price: number; tier: string;
};
const LISTING_SELECT = `SELECT l.*, u.username seller, u.location seller_location, u.public seller_public, b.username buyer,
  c.name, c.year, c.series, c.color, c.image_url, c.est_price, c.tier
  FROM listings l JOIN cars c ON c.id = l.car_id JOIN users u ON u.id = l.seller_id
  LEFT JOIN users b ON b.id = l.buyer_id`;

export function listings(opts: { where?: string; params?: (string | number)[]; order?: string; limit?: number } = {}) {
  return all<Listing>(
    `${LISTING_SELECT} ${opts.where ? 'WHERE ' + opts.where : ''} ORDER BY ${opts.order ?? 'l.created_at DESC'} LIMIT ${opts.limit ?? 60}`,
    ...(opts.params ?? []),
  );
}
export const getListing = (id: number) => all<Listing>(`${LISTING_SELECT} WHERE l.id = ? LIMIT 1`, id)[0];

export type GarageItem = Car & {
  gid: number; condition: string; packaging: string; qty: number; paid: number | null;
  note: string | null; added_at: string; listing_id: number | null; photo: string | null; model: string | null;
};
/** Dirección de la foto propia de un coche del garaje (ya recortada y sin fondo). */
export const ownPhoto = (gid: number, version: string) => `/foto/${gid}?v=${encodeURIComponent(version)}`;
export function garageOf(userId: number, sort = 'recientes') {
  const sorts: Record<string, string> = {
    anio: 'c.year DESC, c.name', nombre: 'c.name',
  };
  const rows = all<GarageItem>(
    `SELECT c.*, g.id gid, g.condition, g.packaging, g.qty, g.paid, g.note, g.photo, g.model, g.created_at added_at,
      (SELECT l.id FROM listings l WHERE l.garage_id = g.id AND l.status = 'active' LIMIT 1) listing_id
     FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ?
     ORDER BY ${sorts[sort] ?? 'g.created_at DESC, g.id DESC'}`,
    userId,
  );
  // La foto que hizo el dueño manda sobre la del catálogo.
  for (const r of rows) if (r.photo) r.image_url = ownPhoto(r.gid, r.photo);
  return rows;
}

export function stats() {
  return get<{ cars: number; castings: number; miny: number; maxy: number; active: number; photos: number }>(
    `SELECT (SELECT COUNT(*) FROM cars WHERE kind = 'car') cars, (SELECT COUNT(DISTINCT casting) FROM cars WHERE kind = 'car') castings,
      (SELECT MIN(year) FROM cars) miny, (SELECT MAX(year) FROM cars) maxy,
      (SELECT COUNT(*) FROM listings WHERE status = 'active') active,
      (SELECT COUNT(*) FROM cars WHERE image_url IS NOT NULL) photos`,
  )!;
}


// ---------- marcas del usuario sobre las tarjetas ----------
export type Offer = { n: number; from: number };
export type Marks = { logged: boolean; owned: Record<string, number>; wished: Record<string, boolean>; offers: Record<string, Offer> };

/** Mercado real de cada coche: anuncios activos y precio más bajo. */
export function offersOf(ids: string[]) {
  const m: Record<string, Offer> = {};
  if (ids.length === 0) return m;
  const rows = all<{ car_id: string; n: number; p: number }>(
    `SELECT car_id, COUNT(*) n, MIN(price) p FROM listings WHERE status = 'active' AND car_id IN (${ids.map(() => '?').join(',')}) GROUP BY car_id`,
    ...ids,
  );
  for (const r of rows) m[r.car_id] = { n: r.n, from: r.p };
  return m;
}

/** Ventas cerradas de un coche dentro de la web: la única fuente de precios que se muestra. */
export function salesOf(carId: string) {
  const rows = all<{ price: number; sold_at: string }>(
    `SELECT price, sold_at FROM listings WHERE car_id = ? AND status = 'sold' AND sold_at IS NOT NULL ORDER BY sold_at`, carId,
  );
  const avg = rows.length ? rows.reduce((a, r) => a + r.price, 0) / rows.length : null;
  return { n: rows.length, avg, points: rows.map((r) => ({ date: r.sold_at.slice(0, 10), price: r.price })) };
}

/** Qué coches de `ids` tiene el usuario y cuáles están en su lista de deseos. */
export function marks(userId: number | undefined, ids: string[]): Marks {
  const wished: Record<string, boolean> = {};
  if (userId && ids.length) {
    const rows = all<{ car_id: string }>(
      `SELECT car_id FROM wishlist WHERE user_id = ? AND car_id IN (${ids.map(() => '?').join(',')})`, userId, ...ids,
    );
    for (const r of rows) wished[r.car_id] = true;
  }
  return { logged: !!userId, owned: ownedMap(userId, ids), wished, offers: offersOf(ids) };
}

// ---------- lista de deseos ----------
export type Wish = Car & { wished_at: string; min_price: number | null; listing_id: number | null };
export function wishlistOf(userId: number) {
  return all<Wish>(
    `SELECT c.*, w.created_at wished_at,
       (SELECT MIN(l.price) FROM listings l WHERE l.car_id = c.id AND l.status = 'active' AND l.seller_id != ?) min_price,
       (SELECT l.id FROM listings l WHERE l.car_id = c.id AND l.status = 'active' AND l.seller_id != ? ORDER BY l.price LIMIT 1) listing_id
     FROM wishlist w JOIN cars c ON c.id = w.car_id WHERE w.user_id = ?
     ORDER BY (min_price IS NULL), w.created_at DESC`,
    userId, userId, userId,
  );
}
export const wishCount = (userId: number) => get<{ n: number }>('SELECT COUNT(*) n FROM wishlist WHERE user_id = ?', userId)!.n;

// ---------- series: qué tengo y qué me falta ----------
export type SeriesProgress = { series: string; year: number | null; have: number; total: number };

/** Progreso del usuario en cada serie (serie + año) de la que tiene al menos un coche. */
export function seriesProgress(userId: number) {
  return all<SeriesProgress>(
    `SELECT c.series, c.year, COUNT(DISTINCT c.id) have,
       (SELECT COUNT(*) FROM cars x WHERE x.series = c.series AND x.year IS c.year) total
     FROM garage g JOIN cars c ON c.id = g.car_id
     WHERE g.user_id = ? AND c.series IS NOT NULL
     GROUP BY c.series, c.year
     ORDER BY (have * 1.0 / total) DESC, have DESC, c.series`,
    userId,
  );
}
export const seriesUrl = (s: { series: string; year: number | null }) =>
  `/catalogo?series=${encodeURIComponent(s.series)}${s.year ? `&year=${s.year}` : ''}`;

/** Coches que le faltan al usuario en las series que tiene más avanzadas (y abarcables). */
export function missingInSeries(userId: number, maxSeries = 3, perSeries = 6) {
  const open = seriesProgress(userId).filter((s) => s.have < s.total && s.total <= 40 && s.have >= 2).slice(0, maxSeries);
  return open.map((s) => ({
    ...s,
    cars: all<Car>(
      `SELECT c.* FROM cars c WHERE c.series = ? AND c.year IS ?
         AND c.id NOT IN (SELECT car_id FROM garage WHERE user_id = ?)
       ORDER BY (c.image_url IS NULL), c.series_number, c.name LIMIT ${perSeries}`,
      s.series, s.year, userId,
    ),
  }));
}

/** Posición del usuario en la serie de un coche concreto (para la ficha). */
export function seriesContext(userId: number | undefined, car: { series: string | null; year: number | null }) {
  if (!car.series) return null;
  const total = get<{ n: number }>('SELECT COUNT(*) n FROM cars WHERE series = ? AND year IS ?', car.series, car.year)!.n;
  if (total < 2) return null;
  const have = userId
    ? get<{ n: number }>(
        `SELECT COUNT(DISTINCT c.id) n FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ? AND c.series = ? AND c.year IS ?`,
        userId, car.series, car.year,
      )!.n
    : 0;
  return { total, have };
}

// ---------- descubrir ----------
/** Último año ya publicado (el catálogo incluye lanzamientos anunciados a futuro). */
export function currentYear() {
  const now = new Date().getFullYear();
  return get<{ y: number }>(`SELECT MAX(year) y FROM cars WHERE kind = 'car' AND year <= ?`, now)?.y ?? now;
}

/** Novedades del año: un coche por modelo, los últimos añadidos primero. */
export function newReleases(year: number, limit = 12) {
  return all<Car>(
    `SELECT *, MAX(rid) FROM cars WHERE kind = 'car' AND year = ? AND image_url IS NOT NULL
     GROUP BY casting ORDER BY MAX(rid) DESC LIMIT ${limit}`,
    year,
  );
}

/** Otras versiones de los modelos que el usuario ya tiene y aún no posee. */
export function moreOfMyModels(userId: number, limit = 12) {
  return all<Car>(
    `SELECT c.*, MAX(COALESCE(c.year, 0)) FROM cars c
     WHERE c.kind = 'car' AND c.image_url IS NOT NULL
       AND c.casting IN (SELECT DISTINCT x.casting FROM garage g JOIN cars x ON x.id = g.car_id WHERE g.user_id = ?)
       AND c.id NOT IN (SELECT car_id FROM garage WHERE user_id = ?)
     GROUP BY c.casting ORDER BY MAX(COALESCE(c.year, 0)) DESC LIMIT ${limit}`,
    userId, userId,
  );
}

/** Series con más coches de un año, para explorar. */
export function topSeries(year: number, limit = 10) {
  return all<{ series: string; n: number }>(
    `SELECT series, COUNT(*) n FROM cars WHERE kind = 'car' AND year = ? AND series IS NOT NULL
       AND series NOT LIKE '%pack%' AND series NOT LIKE '%exclusive%'
     GROUP BY series HAVING n BETWEEN 5 AND 40 ORDER BY n DESC, series LIMIT ${limit}`,
    year,
  );
}

// ---------- portada ----------
export type BrandTile = { brand: string; n: number; models: number; image_url: string | null; color: string | null };

/** Marcas con más coches, cada una con la foto de uno de sus coches recientes. */
export function topBrands(limit = 8) {
  const rows = all<BrandTile>(
    `SELECT brand, COUNT(*) n, COUNT(DISTINCT casting) models FROM cars
     WHERE kind = 'car' AND brand IS NOT NULL GROUP BY brand ORDER BY n DESC LIMIT ${limit}`,
  );
  for (const r of rows) {
    const pic = get<{ image_url: string; color: string | null }>(
      `SELECT image_url, color FROM cars WHERE brand = ? AND kind = 'car' AND image_url IS NOT NULL AND tier IN ('premium', 'rlc')
       ORDER BY year DESC, rid DESC LIMIT 1`, r.brand,
    );
    r.image_url = pic?.image_url ?? null;
    r.color = pic?.color ?? null;
  }
  return rows;
}
export const brandList = () =>
  all<{ brand: string; n: number }>(`SELECT brand, COUNT(*) n FROM cars WHERE kind = 'car' AND brand IS NOT NULL GROUP BY brand ORDER BY brand`);

/** Coches que tienen vendedores ahora mismo, los de anuncio más reciente primero. */
export function marketCars(limit = 12) {
  return all<Car>(
    `SELECT c.*, MAX(l.created_at) latest FROM listings l JOIN cars c ON c.id = l.car_id
     WHERE l.status = 'active' GROUP BY c.id ORDER BY latest DESC LIMIT ${limit}`,
  );
}

/** Un coche con foto de cada tipo codiciado, con cuántos hay en el catálogo. */
export function tierTiles(tiers: string[]) {
  return tiers.map((tier) => ({
    tier,
    n: get<{ n: number }>(`SELECT COUNT(*) n FROM cars WHERE tier = ? AND kind = 'car'`, tier)!.n,
    car: get<Car>(`SELECT * FROM cars WHERE tier = ? AND kind = 'car' AND image_url IS NOT NULL ORDER BY year DESC, rid DESC LIMIT 1`, tier),
  }));
}

export const carsByIds = (ids: string[]) =>
  ids.length ? all<Car>(`SELECT * FROM cars WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];
