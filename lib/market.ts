import { availableListing } from './orders.mjs';
import { all } from './db';
import { memo } from './memo';
import { region } from './countries';
import { CARD_GRADES } from './fees.mjs';
import { CONDITIONS } from './format';
import type { Car } from './queries';

// Datos de mercado de la portada. Todo sale de anuncios y ventas reales de la web; si no hay, el bloque no se enseña.

/** Un coche en venta: precio más bajo, cuántos lo venden y su última venta. `lots` y `shops`: de esos anuncios, cuántos
 *  son lotes y cuántos de tiendas (la tarjeta lleva el distintivo solo si lo son todos, para que el precio le corresponda). */
export type Shop = Car & { low: number | null; sellers: number; last: number | null; lots?: number; shops?: number };

/** Tipo de anuncio (pieza suelta o lote de varios coches) y de vendedor (tienda = vendedor profesional, o particular). */
export const TIPOS = ['lote', 'suelto'] as const;
export const VENDEDORES = ['tienda', 'particular'] as const;
const LOTS = `SUM(l.is_lot) lots, SUM(u.seller_type = 'tienda') shops`;
const FROM = 'FROM listings l JOIN cars c ON c.id = l.car_id JOIN users u ON u.id = l.seller_id';

const RAILS = {
  /** Lo último que se ha puesto a la venta. */
  nuevo: { where: '1 = 1', order: 'latest DESC' },
  /** Piezas codiciadas, de más a menos precio. */
  raro: { where: `c.tier IN ('sth','rlc','redline','convention')`, order: 'low DESC' },
  /** Para empezar o completar sin gastar mucho. */
  barato: { where: 'l.price <= 5', order: 'low ASC, latest DESC' },
  /** Lotes de varios coches. */
  lote: { where: 'l.is_lot = 1', order: 'latest DESC' },
  /** Lo que venden las tiendas (vendedores profesionales) y lo que venden los particulares. */
  tienda: { where: `u.seller_type = 'tienda'`, order: 'latest DESC' },
  particular: { where: `u.seller_type = 'particular'`, order: 'latest DESC' },
} as const;
export type Rail = keyof typeof RAILS;

export const shop = memo(function (rail: Rail, limit: number) {
  const r = RAILS[rail];
  return all<Shop>(
    `SELECT c.*, MIN(l.price) low, COUNT(*) sellers, MAX(l.created_at) latest, ${LOTS},
       (SELECT s.price FROM listings s WHERE s.car_id = c.id AND s.status = 'sold' ORDER BY s.sold_at DESC LIMIT 1) last
     ${FROM} WHERE ${availableListing()} AND ${r.where}
     GROUP BY c.id ORDER BY ${r.order} LIMIT ${Number(limit)}`,
  );
}, 60);

/** Los mismos coches, con su precio y vendedores si alguien los vende. */
export function shopOf(cars: Car[]): Shop[] {
  if (!cars.length) return [];
  const rows = new Map(all<{ car_id: string; low: number | null; sellers: number; last: number | null }>(
    `SELECT car_id, MIN(price) FILTER (WHERE ${availableListing()}) low, COUNT(*) FILTER (WHERE ${availableListing()}) sellers,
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
// `tipo` es lote o pieza suelta (listings.is_lot); `vende`, tienda o particular (users.seller_type).
export type Browse = { q?: string; tier?: string; fab?: string; marca?: string; pack?: string; estado?: string; tipo?: string; vende?: string; max?: number; carton?:string; destino?:string; foto?:'1'; gratis?:'1' };
export type Facet = 'tier' | 'fab' | 'marca' | 'pack' | 'estado' | 'tipo' | 'vende' | 'carton';
const FACET: Record<Facet, string> = {
  tier: 'c.tier', fab: 'c.maker', marca: 'c.brand', pack: 'l.packaging', estado: 'l.condition',
  tipo: `CASE WHEN l.is_lot = 1 THEN 'lote' ELSE 'suelto' END`, vende: 'u.seller_type', carton:'l.card_condition',
};
const ORDER = { nuevo: 'latest DESC', barato: 'low ASC, latest DESC', caro: 'low DESC, latest DESC', entregado: 'delivered ASC, latest DESC' };

export function offerFilters(sp: Record<string,string|undefined>) {
  const max = Number((sp.max ?? '').replace(',', '.'));
  return {
    tipo: TIPOS.find(v=>v===sp.tipo), vende: VENDEDORES.find(v=>v===sp.vende),
    estado: CONDITIONS.find(v=>v===sp.estado), carton: CARD_GRADES.find(v=>v===sp.carton),
    max: max>0 && Number.isFinite(max) ? max : undefined,
    destino: region(sp.destino), foto: sp.foto==='1'?'1':undefined, gratis: sp.gratis==='1'?'1':undefined,
  } satisfies Browse;
}

export function sellerClause(f: Browse, skip?: Facet | 'max') {
  const where = [availableListing()];
  const params: (string | number)[] = [];
  if (f.q) {
    where.push('(c.name LIKE ? OR c.series LIKE ? OR c.color LIKE ? OR c.toy_number LIKE ? OR c.maker_ref LIKE ? OR c.brand LIKE ? OR c.maker LIKE ?)');
    params.push(...Array(7).fill(`%${f.q}%`));
  }
  if(f.destino) {where.push('(l.domestic IS NULL OR l.domestic=?)'); params.push(f.destino);}
  if(f.foto) where.push('l.photo IS NOT NULL');
  if(f.gratis) where.push('l.shipping=0');
  for (const k of Object.keys(FACET) as Facet[]) if (f[k] && k !== skip) { where.push(`${FACET[k]} = ?`); params.push(f[k]!); }
  if (f.max && skip !== 'max') { where.push('l.price <= ?'); params.push(f.max); }
  return { where: where.join(' AND '), params };
}
function cond(f:Browse,skip?:Facet|'max') {
  const {where,params}=sellerClause(f,skip);
  return {sql:`${FROM} WHERE ${where}`,params};
}

/** Un coche por fila, con el anuncio más barato de los que cumplen los filtros.
 *  `pick` es ese anuncio (el más barato que no sea de `me`), para comprarlo o apartarlo desde la tarjeta. */
export function browse(f: Browse, order: keyof typeof ORDER, page: number, size: number, me?: number) {
  const c = cond(f);
  const { cars, ads } = all<{ cars: number; ads: number }>(`SELECT COUNT(DISTINCT l.car_id) cars, COUNT(*) ads ${c.sql}`, ...c.params)[0];
  const pages = Math.max(1, Math.ceil(cars / size));
  const at = Math.min(Math.max(1, page), pages);
  // Solo si no hay otra oferta se enseña la propia. El precio y la foto deben pertenecer
  // al mismo anuncio que abre el botón de compra, también al ordenar por total con envío.
  const items = all<Shop>(
    `SELECT c.*, COALESCE(MIN(l.price) FILTER (WHERE l.seller_id<>?),MIN(l.price)) low,
       COALESCE(MIN(ROUND(l.price*100)+l.shipping) FILTER (WHERE l.seller_id<>?),MIN(ROUND(l.price*100)+l.shipping)) delivered,
       COUNT(*) sellers, MAX(l.created_at) latest, ${LOTS},
       (SELECT s.price FROM listings s WHERE s.car_id = c.id AND s.status = 'sold' ORDER BY s.sold_at DESC LIMIT 1) last
     ${c.sql} GROUP BY c.id ORDER BY ${ORDER[order]}, c.id LIMIT ? OFFSET ?`, me??0,me??0,...c.params,size,(at-1)*size);
  type Picked = {id:number; seller_id:number; car_id:string; price:number; shipping:number; photo:string|null; packaging:string};
  const picks = new Map<string, Picked>();
  if (items.length) {
    const ids = items.map((i) => i.id);
    const sort = order==='entregado' ? 'ROUND(l.price*100)+l.shipping, l.price' : 'l.price, l.shipping';
    for (const r of all<Picked>(
      `SELECT l.id,l.car_id,l.price,l.seller_id,l.shipping,l.photo,l.packaging ${c.sql}
       AND l.car_id IN (${ids.map(() => '?').join(',')})
       ORDER BY l.seller_id = ?, ${sort}, l.id`,
      ...c.params, ...ids, me ?? 0)) if (!picks.has(r.car_id)) picks.set(r.car_id, r);
  }
  return { items: items.map(i => {
    const offer=picks.get(i.id)!;
    return { ...i, offer, low:offer.price, pick:offer.seller_id===me ? null : offer.id };
  }), cars, ads, page: at, pages };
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
