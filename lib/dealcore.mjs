// Cierre de tratos y plazos automáticos. Sin dependencias de Next: lo usan las acciones, el repaso periódico
// del servidor (instrumentation.ts) y las pruebas.
//
// Ningún trato se queda atascado si una parte deja de responder. El plazo cuenta desde el último PASO
// (step_at), no desde el último mensaje: escribir no lo alarga. Una denuncia abierta sobre el trato lo pausa.

/** Días desde el último paso hasta que el trato se resuelve solo. */
export const DEADLINE_DAYS = { open: 14, accepted: 7, paid: 30, shipped: 45 };
/** Con el pago ya indicado, días que espera el comprador antes de poder cerrar el trato porque no se envía. */
export const NOSHIP_DAYS = 10;
/** Días para valorar después de recibir el coche. */
export const RATE_DAYS = 60;

/** @typedef {import('node:sqlite').DatabaseSync} Db */
/** @typedef {{ id: number, listing_id: number, car_id: string, seller_id: number, buyer_id: number, price: number, status: string }} DealRow */

/** Aviso del sistema en la conversación. @param {Db} db @param {number} dealId @param {string} code @param {string} [who] */
const say = (db, dealId, code, who = '') => db.prepare('INSERT INTO messages (deal_id, sender_id, body) VALUES (?, NULL, ?)').run(dealId, `#${code}|${who}`);

/** Cambia el paso de un trato y reinicia su plazo. @param {Db} db @param {number} id @param {string} status */
export const setStatus = (db, id, status) => db.prepare(`UPDATE deals SET status = ?, updated_at = datetime('now'), step_at = datetime('now'), paid_at = CASE WHEN ? = 'paid' THEN datetime('now') ELSE paid_at END WHERE id = ?`).run(status, status, id);

/**
 * Trato recibido: la venta queda registrada con su precio, el coche pasa al garaje del comprador y se rechazan
 * los demás interesados. Devuelve el número de la fila del garaje del vendedor que se ha borrado (para quitar su foto).
 * Hay que llamarla dentro de una transacción.
 * @param {Db} db @param {DealRow} d @param {string} code @param {string} [who] @returns {number | null}
 */
export function completeDeal(db, d, code, who = '') {
  setStatus(db, d.id, 'received');
  say(db, d.id, code, who);
  const l = /** @type {{ garage_id: number | null, condition: string, packaging: string } | undefined} */ (
    db.prepare('SELECT garage_id, condition, packaging FROM listings WHERE id = ?').get(d.listing_id));
  // Un anuncio retirado por moderación no pasa a vendido ni entra en el historial de precios.
  db.prepare(`UPDATE listings SET status = 'sold', buyer_id = ?, sold_at = datetime('now') WHERE id = ? AND status IN ('reserved','active')`).run(d.buyer_id, d.listing_id);
  db.prepare('UPDATE listings SET garage_id = NULL WHERE id = ?').run(d.listing_id);
  let freed = null;
  if (l?.garage_id) {
    const g = /** @type {{ qty: number } | undefined} */ (db.prepare('SELECT qty FROM garage WHERE id = ? AND user_id = ?').get(l.garage_id, d.seller_id));
    if (g && g.qty > 1) db.prepare('UPDATE garage SET qty = qty - 1 WHERE id = ?').run(l.garage_id);
    else if (g) { db.prepare('DELETE FROM garage WHERE id = ?').run(l.garage_id); freed = l.garage_id; }
  }
  db.prepare('INSERT INTO garage (user_id, car_id, condition, packaging, qty, paid, note) VALUES (?,?,?,?,1,?,?)')
    .run(d.buyer_id, d.car_id, l?.condition ?? 'Como nuevo', l?.packaging ?? 'Suelto', d.price, 'Comprado en el mercado');
  db.prepare('DELETE FROM wishlist WHERE user_id = ? AND car_id = ?').run(d.buyer_id, d.car_id);
  declineOpen(db, d.listing_id, 'soldelsewhere');
  return freed;
}

/** Rechaza los tratos que seguían solo «interesados» en un anuncio que deja de estar disponible. @param {Db} db @param {number} listingId @param {string} code */
export function declineOpen(db, listingId, code) {
  for (const o of /** @type {{ id: number }[]} */ (db.prepare(`SELECT id FROM deals WHERE listing_id = ? AND status = 'open'`).all(listingId))) {
    setStatus(db, o.id, 'declined');
    say(db, o.id, code);
  }
}

/**
 * Pagado pero sin terminar (no se envía, o el vendedor cancela): se cierra el trato, el anuncio se retira (no se
 * vuelve a ofrecer solo) y queda una denuncia para que la mire un moderador. Dentro de una transacción.
 * @param {Db} db @param {DealRow} d @param {'noship' | 'autonoship' | 'cancelpaid'} code @param {string} [who]
 */
export function closePaid(db, d, code, who = '') {
  setStatus(db, d.id, 'cancelled');
  say(db, d.id, code, who);
  db.prepare(`UPDATE listings SET status = 'cancelled' WHERE id = ? AND status = 'reserved'`).run(d.listing_id);
  declineOpen(db, d.listing_id, 'withdrawn');
  db.prepare('INSERT INTO reports (kind, target_id, reporter_id, about_user_id, listing_id, reason, details) VALUES (?,?,?,?,?,?,?)').run(
    'deal', d.id, code === 'noship' ? d.buyer_id : null, d.seller_id, d.listing_id, code === 'cancelpaid' ? 'Otro motivo' : 'Fraude o intento de estafa',
    code === 'cancelpaid' ? 'Aviso automático: el vendedor canceló con el pago ya indicado. Comprobar que devolvió el dinero.'
      : 'Aviso automático: el comprador indicó que había pagado y el vendedor no marcó el envío dentro del plazo.');
}

/**
 * Repasa los tratos sin terminar y resuelve los que han pasado su plazo.
 * @param {Db} db @returns {{ id: number, freed: number | null }[]} los tratos que han cambiado
 */
export function sweepDeals(db) {
  const changed = [];
  for (const [status, days] of Object.entries(DEADLINE_DAYS)) {
    const due = /** @type {DealRow[]} */ (db.prepare(
      `SELECT * FROM deals d WHERE status = ? AND COALESCE(step_at, updated_at) < datetime('now', ?)
       AND NOT EXISTS (SELECT 1 FROM payment_orders p WHERE p.id=d.order_id AND (p.state='pending' OR p.dispute IS NOT NULL))
       AND NOT EXISTS (SELECT 1 FROM deals line JOIN reports r ON r.kind='deal' AND r.target_id=line.id AND r.status='open' WHERE line.order_id=d.order_id)
       AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.kind = 'deal' AND r.target_id = d.id AND r.status = 'open')`).all(status, `-${days} days`));
    for (const d of due) {
      db.exec('BEGIN IMMEDIATE');
      try {
        // Pudo cerrarse en esta misma pasada (otro trato del mismo anuncio): se vuelve a mirar.
        const now = /** @type {{ status: string }} */ (db.prepare('SELECT status FROM deals WHERE id = ?').get(d.id)).status;
        let freed = null;
        if (now === status) {
          if (status === 'shipped') freed = completeDeal(db, d, 'autoreceived');
          else if (status === 'paid') closePaid(db, d, 'autonoship');
          else {
            setStatus(db, d.id, 'cancelled');
            say(db, d.id, status === 'open' ? 'expired' : 'expiredback');
            if (status === 'accepted') db.prepare(`UPDATE listings SET status = 'active' WHERE id = ? AND status = 'reserved'`).run(d.listing_id);
          }
          changed.push({ id: d.id, freed });
        }
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
    }
  }
  return changed;
}
