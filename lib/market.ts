import { all } from './db';
import { memo } from './memo';
import type { Car } from './queries';

// Datos de mercado de la portada. Todo sale de anuncios y ventas reales de la web; si no hay, el bloque no se enseña.

/** Un coche en venta: precio más bajo, cuántos lo venden y su última venta. */
export type Shop = Car & { low: number | null; sellers: number; last: number | null };

const RAILS = {
  /** Lo último que se ha puesto a la venta. */
  nuevo: { where: '1 = 1', order: 'latest DESC' },
  /** Piezas codiciadas, de más a menos precio. */
  raro: { where: `c.tier IN ('sth','rlc','redline','convention')`, order: 'low DESC' },
  /** Para empezar o completar sin gastar mucho. */
  barato: { where: 'l.price <= 5', order: 'low ASC, latest DESC' },
} as const;

export const shop = memo(function (rail: keyof typeof RAILS, limit: number) {
  const r = RAILS[rail];
  return all<Shop>(
    `SELECT c.*, MIN(l.price) low, COUNT(*) sellers, MAX(l.created_at) latest,
       (SELECT s.price FROM listings s WHERE s.car_id = c.id AND s.status = 'sold' ORDER BY s.sold_at DESC LIMIT 1) last
     FROM listings l JOIN cars c ON c.id = l.car_id WHERE l.status = 'active' AND ${r.where}
     GROUP BY c.id ORDER BY ${r.order} LIMIT ${Number(limit)}`,
  );
}, 60);

/** Los mismos coches, con su precio y vendedores si alguien los vende. */
export function shopOf(cars: Car[]): Shop[] {
  if (!cars.length) return [];
  const rows = new Map(all<{ car_id: string; low: number | null; sellers: number; last: number | null }>(
    `SELECT car_id, MIN(CASE WHEN status = 'active' THEN price END) low, SUM(status = 'active') sellers,
       (SELECT s.price FROM listings s WHERE s.car_id = l.car_id AND s.status = 'sold' ORDER BY s.sold_at DESC LIMIT 1) last
     FROM listings l WHERE car_id IN (${cars.map(() => '?').join(',')}) GROUP BY car_id`, ...cars.map((c) => c.id)).map((r) => [r.car_id, r]));
  return cars.map((c) => ({ ...c, low: rows.get(c.id)?.low ?? null, sellers: rows.get(c.id)?.sellers ?? 0, last: rows.get(c.id)?.last ?? null }));
}

export type Sale = { car_id: string; name: string; year: number | null; series: string | null; image_url: string | null; color: string | null; condition: string; packaging: string; price: number; sold_at: string };

/** Ventas cerradas, sin decir entre quiénes: las últimas o las más altas. */
export const sales = memo(function (by: 'fecha' | 'precio', limit: number) {
  return all<Sale>(
    `SELECT l.car_id, c.name, c.year, c.series, c.image_url, c.color, l.condition, l.packaging, l.price, l.sold_at
     FROM listings l JOIN cars c ON c.id = l.car_id WHERE l.status = 'sold' AND l.sold_at IS NOT NULL
     ORDER BY ${by === 'fecha' ? 'l.sold_at' : 'l.price'} DESC LIMIT ${Number(limit)}`,
  );
}, 60);

// ---------- /mercado: coches en venta con filtros ----------
// `fab` es el fabricante de la miniatura (cars.maker: Hot Wheels, Matchbox…); `marca`, la del coche real (cars.brand).
export type Browse = { q?: string; tier?: string; fab?: string; marca?: string; pack?: string; estado?: string; max?: number };
export type Facet = 'tier' | 'fab' | 'marca' | 'pack' | 'estado';
const FACET: Record<Facet, string> = { tier: 'c.tier', fab: 'c.maker', marca: 'c.brand', pack: 'l.packaging', estado: 'l.condition' };
const ORDER = { nuevo: 'latest DESC', barato: 'low ASC, latest DESC', caro: 'low DESC, latest DESC' };

function cond(f: Browse, skip?: Facet | 'max') {
  const where = [`l.status = 'active'`];
  const params: (string | number)[] = [];
  if (f.q) { where.push('(c.name LIKE ? OR c.series LIKE ? OR c.color LIKE ?)'); params.push(...Array(3).fill(`%${f.q}%`)); }
  for (const k of Object.keys(FACET) as Facet[]) if (f[k] && k !== skip) { where.push(`${FACET[k]} = ?`); params.push(f[k]!); }
  if (f.max && skip !== 'max') { where.push('l.price <= ?'); params.push(f.max); }
  return { sql: `FROM listings l JOIN cars c ON c.id = l.car_id WHERE ${where.join(' AND ')}`, params };
}

/** Un coche por fila, con el anuncio más barato de los que cumplen los filtros. */
export function browse(f: Browse, order: keyof typeof ORDER, page: number, size: number) {
  const c = cond(f);
  const { cars, ads } = all<{ cars: number; ads: number }>(`SELECT COUNT(DISTINCT l.car_id) cars, COUNT(*) ads ${c.sql}`, ...c.params)[0];
  const pages = Math.max(1, Math.ceil(cars / size));
  const at = Math.min(Math.max(1, page), pages);
  const items = all<Shop>(
    `SELECT c.*, MIN(l.price) low, COUNT(*) sellers, MAX(l.created_at) latest,
       (SELECT s.price FROM listings s WHERE s.car_id = c.id AND s.status = 'sold' ORDER BY s.sold_at DESC LIMIT 1) last
     ${c.sql} GROUP BY c.id ORDER BY ${ORDER[order]}, c.id LIMIT ${Number(size)} OFFSET ${(at - 1) * size}`, ...c.params);
  return { items, cars, ads, page: at, pages };
}

/** Cuántos coches hay en cada opción de un filtro, contando con los demás filtros puestos. */
export function facet(f: Browse, key: Facet) {
  const c = cond(f, key);
  return all<{ v: string; n: number }>(`SELECT ${FACET[key]} v, COUNT(DISTINCT l.car_id) n ${c.sql} AND ${FACET[key]} IS NOT NULL GROUP BY 1 ORDER BY n DESC, v`, ...c.params);
}
export function upTo(f: Browse, limits: number[]) {
  const c = cond(f, 'max');
  return limits.map((v) => ({ v, n: all<{ n: number }>(`SELECT COUNT(DISTINCT l.car_id) n ${c.sql} AND l.price <= ?`, ...c.params, v)[0].n }));
}
