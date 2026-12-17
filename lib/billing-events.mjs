import { paidOrder } from './orders.mjs';
import { PLANS } from './fees.mjs';
import { setStatus, declineOpen } from './dealcore.mjs';

/** @typedef {import('node:sqlite').DatabaseSync} Db */
/** @param {string|{id:string}|null|undefined} obj */
export const ref = obj => typeof obj === 'string' ? obj : obj?.id;

/** @param {Db} db @param {import('stripe').Stripe.Account} account @param {number} [created] @param {string} [mode] */
export function updateAccount(db,account,created=Math.floor(Date.now()/1000),mode) {
  const valid=account.type==='standard' && account.charges_enabled===true &&
    account.payouts_enabled===true && account.details_submitted===true && !!account.country;
  db.prepare(`UPDATE merchants SET enabled=CASE WHEN country IS NULL OR country=? THEN ? ELSE 0 END,
      account_sync=? WHERE account=? AND account_sync<=? AND (? IS NULL OR account_mode=?)`).run(
    account.country??null,Number(valid),created,account.id,created,mode??null,mode??null);
}

/** @param {Db} db @param {import('stripe').Stripe.Checkout.Session} s @param {string} account @param {boolean} expired @param {string} [charge] */
export function checkoutEvent(db,s,account,expired,charge) {
  if (!s.metadata?.mcc_order) return;
  const order=db.prepare('SELECT * FROM payment_orders WHERE id=? AND account=?').get(Number(s.metadata.mcc_order),account);
  if (!order || order.state!=='pending' || String(order.attempt)!==s.metadata.attempt) return;
  if (!order.session_id) throw new Error('Sesión de pedido aún no registrada');
  if (order.session_id!==s.id) return;
  if (s.livemode!==(order.mode==='live')) throw new Error('El pago no coincide con la reserva');
  if (expired) {
    db.prepare("UPDATE payment_orders SET state='ready',session_id=NULL,checkout_url=NULL WHERE id=?").run(order.id);
    return;
  }
  const intent=ref(s.payment_intent);
  if (s.mode!=='payment' || s.payment_status!=='paid' || s.amount_total!==Number(order.subtotal)+Number(order.shipping)
    || s.currency!=='eur' || !intent || s.client_reference_id!==String(order.id) || s.livemode!==(order.mode==='live')) {
    throw new Error('El pago no coincide con la reserva');
  }
  if (!charge) throw new Error('Falta el cargo verificado');
  db.prepare('UPDATE payment_orders SET charge=? WHERE id=?').run(charge,order.id);
  if (!paidOrder(db,Number(order.id),intent)) throw new Error('Transición de cobro no válida');
}

/** El reembolso se inicia en Stripe por el vendedor. Registrar el resultado no dispara otro cargo.
 * @param {Db} db @param {import('stripe').Stripe.Charge} charge @param {string} account */
function refund(db,charge,account) {
  const intent=ref(charge.payment_intent);
  if (!intent) return;
  const order=db.prepare('SELECT * FROM payment_orders WHERE intent=? AND account=?').get(intent,account);
  if (!order) {
    if (charge.metadata?.mcc_order) throw new Error('Pendiente de confirmación de pago');
    return;
  }
  if ((order.charge && charge.id!==order.charge) || charge.currency!=='eur' ||
      charge.livemode!==(order.mode==='live') || !Number.isSafeInteger(charge.amount_refunded) ||
      charge.amount_refunded<0 || charge.amount_refunded>Number(order.subtotal)+Number(order.shipping))
    throw new Error('El reembolso no coincide con el cargo.');
  if (charge.amount_refunded<=Number(order.refunded)) return;
  const full=charge.amount_refunded===Number(order.subtotal)+Number(order.shipping);
  db.prepare("UPDATE payment_orders SET refunded=?,state=CASE WHEN ? THEN 'refunded' ELSE state END WHERE id=?")
    .run(charge.amount_refunded,Number(full),order.id);
  for (const d of db.prepare('SELECT id,listing_id,status FROM deals WHERE order_id=?').all(order.id)) {
    if (full) {
      // Un reembolso no prueba que la pieza haya vuelto al vendedor. Nunca reactivar automáticamente la oferta.
      if (d.status!=='cancelled') setStatus(db,Number(d.id),'cancelled');
      db.prepare("UPDATE listings SET status='cancelled' WHERE id=? AND status IN ('sold','reserved')").run(d.listing_id);
      declineOpen(db,Number(d.listing_id),'withdrawn');
      db.prepare('DELETE FROM ratings WHERE deal_id=?').run(d.id);
    }
    db.prepare('UPDATE deals SET updated_at=CURRENT_TIMESTAMP WHERE id=?').run(d.id);
    db.prepare('INSERT INTO messages(deal_id,sender_id,body) VALUES(?,NULL,?)').run(d.id,full?'#refunded|':'#partial|');
  }
}

/** @param {Db} db @param {import('stripe').Stripe.Subscription} s @param {number} created */
export function subscriptionEvent(db,s,created) {
  const customer=ref(s.customer);
  if (!customer) return;
  const user=db.prepare('SELECT user_id,subscription,last_sync,billing_mode FROM merchants WHERE customer=?').get(customer);
  if (!user || user.billing_mode!==(s.livemode?'live':'test') || Number(user.last_sync)>created || (user.subscription && user.subscription!==s.id)) return;
  const plan=s.metadata.plan;
  const item=s.items.data[0];
  if ((plan!=='premium' && plan!=='shop') || s.metadata.member!==String(user.user_id) || !item || s.items.data.length!==1 || s.items.has_more
    || item.price.unit_amount!==PLANS[plan].monthly || item.price.currency!=='eur'
    || item.price.recurring?.interval!=='month' || item.price.recurring.interval_count!==1 || item.quantity!==1) return;
  const ended=['canceled','incomplete_expired'].includes(s.status);
  const active=s.status==='active';
  db.prepare(`UPDATE merchants SET subscription=?,plan=?,plan_until=?,billing_status=?,last_sync=?,
    signup_url=NULL,signup_plan=NULL,signup_id=NULL,signup_at=NULL,signup_token=NULL WHERE user_id=?`).run(
    ended?null:s.id,active?plan:'free',active?item.current_period_end:null,s.status,created,user.user_id);
}

/** @param {Db} db @param {import('stripe').Stripe.Dispute} d @param {string} account @param {number} created @param {boolean} closed */
function disputeEvent(db,d,account,created,closed) {
  const intent=ref(d.payment_intent);
  if (!intent) return;
  const order=db.prepare('SELECT id,charge,subtotal,shipping,mode FROM payment_orders WHERE account=? AND intent=?').get(account,intent);
  if (!order) {
    if (db.prepare("SELECT 1 FROM payment_orders WHERE account=? AND state='pending'").get(account))
      throw new Error('Falta conciliar el cargo antes de tratar la disputa.');
    return;
  }
  if (ref(d.charge)!==order.charge || !d.id || d.currency!=='eur' || d.livemode!==(order.mode==='live')
    || !Number.isSafeInteger(d.amount) || d.amount<1 || d.amount>Number(order.subtotal)+Number(order.shipping))
    throw new Error('La disputa no corresponde al pedido.');
  db.prepare(`INSERT INTO payment_disputes(id,order_id,amount,state,event_at,closed)
    VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET state=excluded.state, amount=excluded.amount,
    event_at=excluded.event_at,closed=excluded.closed
    WHERE payment_disputes.order_id=excluded.order_id AND payment_disputes.closed=0 AND payment_disputes.event_at<=excluded.event_at`)
    .run(d.id,order.id,d.amount,d.status,created,Number(closed));
  const pending=db.prepare(`SELECT state FROM payment_disputes WHERE order_id=? AND (closed=0 OR state='lost')
    ORDER BY closed,event_at DESC LIMIT 1`).get(order.id);
  db.prepare('UPDATE payment_orders SET dispute=? WHERE id=?').run(pending?.state??null,order.id);
}

/** Solo se invoca tras la comprobación de firma, cuenta y modo en billing.ts.
 * @param {Db} db @param {import('stripe').Stripe.Event} e @param {import('stripe').Stripe.Subscription} [latest] @param {string} [charge] */
export function applyEvent(db,e,latest,charge) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const fresh=db.prepare('INSERT OR IGNORE INTO payment_events(id,kind) VALUES(?,?)').run(e.id,e.type).changes;
    if (fresh && e.account) {
      switch (e.type) {
        case 'account.updated':
          if (e.data.object.id===e.account) updateAccount(db,e.data.object,e.created,e.livemode?'live':'test');
          break;
        case 'account.application.deauthorized':
          db.prepare('UPDATE merchants SET enabled=0,account=NULL,account_mode=NULL,account_sync=? WHERE account=? AND account_mode=? AND account_sync<=?')
            .run(e.created,e.account,e.livemode?'live':'test',e.created);
          break;
        case 'checkout.session.completed':
        case 'checkout.session.expired':
          checkoutEvent(db,e.data.object,e.account,e.type==='checkout.session.expired',charge);
          break;
        case 'charge.refunded':
          refund(db,e.data.object,e.account);
          break;
        case 'charge.dispute.created':
        case 'charge.dispute.updated':
        case 'charge.dispute.closed':
          disputeEvent(db,e.data.object,e.account,e.created,e.type==='charge.dispute.closed');
          break;
      }
    } else if (fresh && e.type==='application_fee.refunded') {
      const fee=e.data.object;
      const account=ref(fee.account);
      const original=ref(fee.charge);
      if (account && original && fee.currency==='eur' && fee.amount_refunded<=fee.amount) {
        const result=db.prepare(`UPDATE payment_orders SET fee_refunded=MAX(fee_refunded,?)
          WHERE account=? AND charge=? AND buyer_fee+seller_fee=? AND mode=?`)
          .run(fee.amount_refunded,account,original,fee.amount,e.livemode?'live':'test');
        if (!result.changes && db.prepare("SELECT 1 FROM payment_orders WHERE state='pending' AND account=?").get(account))
          throw new Error('Falta conciliar el cargo antes de devolver la comisión');
      }
    } else if (fresh && latest) subscriptionEvent(db,latest,e.created);
    else if (fresh && e.type==='checkout.session.expired' && e.data.object.mode==='subscription') {
      db.prepare('UPDATE merchants SET signup_id=NULL,signup_url=NULL,signup_at=NULL,signup_plan=NULL,signup_token=NULL WHERE signup_id=?').run(e.data.object.id);
    }
    db.exec('COMMIT');
    return !!fresh;
  } catch(e) { db.exec('ROLLBACK'); throw e; }
}
