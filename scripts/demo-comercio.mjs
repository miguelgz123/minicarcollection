// Completa solo las seis cuentas ficticias de scripts/seed-demo.mjs en la misma transacción.
// Sus cobros son simulaciones locales. No se asignan cuentas ni identificadores del proveedor.
import { rates, paymentMode } from '../lib/orders.mjs';
import { splitGross } from '../lib/fees.mjs';

export function checkDemo(db) {
  if (process.env.STRIPE_LIVE==='1' || process.env.STRIPE_SECRET_KEY?.trim() ||
      (process.env.PRUEBA_LOCAL!=='1' && /^https:/i.test(process.env.SITE_URL??'')) ||
      paymentMode()!=='sandbox' || db.prepare(`SELECT 1 FROM payment_orders WHERE mode<>'sandbox'`).get()
      || db.prepare('SELECT 1 FROM merchants WHERE account IS NOT NULL OR customer IS NOT NULL').get()
      || (db.prepare('SELECT 1 FROM users').get() && !db.prepare("SELECT 1 FROM users WHERE username='demo'").get()))
    throw Error('Se necesita una base local de demostración sin cuentas de Stripe. Para actualizar solo el catálogo usa npm run db:all.');
}

export function demoCommerce(db,ids) {
  checkDemo(db);
  const [demo,rafa,sth,lola,iker,paco]=ids;
  if (new Set(ids).size!==6 || !ids.every(Number.isSafeInteger)) throw Error('Faltan perfiles de ejemplo.');
  const plans=new Map([[sth,'premium'],[lola,'shop']]);
  const names=new Map([[rafa,'Redline Valencia'],[lola,'El garaje de Lola']]);
  const merchant=db.prepare(`INSERT INTO merchants(user_id,country,shop_name,dispatch_days,plan,billing_status,plan_until)
    VALUES(?,'ES',?,?,?,'sandbox',unixepoch()+30*86400)
    ON CONFLICT(user_id) DO UPDATE SET country=excluded.country,shop_name=excluded.shop_name,dispatch_days=excluded.dispatch_days,
    plan=excluded.plan,billing_status=excluded.billing_status,plan_until=excluded.plan_until`);
  for (const id of ids) merchant.run(id,names.get(id)??null,id===rafa?1:3,plans.get(id)??'free');

  // Para recorrer la portada de extremo a extremo sin depender de un anuncio de otro usuario.
  const offer=db.prepare(`INSERT INTO listings(seller_id,car_id,price,condition,packaging,description,created_at)
    SELECT ?,c.id,?,'Nuevo','Blíster','Ejemplo local. Blíster cerrado con un roce leve en una esquina del cartón.',datetime('now','-6 hours')
    FROM cars c WHERE c.toy_number=? AND c.year=2025 AND c.maker='Hot Wheels'
    AND NOT EXISTS(SELECT 1 FROM listings l WHERE l.car_id=c.id AND l.status='active') LIMIT 1`);
  for(const [code,seller,price] of [['HYW59',iker,7.50],['JBY31',paco,16],['JCP14',lola,104]]) offer.run(seller,price,code);

  const tariff=rates(db);
  const marks=ids.map(()=>'?').join(',');
  const listings=db.prepare(`SELECT id,price,packaging,condition,description,status FROM listings
    WHERE seller_id IN (${marks}) AND status IN ('active','reserved','sold')`).all(...ids);
  const set=db.prepare(`UPDATE listings SET base_cents=?,tariff_id=?,shipping=?,card_condition=? WHERE id=?`);
  for(const l of listings) {
    const {base}=splitGross(Math.round(l.price*100),tariff,'free');
    const card=l.packaging==='Suelto'?'Sin cartón':/curvado/.test(l.description)?'Doblado':
      l.condition==='Nuevo' && !/esquina|roce/.test(l.description)?'Impecable':'Marcas leves';
    set.run(base,tariff.id,l.status==='active' && l.id%3?[0,325,450][l.id%3]:0,card,l.id);
  }

  const rows=db.prepare(`SELECT d.*,l.shipping,
    (SELECT MIN(created_at) FROM messages WHERE deal_id=d.id AND sender_id IS NULL AND body LIKE '#paid|%') paid
    FROM deals d JOIN listings l ON d.listing_id=l.id
    WHERE d.seller_id IN (${marks}) AND d.buyer_id IN (${marks}) AND d.order_id IS NULL
      AND d.status IN ('accepted','paid','shipped','received') ORDER BY d.created_at,d.id`).all(...ids,...ids);
  const insert=db.prepare(`INSERT INTO payment_orders(buyer_id,seller_id,plan,subtotal,shipping,buyer_fee,seller_fee,mode,state,created_at,paid_at)
    VALUES(?,?,?,?,?,?,?,'sandbox',?,?,?)`);
  const link=db.prepare('UPDATE deals SET order_id=?,paid_at=?,step_at=updated_at,tracking=? WHERE id=?');
  for(const row of rows){
    const plan=plans.get(row.seller_id)??'free';
    const q=splitGross(Math.round(row.price*100),tariff,plan);
    const paid=row.status==='accepted'?null:row.paid??row.updated_at;
    const order=insert.run(row.buyer_id,row.seller_id,plan,q.price,row.shipping,q.buyerFee,q.sellerFee,paid?'paid':'ready',row.created_at,paid);
    link.run(order.lastInsertRowid,paid,['received','shipped'].includes(row.status)?'DEMO-'+row.id:null,row.id);
    db.prepare(`UPDATE messages SET body='#simulated|' WHERE deal_id=? AND sender_id IS NULL AND body LIKE '#paid|%'`).run(row.id);
  }
  console.log('Demostración local ·',rows.length,'pedidos simulados · perfiles de',ids.length,'coleccionistas.');
}
