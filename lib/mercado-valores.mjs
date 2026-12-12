// «Mercado de valores» (/tendencias): todos los modelos del catálogo con sus ventas cerradas en la web. Mismas filas
// que el historial de cada modelo (lib/historial-ventas.mjs): listings con status 'sold' y sold_at. Sin eBay, sin
// estimaciones y sin rellenar: un modelo sin ventas sale como «Sin ventas todavía».
//
// Rendimiento (medido sobre 91.994 fichas, ver trabajo/historial/entrega.md): ordenar el catálogo entero por una
// columna de ventas obliga a ordenar 81.000 filas a mano (120–280 ms). Por eso la página va en dos tramos:
//   1. los modelos con ventas (pocos), leídos desde el agregado de ventas y ordenados por la venta;
//   2. el resto del catálogo, en el orden de siempre por el índice cars_kind_order y quitando los vendidos por rid.
import { USUARIOS_DE_EJEMPLO } from './precios-core.mjs';
import { ms } from './historial-ventas.mjs';

/** Órdenes de la página. Los de venta ponen primero los modelos con ventas y después el resto del catálogo. */
export const ORDENES = /** @type {const} */ ({
  recientes: 'v.ult DESC, c.rid',
  ventas: 'v.n DESC, v.ult DESC, c.rid',
  precio_asc: 'v.precio ASC, v.ult DESC, c.rid',
  precio_desc: 'v.precio DESC, v.ult DESC, c.rid',
  nombre: null,
});
export const ORDEN_DEFECTO = 'recientes';
/** @param {unknown} v @returns {keyof typeof ORDENES} */
export const ordenDe = (v) => (typeof v === 'string' && Object.hasOwn(ORDENES, v) ? /** @type {keyof typeof ORDENES} */ (v) : ORDEN_DEFECTO);

const VENDIDA = `status = 'sold' AND sold_at IS NOT NULL`;
const VENDIDA_L = `l.status = 'sold' AND l.sold_at IS NOT NULL`;
/**
 * Agregado de ventas por modelo en una sola lectura. Con MAX(), SQLite toma `price` de la fila de la venta más reciente
 * (columna «suelta», documentado en SQLite). Va entero por el índice parcial listings_vendidas, sin ordenar a mano.
 */
export const AGREGADO = `SELECT car_id, COUNT(*) n, MAX(sold_at) ult, price precio FROM listings INDEXED BY listings_vendidas WHERE ${VENDIDA} GROUP BY car_id`;

/** @type {WeakSet<object>} */
const conIndice = new WeakSet();
/**
 * Índice parcial de las ventas: solo las filas vendidas, por modelo y fecha, con el precio (cubre el agregado y la
 * lectura de las ventas de una página). Se crea aquí y no en lib/dbcore.mjs porque ese archivo lo estaba tocando otra
 * tarea a la vez; pendiente de pasar a una migración numerada. CREATE INDEX IF NOT EXISTS: crearlo dos veces no hace nada.
 * @param {import('node:sqlite').DatabaseSync} db
 */
export function asegurarIndice(db) {
  if (conIndice.has(db)) return;
  db.exec(`CREATE INDEX IF NOT EXISTS listings_vendidas ON listings(car_id, sold_at, price) WHERE ${VENDIDA}`);
  conIndice.add(db);
}

/**
 * @typedef {{ from: string, w: string, params: (string | number)[], match?: string | null }} Alcance
 * FROM y WHERE de la búsqueda del catálogo (lib/queries.ts › scope): `from` es «cars c» o, con texto,
 * «cars_fts JOIN cars c ON c.rid = cars_fts.rowid».
 */

/** FROM que empieza por el agregado de ventas (pocas filas) y llega a la ficha por su id, sin recorrer el catálogo. */
function desdeVentas(/** @type {Alcance} */ a) {
  const fts = a.from.startsWith('cars_fts');
  return `v CROSS JOIN cars c ON c.id = v.car_id${fts ? ' JOIN cars_fts ON cars_fts.rowid = c.rid' : ''}`;
}

/**
 * Una página de modelos (rid de cars, en orden) para el Mercado de valores.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {Alcance} a
 * @param {{ orden?: string, soloVentas?: boolean, page?: number, size?: number }} o
 * @returns {{ rids: number[], total: number, conVentas: number, page: number, pages: number }}
 */
export function paginaValores(db, a, o = {}) {
  asegurarIndice(db);
  const size = o.size ?? 48;
  const orden = ordenDe(o.orden);
  const W = `WITH v AS MATERIALIZED (${AGREGADO})`;
  const and = (extra) => (a.w ? `${a.w} AND ${extra}` : `WHERE ${extra}`);
  const conVentas = /** @type {{ n: number }} */ (db.prepare(`${W} SELECT COUNT(*) n FROM ${desdeVentas(a)} ${a.w}`).get(...a.params)).n;
  const total = o.soloVentas ? conVentas : /** @type {{ n: number }} */ (db.prepare(`SELECT COUNT(*) n FROM ${a.from} ${a.w}`).get(...a.params)).n;
  const pages = Math.max(1, Math.ceil(total / size));
  const page = Math.min(pages, Math.max(1, o.page ?? 1));
  const offset = (page - 1) * size;
  const resto = a.match ? '(c.image_url IS NULL), cars_fts.rank, c.year DESC, c.rid' : '(c.image_url IS NULL), c.year DESC, c.name, c.rid';
  /** @type {number[]} */
  const rids = [];
  const leer = (sql, ...p) => { for (const r of /** @type {{ rid: number }[]} */ (db.prepare(sql).all(...a.params, ...p))) rids.push(Number(r.rid)); };

  const porVenta = ORDENES[orden];
  if (porVenta == null) {
    // Por nombre: todo el catálogo junto, con o sin ventas (mismo coste que «Por nombre» en Descubrir).
    if (o.soloVentas) leer(`${W} SELECT c.rid FROM ${desdeVentas(a)} ${a.w} ORDER BY c.name, c.rid LIMIT ? OFFSET ?`, size, offset);
    else leer(`SELECT c.rid FROM ${a.from} ${a.w} ORDER BY c.name, c.rid LIMIT ? OFFSET ?`, size, offset);
    return { rids, total, conVentas, page, pages };
  }
  // Tramo 1: los modelos con ventas.
  if (offset < conVentas) leer(`${W} SELECT c.rid FROM ${desdeVentas(a)} ${a.w} ORDER BY ${porVenta} LIMIT ? OFFSET ?`, size, offset);
  // Tramo 2: el resto del catálogo, sin los vendidos (por rid, como el filtro «Con vendedores» de Descubrir).
  const faltan = size - rids.length;
  if (!o.soloVentas && faltan > 0) {
    const sinVentas = `c.rid NOT IN (SELECT c2.rid FROM listings l JOIN cars c2 ON c2.id = l.car_id WHERE ${VENDIDA_L})`;
    leer(`SELECT c.rid FROM ${a.from} ${and(sinVentas)} ORDER BY ${resto} LIMIT ? OFFSET ?`, faltan, Math.max(0, offset - conVentas));
  }
  return { rids, total, conVentas, page, pages };
}

/**
 * @typedef {{ n: number, ultimo: number, fecha: string, puntos: { t: number, precio: number }[], ejemplo: boolean }} Ventas
 * Ventas de cada modelo de una página, en una sola consulta (por el índice parcial). Solo aparecen los que tienen ventas.
 * @param {import('node:sqlite').DatabaseSync} db @param {string[]} ids @returns {Map<string, Ventas>}
 */
export function ventasDePagina(db, ids) {
  /** @type {Map<string, Ventas>} */
  const out = new Map();
  if (!ids.length) return out;
  asegurarIndice(db);
  const filas = /** @type {any[]} */ (db.prepare(
    `SELECT l.car_id, l.id, l.price, l.sold_at, s.username su, b.username bu
     FROM listings l INDEXED BY listings_vendidas LEFT JOIN users s ON s.id = l.seller_id LEFT JOIN users b ON b.id = l.buyer_id
     WHERE ${VENDIDA_L} AND l.car_id IN (${ids.map(() => '?').join(',')})
     ORDER BY l.car_id, l.sold_at, l.id`,
  ).all(...ids));
  for (const f of filas) {
    const ej = USUARIOS_DE_EJEMPLO.includes(f.su) || USUARIOS_DE_EJEMPLO.includes(f.bu);
    const p = { t: ms(f.sold_at), precio: Number(f.price) };
    const v = out.get(f.car_id);
    if (!v) out.set(f.car_id, { n: 1, ultimo: p.precio, fecha: String(f.sold_at), puntos: [p], ejemplo: ej });
    else { v.n++; v.ultimo = p.precio; v.fecha = String(f.sold_at); v.puntos.push(p); v.ejemplo ||= ej; }
  }
  return out;
}

/**
 * Últimas ventas de toda la web, de la más reciente a la más antigua, con lo necesario para la tarjeta.
 * @param {import('node:sqlite').DatabaseSync} db @param {number} limite
 */
export function ultimasVentas(db, limite = 50) {
  const filas = /** @type {any[]} */ (db.prepare(
    `SELECT l.id, l.price, l.sold_at, l.condition, c.id car_id, c.name, c.year, c.series, c.color, c.image_url, c.tier,
            s.username su, b.username bu
     FROM listings l JOIN cars c ON c.id = l.car_id LEFT JOIN users s ON s.id = l.seller_id LEFT JOIN users b ON b.id = l.buyer_id
     WHERE ${VENDIDA_L} ORDER BY l.sold_at DESC, l.id DESC LIMIT ?`,
  ).all(limite));
  return filas.map((f) => ({
    id: Number(f.id), price: Number(f.price), sold_at: String(f.sold_at), condition: f.condition ?? null,
    car: { id: String(f.car_id), name: String(f.name), year: f.year ?? null, series: f.series ?? null, color: f.color ?? null, image_url: f.image_url ?? null, tier: String(f.tier ?? 'mainline') },
    ejemplo: USUARIOS_DE_EJEMPLO.includes(f.su) || USUARIOS_DE_EJEMPLO.includes(f.bu),
  }));
}

/** Cuántas ventas cerradas hay en toda la web (por el índice parcial). @param {import('node:sqlite').DatabaseSync} db */
export function contarVentas(db) {
  asegurarIndice(db);
  return Number(/** @type {{ n: number }} */ (db.prepare(`SELECT COUNT(*) n FROM listings INDEXED BY listings_vendidas WHERE ${VENDIDA}`).get()).n);
}

/**
 * Minigráfico: la línea de las ventas sobre un eje de fechas real, en una caja de `w` × `h`. Con menos de 2 ventas, nada.
 * Todas el mismo día: repartidas a lo ancho. Todas al mismo precio: línea en el centro.
 * @param {{ t: number, precio: number }[]} puntos @returns {string | null} atributo `points` del <polyline>
 */
export function lineaMini(puntos, w = 100, h = 28, pad = 2) {
  if (puntos.length < 2) return null;
  const ts = puntos.map((p) => p.t), ps = puntos.map((p) => p.precio);
  const t0 = Math.min(...ts), t1 = Math.max(...ts), p0 = Math.min(...ps), p1 = Math.max(...ps);
  const x = (p, i) => (t1 > t0 ? (p.t - t0) / (t1 - t0) : i / (puntos.length - 1)) * (w - 2 * pad) + pad;
  const y = (p) => (p1 > p0 ? h - pad - ((p.precio - p0) / (p1 - p0)) * (h - 2 * pad) : h / 2);
  const r = (n) => Math.round(n * 10) / 10;
  return puntos.map((p, i) => `${r(x(p, i))},${r(y(p))}`).join(' ');
}
