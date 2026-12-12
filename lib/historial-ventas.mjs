// Historial de ventas de un modelo (/coche/[id]/historial): solo ventas cerradas dentro de la web, las mismas filas de
// las que sale la cinta «Últimas ventas» (lib/market.ts › sales): listings con status 'sold' y sold_at. Sin eBay
// (son precios pedidos, no ventas), sin estimaciones y sin rellenar huecos: un periodo sin ventas no tiene vela.
import { USUARIOS_DE_EJEMPLO } from './precios-core.mjs';

/** @typedef {{ id: number, price: number, sold_at: string, condition: string | null, packaging: string | null, ejemplo: boolean }} Venta */
/** @typedef {'dia' | 'semana' | 'mes'} Periodo */
/** @typedef {'30d' | '90d' | '1a' | 'todo'} Rango */
/** @typedef {{ t: number, fecha: string, precio: number, id: number }} Punto */
/** @typedef {{ t: number, fin: number, clave: string, o: number, h: number, l: number, c: number, n: number }} Vela */

/** Rangos del selector: días hacia atrás (null = todo) y cómo se agrupan las velas. */
export const RANGOS = /** @type {const} */ ({
  '30d': { dias: 30, periodo: 'dia' },
  '90d': { dias: 90, periodo: 'semana' },
  '1a': { dias: 365, periodo: 'mes' },
  todo: { dias: null, periodo: 'mes' },
});
export const RANGO_DEFECTO = 'todo';
/** @param {unknown} v @returns {Rango} */
export const rangoDe = (v) => (typeof v === 'string' && Object.hasOwn(RANGOS, v) ? /** @type {Rango} */ (v) : RANGO_DEFECTO);
/** @param {unknown} v @returns {'linea' | 'velas'} */
export const vistaDe = (v) => (v === 'velas' ? 'velas' : 'linea');

const DIA = 86_400_000;
/** sold_at de SQLite ('AAAA-MM-DD HH:MM:SS', UTC) a milisegundos. */
export const ms = (s) => Date.parse(`${String(s).replace(' ', 'T').slice(0, 19)}Z`);

/**
 * Ventas cerradas de un modelo, de la más antigua a la más reciente. Marca de ejemplo si vendedor o comprador es un
 * usuario de la semilla (scripts/seed-demo.mjs), con el mismo criterio que los precios propios.
 * @param {import('node:sqlite').DatabaseSync} db @param {string} carId @returns {Venta[]}
 */
export function ventasDeModelo(db, carId) {
  const filas = /** @type {any[]} */ (db.prepare(
    `SELECT l.id, l.price, l.sold_at, l.condition, l.packaging, s.username su, b.username bu
     FROM listings l LEFT JOIN users s ON s.id = l.seller_id LEFT JOIN users b ON b.id = l.buyer_id
     WHERE l.car_id = ? AND l.status = 'sold' AND l.sold_at IS NOT NULL ORDER BY l.sold_at, l.id`,
  ).all(carId));
  return filas.map((f) => ({
    id: Number(f.id), price: Number(f.price), sold_at: String(f.sold_at), condition: f.condition ?? null, packaging: f.packaging ?? null,
    ejemplo: USUARIOS_DE_EJEMPLO.includes(f.su) || USUARIOS_DE_EJEMPLO.includes(f.bu),
  }));
}

/** Ventas dentro del rango, contando hacia atrás desde `ahora`. @param {Venta[]} ventas @param {Rango} rango */
export function enRango(ventas, rango, ahora = new Date()) {
  const { dias } = RANGOS[rango];
  if (dias == null) return ventas;
  const desde = ahora.getTime() - dias * DIA;
  return ventas.filter((v) => ms(v.sold_at) >= desde);
}

/** Línea: un punto por venta, en orden de fecha. @param {Venta[]} ventas @returns {Punto[]} */
export function puntosLinea(ventas) {
  return [...ventas].sort((a, b) => ms(a.sold_at) - ms(b.sold_at) || a.id - b.id)
    .map((v) => ({ t: ms(v.sold_at), fecha: v.sold_at, precio: v.price, id: v.id }));
}

/** Comienzo (UTC) del periodo que contiene `t`: el día, el lunes de la semana o el día 1 del mes. @param {number} t @param {Periodo} p */
export function inicioPeriodo(t, p) {
  const d = new Date(t);
  const dia = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  if (p === 'dia') return dia;
  if (p === 'semana') return dia - ((d.getUTCDay() + 6) % 7) * DIA;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
}
/** Final (exclusivo) del periodo que empieza en `t`. @param {number} t @param {Periodo} p */
export function finPeriodo(t, p) {
  if (p === 'dia') return t + DIA;
  if (p === 'semana') return t + 7 * DIA;
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
}

/**
 * Velas: apertura (primera venta del periodo), máximo, mínimo y cierre (última), y cuántas ventas. Solo periodos con
 * ventas; con una sola venta, o=h=l=c (la vela es una raya).
 * @param {Venta[]} ventas @param {Periodo} periodo @returns {Vela[]}
 */
export function velas(ventas, periodo) {
  /** @type {Map<number, Vela>} */
  const grupos = new Map();
  for (const p of puntosLinea(ventas)) {
    const t = inicioPeriodo(p.t, periodo);
    const g = grupos.get(t);
    if (!g) grupos.set(t, { t, fin: finPeriodo(t, periodo), clave: new Date(t).toISOString().slice(0, 10), o: p.precio, h: p.precio, l: p.precio, c: p.precio, n: 1 });
    else { g.h = Math.max(g.h, p.precio); g.l = Math.min(g.l, p.precio); g.c = p.precio; g.n++; }
  }
  return [...grupos.values()].sort((a, b) => a.t - b.t);
}

/** Resumen: número de ventas, último precio (la más reciente), mínimo, máximo y mediana. @param {Venta[]} ventas */
export function resumenVentas(ventas) {
  if (!ventas.length) return { n: 0, ultimo: null, min: null, max: null, mediana: null };
  const ps = ventas.map((v) => v.price).sort((a, b) => a - b);
  const m = ps.length >> 1;
  const mediana = ps.length % 2 ? ps[m] : (ps[m - 1] + ps[m]) / 2;
  const ultimo = puntosLinea(ventas).at(-1)?.precio ?? null;
  return { n: ps.length, ultimo, min: ps[0], max: ps.at(-1) ?? null, mediana };
}

/**
 * Marcas del eje de precios: de 3 a 5 valores «redondos» (1, 2 o 5 × 10^k) que cubren [min, max].
 * @param {number} min @param {number} max @returns {{ lo: number, hi: number, ticks: number[] }}
 */
export function escalaPrecios(min, max) {
  if (!(max > min)) { const pad = Math.max(1, Math.abs(min) * 0.1); min -= pad; max += pad; }
  const bruto = (max - min) / 4;
  const pot = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 2.5, 5, 10].map((k) => k * pot).find((s) => s >= bruto) ?? 10 * pot;
  const lo = Math.max(0, Math.floor(min / paso) * paso);
  const hi = Math.ceil(max / paso) * paso;
  const ticks = [];
  for (let v = lo; v <= hi + paso / 2; v += paso) ticks.push(Math.round(v * 100) / 100);
  return { lo, hi, ticks };
}
