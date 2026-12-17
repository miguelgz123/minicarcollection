import { activePlan, splitGross } from './fees.mjs';
import { setStatus } from './dealcore.mjs';

/** @typedef {import('node:sqlite').DatabaseSync} Db */
/** @param {NodeJS.ProcessEnv} [env] @returns {'sandbox'|'test'|'live'|'disabled'} */
export function paymentMode(env=process.env) {
  const local=env.NODE_ENV!=='production' || env.PRUEBA_LOCAL==='1';
  const configured=env.STRIPE_WEBHOOK_SECRET && env.STRIPE_CONNECT_WEBHOOK_SECRET && env.SITE_URL;
  if (local && configured && env.STRIPE_SECRET_KEY?.startsWith('sk_test_')) return 'test';
  if (!local && configured && env.STRIPE_LIVE==='1' && env.STRIPE_SECRET_KEY?.startsWith('sk_live_') && /^https:\/\/[^/\s]+\/?$/.test(env.SITE_URL??'')) return 'live';
  return local?'sandbox':'disabled';
}

/** Condición SQL común para los precios publicados, los filtros, el carrito y las tiendas.
 * La consulta exterior da el alias l a listings. Las cuentas sin cobro mantienen su inventario privado. */
export function availableListing() {
  const mode=paymentMode();
  if(mode==='disabled') return '0';
  const active=`l.status='active' AND EXISTS (SELECT 1 FROM users seller
    WHERE seller.id=l.seller_id AND seller.suspended=0 AND seller.deleted_at IS NULL)`;
  if(mode==='sandbox') return active;
  return active+` AND l.tariff_id IS NOT NULL AND l.base_cents IS NOT NULL AND l.photo IS NOT NULL
    AND EXISTS (SELECT 1 FROM merchants payee WHERE payee.user_id=l.seller_id
      AND payee.enabled=1 AND payee.account IS NOT NULL AND payee.account_mode='${mode}')`;
}
/** @param {Db} db @returns {import('./fees.mjs').Tariff} */
export const rates=(db)=>/** @type {import('./fees.mjs').Tariff} */({...db.prepare('SELECT id,buyer,free,premium,shop FROM tariffs ORDER BY id DESC LIMIT 1').get()});

/** Un pedido por vendedor, con los portes más altos de sus anuncios una sola vez. Se ejecuta dentro de la reserva.
 * @param {Db} db @param {number[]} ids */
export function groupOrders(db,ids) {
  const mode=paymentMode();
  if (mode==='disabled' || !ids.length) return false;
  const rows=db.prepare(`SELECT d.id,d.seller_id,d.buyer_id,d.price,l.base_cents,l.shipping,l.domestic,l.tariff_id,
    l.photo,m.account,m.account_mode,m.enabled,m.plan,m.plan_until,m.billing_status,m.billing_mode FROM deals d JOIN listings l ON l.id=d.listing_id
    LEFT JOIN merchants m ON m.user_id=d.seller_id JOIN users u ON u.id=d.seller_id
    WHERE d.id IN (${ids.map(()=>'?').join(',')}) AND d.status='accepted' AND d.order_id IS NULL
    AND l.status='reserved' AND l.price=d.price AND l.seller_id=d.seller_id AND u.suspended=0 AND u.deleted_at IS NULL`).all(...ids);
  if (rows.length!==ids.length || new Set(rows.map(r=>r.buyer_id)).size!==1) return false;
  const groups=[];
  for (const seller of new Set(rows.map(r=>r.seller_id))) {
    const items=rows.filter(r=>r.seller_id===seller);
    const first=items[0];
    const plan=first.billing_mode && first.billing_mode!==mode?'free':activePlan(/** @type {any} */(first), mode==='sandbox');
    if (mode!=='sandbox' && (!first.enabled || !first.account || first.account_mode!==mode)) return false;
    let subtotal=0, buyerFee=0, sellerFee=0, shipping=0;
    const countries=new Set(items.map(i=>i.domestic).filter(Boolean));
    if (countries.size>1) return false;
    for (const item of items) {
      if (mode!=='sandbox' && !item.photo) return false;
      const cents=Math.round(Number(item.price)*100);
      if (item.tariff_id && item.base_cents) {
        const tariff=/** @type {import('./fees.mjs').Tariff} */(db.prepare('SELECT * FROM tariffs WHERE id=?').get(item.tariff_id));
        const q=splitGross(cents,tariff,plan);
        if (q.base!==item.base_cents) return false;
        buyerFee+=q.buyerFee;
        sellerFee+=q.sellerFee;
      } else if (mode!=='sandbox') return false; // Un anuncio histórico necesita aceptación expresa.
      subtotal+=cents;
      shipping=Math.max(shipping,Number(item.shipping));
    }
    if (subtotal+shipping>99999999 || subtotal<1) return false;
    groups.push({items,seller,first,plan,subtotal,shipping,buyerFee,sellerFee,country:[...countries][0]??null});
  }
  for (const g of groups) {
    const result=db.prepare(`INSERT INTO payment_orders(buyer_id,seller_id,plan,subtotal,shipping,buyer_fee,seller_fee,mode,account,country)
      VALUES (?,?,?,?,?,?,?,?,?,?)`).run(g.first.buyer_id,g.seller,g.plan,g.subtotal,g.shipping,g.buyerFee,g.sellerFee,mode,g.first.account,g.country);
    for(const item of g.items) db.prepare('UPDATE deals SET order_id=? WHERE id=?').run(result.lastInsertRowid,item.id);
  }
  return true;
}

/** Cambia todos los tratos del pedido juntos. Llamar con transacción y solo tras validar la firma o en la simulación local.
 * @param {Db} db @param {number} order @param {string|null} intent */
export function paidOrder(db,order,intent) {
  const simulation=!intent && paymentMode()==='sandbox';
  const result=db.prepare(`UPDATE payment_orders SET state='paid',paid_at=CURRENT_TIMESTAMP,checkout_url=NULL,intent=?
    WHERE id=? AND ${simulation?"mode='sandbox' AND state='ready'":"mode IN ('test','live') AND state='pending' AND ? IS NOT NULL"}`)
    .run(intent,order,...(simulation?[]:[intent]));
  if (!result.changes) return false;
  for (const row of db.prepare('SELECT id,status FROM deals WHERE order_id=?').all(order)) {
    if (row.status!=='accepted') throw new Error('Un trato del pedido ya no está reservado');
    setStatus(db,Number(row.id),'paid');
    db.prepare('INSERT INTO messages(deal_id,sender_id,body) VALUES(?,NULL,?)').run(row.id,simulation?'#simulated|':'#stripe|');
  }
  return true;
}
