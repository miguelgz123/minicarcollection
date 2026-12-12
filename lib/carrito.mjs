// Carrito y caja del mercado. Sin dependencias de Next: lo usan las acciones (app/carrito-actions.ts), las páginas
// /carrito y /carrito/caja y las pruebas (pruebas/auto/carrito.test.mjs).
//
// Cada anuncio es una pieza única: en el carrito va una vez y sin cantidades. El carrito no reserva nada; la caja sí.
// La caja usa el mismo trato guiado que ya existía (lib/dealcore.mjs): por cada anuncio crea un trato que nace
// «reservado» (accepted), el anuncio pasa a reservado y el vendedor recibe el aviso de siempre. El dinero no pasa por
// la web: igual que en el trato normal, comprador y vendedor acuerdan en la conversación el pago y el envío.

import { setStatus } from './dealcore.mjs';

/** @typedef {import('node:sqlite').DatabaseSync} Db */

/** Tope de anuncios en un carrito: de sobra para una compra, imposible llenar la base a base de altas. */
export const CART_MAX = 50;

/**
 * Por qué no se puede apartar (o pagar) un anuncio, o null si se puede.
 * 'gone' no existe · 'sold' vendido · 'reserved' reservado · 'off' retirado · 'mine' es tuyo · 'blocked' el vendedor
 * te ha bloqueado · 'tries' ya has tenido dos tratos por él (la misma regla que «Lo quiero») · 'hidden' cuenta suspendida.
 * @param {Db} db @param {number} userId @param {number} listingId @returns {string | null}
 */
export function cartBlock(db, userId, listingId) {
  const l = /** @type {{ seller_id: number, status: string, suspended: number } | undefined} */ (db.prepare(
    'SELECT l.seller_id, l.status, u.suspended FROM listings l JOIN users u ON u.id = l.seller_id WHERE l.id = ?').get(listingId));
  if (!l) return 'gone';
  if (l.seller_id === userId) return 'mine';
  if (l.status !== 'active') return l.status === 'sold' ? 'sold' : l.status === 'reserved' ? 'reserved' : 'off';
  if (l.suspended) return 'hidden';
  if (db.prepare('SELECT 1 FROM blocks WHERE user_id = ? AND blocked_id = ?').get(l.seller_id, userId)) return 'blocked';
  const open = db.prepare(`SELECT 1 FROM deals WHERE listing_id = ? AND buyer_id = ? AND status = 'open'`).get(listingId, userId);
  const tries = /** @type {{ n: number }} */ (db.prepare('SELECT COUNT(*) n FROM deals WHERE listing_id = ? AND buyer_id = ?').get(listingId, userId)).n;
  if (!open && tries >= 2) return 'tries';
  return null;
}

/**
 * Aparta un anuncio en el carrito. Devuelve null si ha ido bien (o ya estaba) o el motivo por el que no se puede.
 * @param {Db} db @param {number} userId @param {number} listingId @returns {string | null}
 */
export function cartAdd(db, userId, listingId) {
  const why = cartBlock(db, userId, listingId);
  if (why) return why;
  const n = /** @type {{ n: number }} */ (db.prepare('SELECT COUNT(*) n FROM cart_items WHERE user_id = ?').get(userId)).n;
  if (n >= CART_MAX && !db.prepare('SELECT 1 FROM cart_items WHERE user_id = ? AND listing_id = ?').get(userId, listingId)) return 'full';
  db.prepare('INSERT OR IGNORE INTO cart_items (user_id, listing_id) VALUES (?, ?)').run(userId, listingId);
  return null;
}

/** @param {Db} db @param {number} userId @param {number} listingId */
export const cartRemove = (db, userId, listingId) => db.prepare('DELETE FROM cart_items WHERE user_id = ? AND listing_id = ?').run(userId, listingId).changes > 0;

/** Cuántos anuncios hay en el carrito (para el contador de la barra). @param {Db} db @param {number} userId */
export const cartCount = (db, userId) => /** @type {{ n: number }} */ (db.prepare('SELECT COUNT(*) n FROM cart_items WHERE user_id = ?').get(userId)).n;

/** Los anuncios del carrito, para marcar las tarjetas. @param {Db} db @param {number} userId @returns {Set<number>} */
export const cartIds = (db, userId) => new Set(/** @type {{ listing_id: number }[]} */ (db.prepare('SELECT listing_id FROM cart_items WHERE user_id = ?').all(userId)).map((r) => r.listing_id));

/**
 * @typedef {{ id: number, car_id: string, seller_id: number, seller: string, seller_location: string | null, price: number,
 *   condition: string, packaging: string, status: string, photo: string | null, name: string, year: number | null,
 *   series: string | null, color: string | null, image_url: string | null, tier: string | null, block: string | null }} CartRow
 */
const ROW = `SELECT l.id, l.car_id, l.seller_id, u.username seller, u.location seller_location, l.price, l.condition, l.packaging,
  l.status, l.photo, c.name, c.year, c.series, c.color, c.image_url, c.tier
  FROM listings l JOIN cars c ON c.id = l.car_id JOIN users u ON u.id = l.seller_id`;

/**
 * El carrito con cada anuncio y, en `block`, por qué ya no se puede comprar (null si se puede).
 * @param {Db} db @param {number} userId @returns {CartRow[]}
 */
export function cartRows(db, userId) {
  const rows = /** @type {CartRow[]} */ (db.prepare(`${ROW} JOIN cart_items i ON i.listing_id = l.id AND i.user_id = ? ORDER BY u.username, i.created_at, l.id`).all(userId));
  for (const r of rows) r.block = cartBlock(db, userId, r.id);
  return rows;
}

/** Un anuncio suelto con el mismo formato (para «Comprar» sin pasar por el carrito). @param {Db} db @param {number} userId @param {number} listingId @returns {CartRow | undefined} */
export function oneRow(db, userId, listingId) {
  const r = /** @type {CartRow | undefined} */ (db.prepare(`${ROW} WHERE l.id = ?`).get(listingId));
  if (r) r.block = cartBlock(db, userId, r.id);
  return r;
}

/** Agrupa por vendedor, en el orden en que llegan. @template {{ seller_id: number }} T @param {T[]} rows @returns {T[][]} */
export function bySeller(rows) {
  const m = new Map();
  for (const r of rows) m.set(r.seller_id, [...(m.get(r.seller_id) ?? []), r]);
  return [...m.values()];
}

/** Suma en céntimos para no arrastrar errores de coma flotante. @param {{ price: number }[]} rows */
export const total = (rows) => rows.reduce((s, r) => s + Math.round(r.price * 100), 0) / 100;

/**
 * Caja: reserva de golpe los anuncios elegidos y abre un trato «reservado» por cada uno.
 * Todo o nada, dentro de una transacción de escritura (BEGIN IMMEDIATE): si dos compradores pasan por caja a la vez
 * con el mismo anuncio, SQLite los pone en fila y el segundo ya lo encuentra reservado, así que solo gana uno.
 * Si algún anuncio ya no se puede comprar o el total no coincide con el que vio el comprador, no se hace nada.
 * @param {Db} db @param {{ id: number, username: string }} buyer @param {number[]} ids @param {number} expected total que se le enseñó
 * @returns {{ ok: true, deals: number[] } | { ok: false, lost: { id: number, why: string }[], changed: boolean }}
 */
export function checkout(db, buyer, ids, expected) {
  const list = [...new Set(ids.filter((n) => Number.isInteger(n) && n > 0))].slice(0, CART_MAX);
  if (!list.length) return { ok: false, lost: [], changed: false };
  db.exec('BEGIN IMMEDIATE');
  try {
    const lost = [];
    const rows = [];
    for (const id of list) {
      const why = cartBlock(db, buyer.id, id);
      if (why) lost.push({ id, why });
      else rows.push(/** @type {{ id: number, car_id: string, seller_id: number, price: number }} */ (db.prepare('SELECT id, car_id, seller_id, price FROM listings WHERE id = ?').get(id)));
    }
    const changed = Math.round(total(rows) * 100) !== Math.round(expected * 100);
    if (lost.length || changed) {
      db.exec('ROLLBACK');
      return { ok: false, lost, changed: !lost.length && changed };
    }
    const deals = [];
    for (const l of rows) {
      // La condición `status = 'active'` es la que decide la carrera: solo una escritura puede cambiarlo.
      if (db.prepare(`UPDATE listings SET status = 'reserved' WHERE id = ? AND status = 'active'`).run(l.id).changes !== 1) {
        db.exec('ROLLBACK');
        return { ok: false, lost: [{ id: l.id, why: 'reserved' }], changed: false };
      }
      // Si ya había preguntado por él («Lo quiero»), su trato pasa a reservado en vez de abrir otro.
      const open = /** @type {{ id: number } | undefined} */ (db.prepare(`SELECT id FROM deals WHERE listing_id = ? AND buyer_id = ? AND status = 'open'`).get(l.id, buyer.id));
      let dealId;
      if (open) {
        dealId = open.id;
        db.prepare('UPDATE deals SET price = ? WHERE id = ?').run(l.price, dealId);
        setStatus(db, dealId, 'accepted');
      } else {
        dealId = Number(db.prepare(`INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price, status, step_at) VALUES (?,?,?,?,?, 'accepted', datetime('now'))`)
          .run(l.id, l.car_id, l.seller_id, buyer.id, l.price).lastInsertRowid);
      }
      db.prepare('INSERT INTO messages (deal_id, sender_id, body) VALUES (?, NULL, ?)').run(dealId, `#buynow|${buyer.username}`);
      db.prepare(`UPDATE deals SET updated_at = datetime('now'), buyer_seen = datetime('now', '+1 second') WHERE id = ?`).run(dealId);
      db.prepare('DELETE FROM cart_items WHERE user_id = ? AND listing_id = ?').run(buyer.id, l.id);
      deals.push(dealId);
    }
    db.exec('COMMIT');
    return { ok: true, deals };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
