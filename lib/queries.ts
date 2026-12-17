import { availableListing } from './orders.mjs';
import { memo } from './memo';
import { own } from './own';
import { all, get } from './db';
import { MARCAS_JUGUETE, marcaEnTexto } from './marcas.mjs';

export type Car = {
  rid: number; id: string; casting: string | null; name: string; year: number | null;
  series: string | null; series_number: string | null; collector_number: string | null;
  toy_number: string | null; color: string | null; tampo: string | null; base_color: string | null;
  window_color: string | null; interior_color: string | null; wheel_type: string | null;
  country: string | null; notes: string | null; image_url: string | null; source_url: string | null;
  tier: string; est_price: number; trend_30d: number; kind: string; brand: string | null;
  /** Fabricante del juguete (Hot Wheels, Matchbox…). `brand` es la marca del coche real. */
  maker: string; scale: string | null; maker_ref: string | null; licence: string | null; added_by: number | null;
};

export type Filters = {
  q?: string; year?: number; tier?: string; series?: string; casting?: string;
  img?: boolean; sort?: string; page?: number;
  /** 'car' | 'monster' | 'other'; sin valor no se filtra por clase de producto. */
  kind?: string;
  /** Marca del coche real. */
  brand?: string;
  /** Fabricante del juguete (nombre canónico de lib/marcas.mjs). */
  maker?: string;
  /** Década (1970, 1980…): años de `decade` a `decade + 9`. */
  decade?: number;
  /** Familia de color (clave de COLORS). */
  colour?: string;
  /** País de fabricación (clave de COUNTRIES). */
  country?: string;
  /** Solo coches con algún anuncio activo. */
  selling?: boolean;
  /** Respecto a la colección de `userId`: 'tengo' | 'falta' | 'deseo'. */
  mine?: string;
  userId?: number;
};

// El catálogo escribe los colores en inglés y con mil matices («Metalflake Dark Blue»); se agrupan en familias.
export const COLORS: Record<string, { label: string; hex: string; words: string[] }> = {
  rojo: { label: 'Rojo', hex: '#d62828', words: ['red', 'crimson', 'burgundy', 'maroon'] },
  naranja: { label: 'Naranja', hex: '#f77f00', words: ['orange'] },
  amarillo: { label: 'Amarillo', hex: '#ffd60a', words: ['yellow'] },
  verde: { label: 'Verde', hex: '#2a9d4b', words: ['green', 'olive', 'lime'] },
  azul: { label: 'Azul', hex: '#1d6fd8', words: ['blue', 'aqua', 'teal', 'turquoise', 'navy'] },
  morado: { label: 'Morado', hex: '#7b2cbf', words: ['purple', 'violet', 'magenta'] },
  rosa: { label: 'Rosa', hex: '#ff6fae', words: ['pink', 'rose'] },
  blanco: { label: 'Blanco', hex: '#f4f4f4', words: ['white'] },
  negro: { label: 'Negro', hex: '#1a1a1a', words: ['black'] },
  gris: { label: 'Gris y plata', hex: '#9aa0a6', words: ['silver', 'gray', 'grey', 'zamac', 'chrome'] },
  dorado: { label: 'Dorado', hex: '#c9a227', words: ['gold'] },
  marron: { label: 'Marrón', hex: '#7f5539', words: ['brown', 'tan', 'bronze', 'copper'] },
};
// Países de fabricación, con las distintas formas en que los escribe la wiki.
export const COUNTRIES: Record<string, { label: string; names: string[] }> = {
  my: { label: 'Malasia', names: ['Malaysia'] },
  th: { label: 'Tailandia', names: ['Thailand'] },
  cn: { label: 'China', names: ['China'] },
  hk: { label: 'Hong Kong', names: ['Hong Kong', 'HK'] },
  id: { label: 'Indonesia', names: ['Indonesia'] },
  us: { label: 'Estados Unidos', names: ['USA', 'US', 'United States', 'U.S.A.'] },
  in: { label: 'India', names: ['India'] },
  mx: { label: 'México', names: ['Mexico'] },
  fr: { label: 'Francia', names: ['France'] },
  it: { label: 'Italia', names: ['Italy'] },
};
export const PAGE_SIZE = 48;

function ftsQuery(q: string) {
  const toks = q.toLowerCase().match(/[\p{L}\p{N}]+/gu);
  return toks ? toks.slice(0, 8).map((t) => `"${t}"*`).join(' ') : null;
}

/** FROM y WHERE comunes a la búsqueda por versiones y por modelos. */
export function scope(f: Filters) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  let from = 'cars c';
  // «matchbox mustang»: el nombre de un fabricante en la búsqueda funciona como filtro y no se busca como texto.
  const inQ = f.q && !f.maker ? marcaEnTexto(f.q) : null;
  const maker = f.maker ?? inQ?.marca;
  const match = inQ ? (inQ.resto ? ftsQuery(inQ.resto) : null) : f.q ? ftsQuery(f.q) : null;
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
  if (maker) { where.push('c.maker = ?'); params.push(maker); }
  if (f.decade) { where.push('c.year BETWEEN ? AND ?'); params.push(f.decade, f.decade + 9); }
  const col = own(COLORS, f.colour);
  if (col) {
    // Palabra completa («red» no casa con «coloured»), buscada en la columna color del índice de texto: recorrer
    // las 56.000 fichas con LIKE tardaba unos 200 ms. Las palabras son fijas (COLORS), no vienen del visitante.
    where.push('c.rid IN (SELECT rowid FROM cars_fts WHERE cars_fts MATCH ?)');
    params.push(`color : (${col.words.join(' OR ')})`);
  }
  const ctry = own(COUNTRIES, f.country);
  if (ctry) { where.push(`c.country IN (${ctry.names.map(() => '?').join(',')})`); params.push(...ctry.names); }
  // Estos filtros van por rid (la clave interna) y no con EXISTS por coche: así no hace falta leer cada ficha
  // para sacar su id, y «en venta» baja de unos 100 ms a menos de 1 ms (medido en trabajo/servidor/).
  if (f.selling) where.push(`c.rid IN (SELECT c2.rid FROM listings l JOIN cars c2 ON c2.id = l.car_id WHERE ${availableListing()})`);
  if (f.userId && f.mine === 'tengo') { where.push('c.rid IN (SELECT c2.rid FROM garage g JOIN cars c2 ON c2.id = g.car_id WHERE g.user_id = ?)'); params.push(f.userId); }
  if (f.userId && f.mine === 'falta') { where.push('c.rid NOT IN (SELECT c2.rid FROM garage g JOIN cars c2 ON c2.id = g.car_id WHERE g.user_id = ?)'); params.push(f.userId); }
  if (f.userId && f.mine === 'deseo') { where.push('c.rid IN (SELECT c2.rid FROM wishlist wl JOIN cars c2 ON c2.id = wl.car_id WHERE wl.user_id = ?)'); params.push(f.userId); }
  return { from, w: where.length ? `WHERE ${where.join(' AND ')}` : '', params, match, text: inQ ? inQ.resto : (f.q ?? '') };
}

/** La página pedida, dentro de las que existen. */
const clampPage = (page: number | undefined, total: number) => Math.min(Math.max(1, Math.ceil(total / PAGE_SIZE)), Math.max(1, page ?? 1));

export function searchCars(f: Filters) {
  const { from, w, params, match } = scope(f);
  const sorts: Record<string, string> = {
    nombre: 'c.name',
    antiguos: 'c.year IS NULL, c.year ASC, c.name',
    recientes: 'c.year DESC, c.name',
  };
  const order = own(sorts, f.sort) ?? (match ? '(c.image_url IS NULL), cars_fts.rank, c.year DESC' : '(c.image_url IS NULL), c.year DESC, c.name');
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM ${from} ${w}`, ...params)!.n;
  const page = clampPage(f.page, total);
  // Se ordenan solo los números de fila y luego se leen los 48 coches: ordenar las filas enteras cuesta mucho más.
  const rids = all<{ rid: number }>(
    `SELECT c.rid FROM ${from} ${w} ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    ...params,
  ).map((r) => r.rid);
  const found = new Map((rids.length ? all<Car & { rid: number }>(`SELECT * FROM cars WHERE rid IN (${rids.map(() => '?').join(',')})`, ...rids) : []).map((c) => [c.rid, c]));
  const cars: Car[] = rids.map((r) => found.get(r)!);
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
  casting: string; maker: string; n: number; miny: number | null; maxy: number | null;
  image_url: string | null; color: string | null; owned: number;
  /** Mercado real: cuántos anuncios activos hay de este modelo y el precio más bajo. */
  offers: number; from: number | null;
};

/** Modelos (castings) que cumplen los filtros, con el resumen de sus versiones. */
export function searchModels(f: Filters, userId?: number) {
  const { from, w, params, text } = scope(f);
  const sorts: Record<string, string> = {
    antiguos: 'miny IS NULL, miny ASC, c.casting', recientes: 'maxy DESC, c.casting', nombre: 'c.casting',
  };
  // Sin orden explícito: primero los modelos cuyo nombre contiene lo buscado, luego los de más versiones.
  const q = text.trim();
  const order = own(sorts, f.sort) ?? (q ? 'hit DESC, n DESC, c.casting' : 'n DESC, c.casting');
  // Un modelo es (fabricante, casting): el «'67 Mustang» de Hot Wheels y el de Matchbox son modelos distintos.
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM (SELECT 1 FROM ${from} ${w} GROUP BY c.maker, c.casting)`, ...params)!.n;
  const page = clampPage(f.page, total);
  const rows = all<Model & { hit: number }>(
    `SELECT c.casting, c.maker, COUNT(*) n, MIN(c.year) miny, MAX(c.year) maxy, (c.casting LIKE ? ESCAPE '\\') hit
     FROM ${from} ${w} GROUP BY c.maker, c.casting ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    `%${q.replace(/[\\%_]/g, '\\$&')}%`, ...params,
  );
  if (rows.length) {
    const names = rows.map((r) => r.casting);
    const marks = names.map(() => '?').join(',');
    // Foto representativa: la versión con foto más reciente de cada modelo (columna «suelta» junto a MAX).
    type Key = { casting: string; maker: string };
    const same = (a: Key, b: Key) => a.casting === b.casting && a.maker === b.maker;
    const pics = all<Key & { image_url: string; color: string | null }>(
      `SELECT casting, maker, image_url, color, MAX(COALESCE(year, 0)) FROM cars WHERE casting IN (${marks}) AND image_url IS NOT NULL GROUP BY maker, casting`,
      ...names,
    );
    // Con filtros (color, año, tipo…), la foto debe ser de una versión que los cumpla: buscando «rojo» se ve el rojo.
    const fit = w
      ? all<Key & { image_url: string; color: string | null }>(
          `SELECT c.casting, c.maker, c.image_url, c.color, MAX(COALESCE(c.year, 0)) FROM ${from} ${w} AND c.casting IN (${marks}) AND c.image_url IS NOT NULL GROUP BY c.maker, c.casting`,
          ...params, ...names,
        )
      : [];
    for (const p of fit) { const i = pics.findIndex((x) => same(x, p)); if (i >= 0) pics[i] = p; else pics.push(p); }
    const mine = userId
      ? all<Key & { n: number }>(
          `SELECT c.casting, c.maker, SUM(g.qty) n FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ? AND c.casting IN (${marks}) GROUP BY c.maker, c.casting`,
          userId, ...names,
        )
      : [];
    const market = all<Key & { n: number; p: number }>(
      `SELECT c.casting, c.maker, COUNT(*) n, MIN(l.price) p FROM listings l JOIN cars c ON c.id = l.car_id
       WHERE ${availableListing()} AND c.casting IN (${marks}) GROUP BY c.maker, c.casting`,
      ...names,
    );
    for (const r of rows) {
      const mk = market.find((x) => same(x, r));
      r.offers = mk?.n ?? 0;
      r.from = mk?.p ?? null;
      const p = pics.find((x) => same(x, r));
      r.image_url = p?.image_url ?? null;
      r.color = p?.color ?? null;
      r.owned = mine.find((x) => same(x, r))?.n ?? 0;
    }
  }
  return { models: rows as Model[], total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

/** Fichas de cada fabricante (todas las clases), con las marcas sin ninguna ficha a 0, en el orden de lib/marcas.mjs. */
export const makerCounts = memo(function () {
  const n = new Map(all<{ maker: string; n: number }>('SELECT maker, COUNT(*) n FROM cars GROUP BY maker').map((r) => [r.maker, r.n]));
  return MARCAS_JUGUETE.map((m) => ({ ...m, n: n.get(m.name) ?? 0 }));
});

export const getCar = (id: string) => get<Car>('SELECT * FROM cars WHERE id = ?', id);
export const years = memo(() =>
  all<{ year: number }>('SELECT DISTINCT year FROM cars WHERE year IS NOT NULL ORDER BY year DESC').map((r) => r.year));

export type Listing = {
  revision:number; shipping:number; domestic:string|null; base_cents:number|null; tariff_id:number|null; card_condition:string|null;
  id: number; seller_id: number; seller: string; seller_location: string | null; seller_public: number; car_id: string;
  /** 'tienda' (vendedor profesional) o 'particular', como lo marca el vendedor en su cuenta. */
  seller_type: string; seller_country: string|null;
  garage_id: number | null; price: number; condition: string; packaging: string; is_lot: number;
  description: string | null; status: string; buyer_id: number | null; buyer: string | null;
  created_at: string; sold_at: string | null; photo: string | null;
  name: string; year: number | null; series: string | null; color: string | null;
  image_url: string | null; est_price: number; tier: string;
};
const LISTING_SELECT = `SELECT l.*, u.username seller, u.location seller_location, u.public seller_public, u.seller_type, b.username buyer, m.country seller_country,
  c.name, c.year, c.series, c.color, c.image_url, c.est_price, c.tier
  FROM listings l JOIN cars c ON c.id = l.car_id JOIN users u ON u.id = l.seller_id
  LEFT JOIN merchants m ON m.user_id = u.id
  LEFT JOIN users b ON b.id = l.buyer_id`;

export function listings(opts: { where?: string; params?: (string | number)[]; order?: string; limit?: number; offset?: number } = {}) {
  return all<Listing>(
    `${LISTING_SELECT} ${opts.where ? 'WHERE ' + opts.where : ''} ORDER BY ${opts.order ?? 'l.created_at DESC'}, l.id DESC LIMIT ? OFFSET ?`,
    ...(opts.params ?? []), opts.limit ?? 60, opts.offset ?? 0,
  );
}
export const getListing = (id: number) => all<Listing>(`${LISTING_SELECT} WHERE l.id = ? LIMIT 1`, id)[0];

export type GarageItem = Car & {
  gid: number; condition: string; packaging: string; qty: number; paid: number | null;
  note: string | null; added_at: string; listing_id: number | null; photo: string | null; model: string | null;
};
/** Dirección de la foto propia de un coche del garaje (ya recortada y sin fondo). */
/** Dirección de la foto real de un anuncio. */
export const listingPhoto = (id: number, version: string) => `/foto/anuncio/${id}?v=${encodeURIComponent(version)}`;
export const ownPhoto = (gid: number, version: string) => `/foto/${gid}?v=${encodeURIComponent(version)}`;
export function garageOf(userId: number, sort = 'recientes') {
  const sorts: Record<string, string> = {
    anio: 'c.year DESC, c.name', nombre: 'c.name',
  };
  const rows = all<GarageItem>(
    `SELECT c.*, g.id gid, g.condition, g.packaging, g.qty, g.paid, g.note, g.photo, g.model, g.created_at added_at,
      (SELECT l.id FROM listings l WHERE l.garage_id = g.id AND l.status = 'active' LIMIT 1) listing_id
     FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ?
     ORDER BY ${own(sorts, sort) ?? 'g.created_at DESC, g.id DESC'}`,
    userId,
  );
  // La foto que hizo el dueño manda sobre la del catálogo.
  for (const r of rows) if (r.photo) r.image_url = ownPhoto(r.gid, r.photo);
  return rows;
}

export const stats = memo(function () {
  return get<{ cars: number; castings: number; miny: number; maxy: number; active: number; photos: number }>(
    `SELECT (SELECT COUNT(*) FROM cars WHERE kind = 'car') cars, (SELECT COUNT(*) FROM (SELECT 1 FROM cars WHERE kind = 'car' GROUP BY maker, casting)) castings,
      (SELECT MIN(year) FROM cars) miny, (SELECT MAX(year) FROM cars) maxy,
      (SELECT COUNT(*) FROM listings l WHERE ${availableListing()}) active,
      (SELECT COUNT(*) FROM cars WHERE image_url IS NOT NULL) photos`,
  )!;
}, 60);


// ---------- marcas del usuario sobre las tarjetas ----------
export type Offer = { n: number; from: number };
export type Marks = { logged: boolean; owned: Record<string, number>; wished: Record<string, boolean>; offers: Record<string, Offer> };

/** Mercado real de cada coche: anuncios activos y precio más bajo. */
export function offersOf(ids: string[]) {
  const m: Record<string, Offer> = {};
  if (ids.length === 0) return m;
  const rows = all<{ car_id: string; n: number; p: number }>(
    `SELECT car_id, COUNT(*) n, MIN(price) p FROM listings l WHERE ${availableListing()} AND car_id IN (${ids.map(() => '?').join(',')}) GROUP BY car_id`,
    ...ids,
  );
  for (const r of rows) m[r.car_id] = { n: r.n, from: r.p };
  return m;
}

/** Ventas cerradas de un coche dentro de la web: la única fuente de precios que se muestra. */
export function salesOf(carId: string, packaging?: string) {
  const rows = all<{ price: number; sold_at: string }>(
    `SELECT price, sold_at FROM listings WHERE car_id = ? AND status = 'sold' AND sold_at IS NOT NULL${packaging ? ' AND packaging = ?' : ''} ORDER BY sold_at`,
    ...(packaging ? [carId, packaging] : [carId]),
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
       (SELECT MIN(l.price) FROM listings l WHERE l.car_id = c.id AND ${availableListing()} AND l.seller_id != ?) min_price,
       (SELECT l.id FROM listings l WHERE l.car_id = c.id AND ${availableListing()} AND l.seller_id != ? ORDER BY l.price LIMIT 1) listing_id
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
  `/descubrir?series=${encodeURIComponent(s.series)}${s.year ? `&year=${s.year}` : ''}`;

/** La serie que el usuario tiene más avanzada sin completar, con todos sus coches: los que tiene y los que le faltan. */
export function seriesAlbum(userId: number) {
  const s = seriesProgress(userId).find((x) => x.have < x.total && x.total >= 4 && x.total <= 24 && x.have >= 2);
  return s && {
    ...s,
    cars: all<Car & { owned: number }>(
      `SELECT c.*, EXISTS (SELECT 1 FROM garage g WHERE g.user_id = ? AND g.car_id = c.id) owned FROM cars c
       WHERE c.series = ? AND c.year IS ? ORDER BY owned DESC, (c.image_url IS NULL), c.series_number, c.name LIMIT 12`, userId, s.series, s.year),
  };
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
export const currentYear = memo(function () {
  const now = new Date().getFullYear();
  return get<{ y: number }>(`SELECT MAX(year) y FROM cars WHERE kind = 'car' AND year <= ?`, now)?.y ?? now;
});

/** Novedades del año: un coche por modelo, los últimos añadidos primero. */
export const newReleases = memo(function (year: number, limit = 12) {
  return all<Car>(
    `SELECT *, MAX(rid) FROM cars WHERE kind = 'car' AND year = ? AND image_url IS NOT NULL
     GROUP BY maker, casting ORDER BY MAX(rid) DESC LIMIT ${limit}`,
    year,
  );
});

/** Series con más coches de un año, para explorar. */
export const topSeries = memo(function (year: number, limit = 10) {
  return all<{ series: string; n: number }>(
    `SELECT series, COUNT(*) n FROM cars WHERE kind = 'car' AND year = ? AND series IS NOT NULL
       AND series NOT LIKE '%pack%' AND series NOT LIKE '%exclusive%'
     GROUP BY series HAVING n BETWEEN 5 AND 40 ORDER BY n DESC, series LIMIT ${limit}`,
    year,
  );
});

// ---------- portada ----------
export type BrandTile = { brand: string; n: number; models: number; image_url: string | null; color: string | null };

/** Marcas con más coches, cada una con la foto de uno de sus coches recientes. */
export const topBrands = memo(function (limit = 8) {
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
});
export const brandList = memo(() =>
  all<{ brand: string; n: number }>(`SELECT brand, COUNT(*) n FROM cars WHERE kind = 'car' AND brand IS NOT NULL GROUP BY brand ORDER BY brand`));

/** Coches que tienen vendedores ahora mismo, los de anuncio más reciente primero. */
export function marketCars(limit = 12) {
  return all<Car>(
    `SELECT c.*, MAX(l.created_at) latest FROM listings l JOIN cars c ON c.id = l.car_id
     WHERE ${availableListing()} GROUP BY c.id ORDER BY latest DESC LIMIT ${limit}`,
  );
}

/** Un coche con foto de cada tipo codiciado, con cuántos hay en el catálogo. */
export const tierTiles = memo(function (tiers: string[]) {
  return tiers.map((tier) => ({
    tier,
    n: get<{ n: number }>(`SELECT COUNT(*) n FROM cars WHERE tier = ? AND kind = 'car'`, tier)!.n,
    car: get<Car>(`SELECT * FROM cars WHERE tier = ? AND kind = 'car' AND image_url IS NOT NULL ORDER BY year DESC, rid DESC LIMIT 1`, tier),
  }));
});

export const carsByIds = (ids: string[]) =>
  ids.length ? all<Car>(`SELECT * FROM cars WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids) : [];

// ---------- novedades ----------
/** Años con lanzamientos que se pueden consultar en Novedades: el siguiente (anunciados), el actual y dos atrás. */
export const releaseYears = memo(function () {
  const y = currentYear();
  return all<{ year: number; n: number }>(
    `SELECT year, COUNT(*) n FROM cars WHERE kind = 'car' AND year BETWEEN ? AND ? GROUP BY year ORDER BY year DESC`, y - 2, y + 1,
  );
});

/** Modelos que debutan ese año: su casting no existía en el catálogo en años anteriores. */
export const debuts = memo(function (year: number, limit = 18) {
  const where = `c.kind = 'car' AND c.year = ? AND c.casting IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM cars o WHERE o.casting = c.casting AND o.maker = c.maker AND o.year < ?)`;
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM (SELECT 1 FROM cars c WHERE ${where} GROUP BY c.maker, c.casting)`, year, year)!.n;
  const cars = all<Car>(
    `SELECT c.*, MAX(c.image_url IS NOT NULL) FROM cars c WHERE ${where} GROUP BY c.maker, c.casting
     ORDER BY (c.image_url IS NULL), (c.brand IS NULL), c.rid DESC LIMIT ${limit}`, year, year,
  );
  return { total, cars };
});

/** Coches de un tipo (Super Treasure Hunt, RLC…) lanzados ese año. */
export const releasesByTier = memo(function (year: number, tier: string, limit = 20) {
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM cars WHERE kind = 'car' AND year = ? AND tier = ?`, year, tier)!.n;
  const cars = all<Car>(
    `SELECT * FROM cars WHERE kind = 'car' AND year = ? AND tier = ? ORDER BY (image_url IS NULL), collector_number, name LIMIT ${limit}`, year, tier,
  );
  return { total, cars };
});

export type SeriesTile = { series: string; n: number; have: number; premium: number; image_url: string | null; color: string | null };
/** Todas las series del año, con una foto y cuántos coches tiene ya el usuario. */
export function seriesOfYear(year: number, userId?: number) {
  return all<SeriesTile>(
    `SELECT c.series, COUNT(*) n, MAX(c.tier = 'premium') premium,
       (SELECT COUNT(DISTINCT g.car_id) FROM garage g JOIN cars x ON x.id = g.car_id WHERE g.user_id = ? AND x.series = c.series AND x.year = c.year) have,
       (SELECT x.image_url FROM cars x WHERE x.series = c.series AND x.year = c.year AND x.image_url IS NOT NULL ORDER BY x.rid DESC LIMIT 1) image_url,
       (SELECT x.color FROM cars x WHERE x.series = c.series AND x.year = c.year AND x.image_url IS NOT NULL ORDER BY x.rid DESC LIMIT 1) color
     FROM cars c WHERE c.kind = 'car' AND c.year = ? AND c.series IS NOT NULL AND c.series != ''
     GROUP BY c.series HAVING n >= 3
     ORDER BY (c.series LIKE '%pack%' OR c.series LIKE '%exclusive%'), premium, n DESC, c.series`,
    userId ?? 0, year,
  );
}
