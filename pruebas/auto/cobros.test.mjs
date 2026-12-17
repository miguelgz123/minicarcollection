import assert from 'node:assert/strict';
import { test } from 'node:test';
import Stripe from 'stripe';
import { signedEvent, directCharge, verifiedCharge } from '../../lib/stripe-flow.mjs';
import { DatabaseSync } from 'node:sqlite';
import { migrate } from '../../lib/dbcore.mjs';
import { activePlan, parseCents, quote, splitGross } from '../../lib/fees.mjs';
import { cartBlock, cartRows, cartAdd, cartVersion, checkout, payable } from '../../lib/carrito.mjs';
import { applyEvent } from '../../lib/billing-events.mjs';
import { availableListing, paidOrder, paymentMode, rates } from '../../lib/orders.mjs';
import { setStatus, sweepDeals } from '../../lib/dealcore.mjs';

const buyer={id:2,username:'ana'};
const network={SITE_URL:'https://mcc.example',STRIPE_WEBHOOK_SECRET:'local-platform',
  STRIPE_CONNECT_WEBHOOK_SECRET:'local-connect',STRIPE_SECRET_KEY:'sk_test_example'};
const priceList={buyer:400,free:800,premium:700,shop:500,id:1};

function fixture(t,provider=false){
  const db=new DatabaseSync(':memory:');
  const originals={...process.env};
  Object.assign(process.env,{NODE_ENV:'development',STRIPE_LIVE:'',STRIPE_SECRET_KEY:'',PRUEBA_LOCAL:'',...(provider?network:{})});
  t.after(()=>{
    db.close();
    for(const key of Object.keys({...network,NODE_ENV:'',STRIPE_LIVE:'',PRUEBA_LOCAL:''}))
      if (originals[key]==null) delete process.env[key]; else process.env[key]=originals[key];
  });
  migrate(db);
  db.exec(`INSERT INTO cars(id,name) VALUES ('x','Toyota Supra');
    INSERT INTO users(id,username,pass_hash) VALUES(1,'luis','x'),(2,'ana','x'),(3,'lola','x');
    INSERT INTO merchants(user_id,account,account_mode,country,enabled) VALUES
      (1,'acct_one','test','ES',1),(3,'acct_two','test','FR',1);`);
  const offer=(price=10400,shipping=0,seller=1,domestic=null)=>{
    const tariff=rates(db);
    const {base}=splitGross(price,tariff,'free');
    return Number(db.prepare(`INSERT INTO listings(seller_id,car_id,price,condition,packaging,base_cents,shipping,tariff_id,domestic,photo)
      VALUES (?,'x',?,'Nuevo','Blíster',?,?,?,?,'version')`).run(seller,price/100,base,shipping,tariff.id,domestic).lastInsertRowid);
  };
  return {db,offer,order:(id=1)=>db.prepare('SELECT * FROM payment_orders WHERE id=?').get(id),
    state:id=>db.prepare('SELECT status FROM deals WHERE id=?').get(id).status};
}

test('solo son públicas las ofertas con foto, tarifas aceptadas y cuenta de cobro operativa',t=>{
  const {db,offer}=fixture(t,true);
  const item=offer();
  const visible=()=>!!db.prepare('SELECT 1 FROM listings l WHERE '+availableListing()).get();
  assert.equal(visible(),true);
  for(const sql of ["UPDATE merchants SET enabled=0","UPDATE merchants SET account_mode='live'",
      'UPDATE listings SET photo=NULL','UPDATE listings SET tariff_id=NULL','UPDATE listings SET base_cents=NULL',
      'UPDATE users SET suspended=1 WHERE id=1',"UPDATE listings SET status='reserved'"]){
    db.exec('BEGIN;'+sql);
    assert.equal(visible(),false,sql);
    assert.ok(cartBlock(db,buyer.id,item),sql);
    db.exec('ROLLBACK');
  }
  assert.equal(cartBlock(db,buyer.id,item),null);
  process.env.NODE_ENV='production';
  assert.equal(visible(),false);
  assert.equal(cartBlock(db,buyer.id,item),'payments');
});

test('tarifa inicial, céntimos, redondeo e importes del vendedor',()=>{
  assert.equal(parseCents('1,5'),150);
  assert.equal(parseCents('0.01'),1);
  for(const s of ['1.234','2e5','-1','NaN','', '1000000','1,0.2']) assert.equal(parseCents(s),null);
  const expected={base:10000,price:10400,buyerFee:400,sellerFee:800,fee:1200,net:9200};
  assert.deepEqual(quote(10000,priceList,'free'),expected);
  assert.deepEqual(splitGross(10400,priceList,'free'),expected);
  for(const plan of ['free','premium','shop']){
    for(let i=100;i<50000;i+=3) {
      const q=splitGross(i,priceList,plan);
      assert.equal(q.fee+q.net,i);
      assert.equal(q.base+q.buyerFee,i);
      assert.ok(Number.isInteger(q.fee) && q.net>0);
    }
  }
});

test('la producción sin credenciales nunca admite simulaciones ni claves de prueba',()=>{
  const prod={...network,NODE_ENV:'production'};
  assert.equal(paymentMode(prod),'disabled');
  assert.equal(paymentMode({...prod,STRIPE_LIVE:'1'}),'disabled');
  const live={...prod,STRIPE_LIVE:'1',STRIPE_SECRET_KEY:'sk_live_example'};
  assert.equal(paymentMode(live),'live');
  for(const key of ['SITE_URL','STRIPE_LIVE','STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET','STRIPE_CONNECT_WEBHOOK_SECRET'])
    assert.equal(paymentMode({...live,[key]:''}),'disabled');
  assert.equal(paymentMode({...live,SITE_URL:'http://mcc.example'}),'disabled');
  assert.equal(paymentMode({...network,NODE_ENV:'development'}),'test');
  assert.equal(paymentMode({NODE_ENV:'development'}),'sandbox');
  assert.equal(activePlan({plan:'shop',plan_until:Date.now()/1000+3600,billing_status:'sandbox'}),'free');
  assert.equal(activePlan({plan:'shop',plan_until:1}),'free');
});

test('pedido único por vendedor con el porte mayor, tarifas pactadas y descuento de plan',t=>{
  const {db,offer,order,state}=fixture(t);
  const a=offer(10400,450,1,'ES'),b=offer(5200,600),c=offer(1040,375,3);
  for(const id of [a,b,c]) assert.equal(cartAdd(db,2,id),null);
  db.exec(`INSERT INTO tariffs(buyer,free,premium,shop) VALUES(500,900,800,600);
    UPDATE merchants SET plan='shop',billing_status='sandbox',plan_until=unixepoch()+3600 WHERE user_id=1`);
  const rows=cartRows(db,2);
  assert.equal(payable(rows),176.15);
  const result=checkout(db,buyer,[a,b,c],176.15);
  assert.ok(result.ok);
  assert.equal(db.prepare('SELECT count(*) n FROM payment_orders').get().n,2);
  const first=order(), other=order(2);
  assert.deepEqual([first.subtotal,first.shipping,first.country,first.buyer_fee,first.seller_fee,first.plan],[15600,600,'ES',600,750,'shop']);
  assert.deepEqual([other.subtotal,other.shipping,other.buyer_fee,other.seller_fee],[1040,375,40,80]);
  db.exec('BEGIN IMMEDIATE');
  assert.ok(paidOrder(db,1,null));
  assert.equal(paidOrder(db,1,null),false);
  db.exec('COMMIT');
  assert.deepEqual(result.deals.map(state),['paid','paid','accepted']);
});

test('una revisión diferente, dos destinos incompatibles o una tarifa inconsistente revierten la reserva',t=>{
  const {db,offer}=fixture(t);
  const a=offer(10400,0,1,'ES'),b=offer(10400,0,1,'FR');
  for(const id of [a,b]) cartAdd(db,2,id);
  const rows=cartRows(db,2);
  assert.equal(checkout(db,buyer,[a,b],208).ok,false);
  db.exec("UPDATE listings SET domestic='ES',revision=2");
  assert.ok(checkout(db,buyer,[a,b],208,cartVersion(rows)).changed);
  db.exec("UPDATE listings SET base_cents=99");
  assert.equal(checkout(db,buyer,[a,b],208).ok,false);
  assert.equal(cartRows(db,2).length,2);
  assert.equal(db.prepare("SELECT count(*) n FROM listings WHERE status='active'").get().n,2);
  assert.equal(db.prepare('SELECT count(*) n FROM deals').get().n,0);
});

test('la caducidad de una reserva sin cobrar libera todas las piezas del vendedor y solo las suyas',t=>{
  const {db,offer,order,state}=fixture(t);
  const r=checkout(db,buyer,[offer(),offer(),offer(10400,0,3)],312);
  assert.ok(r.ok);
  db.prepare("UPDATE deals SET step_at=datetime('now','-12 days') WHERE id=?").run(r.deals[0]);
  sweepDeals(db);
  assert.equal(order().state,'void');
  assert.equal(order(2).state,'ready');
  assert.deepEqual(r.deals.map(state),['cancelled','cancelled','accepted']);
  assert.equal(db.prepare("SELECT count(*) n FROM listings WHERE status='active'").get().n,2);
});

test('un anuncio sin aceptación o con otra cuenta Stripe no admite cargo real',t=>{
  const {db,offer}=fixture(t,true);
  const item=offer();
  assert.equal(cartBlock(db,2,item),null);
  db.exec("UPDATE merchants SET account_mode='live'");
  assert.equal(cartBlock(db,2,item),'payments');
  db.exec("UPDATE merchants SET account_mode='test',enabled=0");
  assert.equal(cartBlock(db,2,item),'payments');
  db.exec("UPDATE merchants SET enabled=1;UPDATE listings SET tariff_id=NULL");
  assert.equal(cartBlock(db,2,item),'payments');
  assert.equal(checkout(db,buyer,[item],104).ok,false);
});


function pending(t) {
  const x=fixture(t,true);
  const {db,offer}=x;
  const r=checkout(db,buyer,[offer(10400,450),offer(5200,600)],162);
  assert.ok(r.ok);
  db.exec("UPDATE payment_orders SET state='pending',attempt=1,session_id='cs_cart',started=unixepoch()");
  const session={id:'cs_cart',mode:'payment',metadata:{attempt:'1',mcc_order:'1'},payment_intent:'pi_cart',
    client_reference_id:'1',payment_status:'paid',currency:'eur',amount_total:16200,livemode:false};
  const event=(id,type,object,account='acct_one')=>({id,type,created:1234,account,data:{object},livemode:false});
  const done=event('evt_paid','checkout.session.completed',session);
  return {...x,session,event,done,ids:r.deals,complete:()=>applyEvent(db,done,undefined,'ch_cart')};
}

test('la notificación solo paga una vez el pedido correcto con sus importes y su cuenta',t=>{
  const {db,session,event,done,ids,state,order,complete}=pending(t);
  const send=(changes,account)=>applyEvent(db,event('evt_'+JSON.stringify(changes)+account,done.type,{...session,...changes},account),undefined,'ch_cart');
  assert.equal(paidOrder(db,1,null),false);
  send({},'acct_two');
  send({id:'cs_different'});
  send({metadata:{...session.metadata,attempt:'0'}});
  for (const changes of [{amount_total:16201},{currency:'usd'},{payment_status:'unpaid'},{livemode:true},{client_reference_id:'4'}])
    assert.throws(()=>send(changes),/no coincide/);
  assert.throws(()=>applyEvent(db,done),/cargo verificado/);
  assert.equal(order().state,'pending');
  assert.deepEqual(ids.map(state),['accepted','accepted']);
  assert.ok(complete());
  assert.equal(complete(),false);
  assert.equal(order().charge,'ch_cart');
  assert.deepEqual(ids.map(state),['paid','paid']);
  assert.equal(db.prepare("SELECT count(*) n FROM messages WHERE body='#stripe|'").get().n,2);
});

test('sesión caducada y avisos tardíos no cobran reservas ni cierran un nuevo intento',t=>{
  const {db,order,event,session,ids,state,complete}=pending(t);
  db.exec("UPDATE deals SET step_at=datetime('now','-20 days')");
  assert.deepEqual(sweepDeals(db),[]);
  applyEvent(db,event('evt_expired','checkout.session.expired',session));
  assert.equal(order().state,'ready');
  assert.equal(order().session_id,null);
  db.exec("UPDATE payment_orders SET state='pending',attempt=2,session_id='cs_next'");
  complete();
  assert.equal(order().state,'pending');
  assert.deepEqual(ids.map(state),['accepted','accepted']);
  applyEvent(db,event('evt_old','checkout.session.expired',session));
  assert.equal(order().session_id,'cs_next');
});

test('se concilian la devolución parcial, total y de la comisión sin volver a ofrecer el artículo',t=>{
  const {db,event,order,complete,ids,state}=pending(t);
  const charge={id:'ch_cart',currency:'eur',livemode:false,payment_intent:'pi_cart',metadata:{mcc_order:'1'},amount_refunded:800};
  const partial=event('evt_partial','charge.refunded',charge);
  assert.throws(()=>applyEvent(db,partial),/Pendiente/);
  complete();
  for(const delta of [{currency:'usd'},{livemode:true},{id:'ch_alien'},{amount_refunded:16201}])
    assert.throws(()=>applyEvent(db,event('evt_bad','charge.refunded',{...charge,...delta})),/no coincide/);
  applyEvent(db,partial);
  assert.equal(order().refunded,800);
  assert.equal(order().state,'paid');
  const fee={account:'acct_one',charge:'ch_cart',currency:'eur',amount:1800,amount_refunded:600};
  applyEvent(db,event('fee1','application_fee.refunded',fee,null));
  applyEvent(db,event('fee2','application_fee.refunded',{...fee,amount_refunded:100},null));
  assert.equal(order().fee_refunded,600);
  applyEvent(db,event('fee3','application_fee.refunded',{...fee,amount_refunded:1800,account:'acct_two'},null));
  assert.equal(order().fee_refunded,600);
  const full=event('evt_full','charge.refunded',{...charge,amount_refunded:16200});
  applyEvent(db,full);
  applyEvent(db,full);
  assert.equal(order().state,'refunded');
  assert.equal(order().refunded,16200);
  assert.deepEqual(ids.map(state),['cancelled','cancelled']);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM listings WHERE status='cancelled'").get().n,2);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM messages WHERE body='#refunded|'").get().n,2);
});

test('una disputa o denuncia de una de las piezas mantiene el pedido en pausa',t=>{
  const {db,event,order,complete,ids}=pending(t);
  complete();
  setStatus(db,ids[0],'shipped');
  db.exec("UPDATE deals SET step_at=datetime('now','-60 days')");
  const d={id:'dp_1',payment_intent:'pi_cart',charge:'ch_cart',status:'needs_response',amount:16200,currency:'eur',livemode:false};
  applyEvent(db,event('evt_d1','charge.dispute.created',d));
  assert.equal(order().dispute,'needs_response');
  assert.deepEqual(sweepDeals(db),[]);
  applyEvent(db,event('evt_d2','charge.dispute.closed',{...d,status:'won'}));
  applyEvent(db,event('evt_d3','charge.dispute.created',d));
  assert.equal(order().dispute,null);
  db.prepare("INSERT INTO reports(kind,target_id,reason,details) VALUES('deal',?,'Otro motivo','Sin envío')").run(ids[1]);
  assert.deepEqual(sweepDeals(db),[]);
});

test('suscripción activa requiere cuenta, tarifa y moneda válidas y caduca al cancelar',t=>{
  const {db}=fixture(t,true);
  db.exec("UPDATE merchants SET customer='cus_1',billing_mode='test' WHERE user_id=1");
  const sub={id:'sub_x',livemode:false,customer:'cus_1',metadata:{plan:'premium',member:'1'},status:'active',
    items:{data:[{price:{unit_amount:300,currency:'eur',recurring:{interval:'month',interval_count:1}},quantity:1,current_period_end:2000000000}]}};
  const plan=()=>db.prepare('SELECT * FROM merchants WHERE user_id=1').get();
  const send=(id,created,data)=>applyEvent(db,{id,created,type:'customer.subscription.updated',livemode:false},data);
  send('evt_1',1,{...sub,metadata:{...sub.metadata,member:'2'}});
  send('evt_2',2,{...sub,metadata:{...sub.metadata,plan:'shop'}});
  assert.equal(plan().plan,'free');
  send('evt_multi',2,{...sub,items:{data:[...sub.items.data,...sub.items.data]}});
  send('evt_live',2,{...sub,livemode:true});
  assert.equal(plan().plan,'free');
  send('evt_3',3,sub);
  assert.equal(plan().plan,'premium');
  assert.equal(plan().subscription,'sub_x');
  send('evt_4',5,{...sub,status:'canceled'});
  send('evt_5',4,sub);
  assert.equal(plan().subscription,null);
  assert.equal(plan().plan,'free');
});

test('Stripe firma dos canales separados y se rechazan alteraciones, entorno incorrecto y repeticiones',t=>{
  const {db,event}=pending(t);
  const api=new Stripe(network.STRIPE_SECRET_KEY);
  const sign=(payload,secret)=>api.webhooks.generateTestHeaderString({payload,secret});
  const account={id:'acct_one',type:'standard',country:'ES',charges_enabled:true,payouts_enabled:false,details_submitted:true};
  const e=event('evt_acct','account.updated',account);
  const raw=JSON.stringify(e);
  const connect=network.STRIPE_CONNECT_WEBHOOK_SECRET;
  const platform=network.STRIPE_WEBHOOK_SECRET;
  const sig=sign(raw,connect);
  const verified=signedEvent(api,raw,sig,connect,true,false);
  assert.equal(verified.id,e.id);
  assert.equal(signedEvent(api,raw,sig,connect,true,true),null);
  assert.equal(signedEvent(api,raw,sig,connect,false,false),null);
  assert.throws(()=>signedEvent(api,raw,sig,platform,true,false),Stripe.errors.StripeSignatureVerificationError);
  assert.throws(()=>signedEvent(api,raw+' ',sig,connect,true,false),Stripe.errors.StripeSignatureVerificationError);
  assert.equal(applyEvent(db,verified),true);
  assert.equal(applyEvent(db,verified),false);
  const seller=()=>db.prepare('SELECT * FROM merchants WHERE user_id=1').get();
  assert.equal(seller().enabled,0);
  applyEvent(db,{...event('evt_stale','account.updated',{...account,payouts_enabled:true}),created:e.created-1});
  assert.equal(seller().enabled,0);
  applyEvent(db,event('evt_ok','account.updated',{...account,payouts_enabled:true}));
  assert.equal(seller().enabled,1);
  applyEvent(db,event('evt_mismatch','account.updated',{...account,country:'IT',payouts_enabled:true}));
  assert.equal(seller().enabled,0);
  applyEvent(db,event('evt_resolved','account.updated',{...account,payouts_enabled:true}));
  assert.equal(seller().enabled,1);
  applyEvent(db,event('evt_incomplete','account.updated',{id:account.id,type:'standard',country:'ES'}));
  assert.equal(seller().enabled,0);
  applyEvent(db,event('evt_cut','account.application.deauthorized',{}));
  assert.equal(seller().enabled,0);
  assert.equal(seller().account,null);
  const subscription=JSON.stringify(event('evt_cc','checkout.session.expired',{id:'cs_any',mode:'subscription'},null));
  assert.ok(signedEvent(api,subscription,sign(subscription,platform),platform,false,false));
});

test('la sesión cobra una vez en la cuenta conectada y deduce solo las comisiones',t=>{
  const {order}=pending(t);
  const p=order();
  const {params,options}=directCharge(p,network.SITE_URL,['ES','FR','ZZ']);
  assert.equal(options.stripeAccount,'acct_one');
  assert.equal(options.idempotencyKey,directCharge(p,network.SITE_URL,['ES','FR']).options.idempotencyKey);
  assert.notEqual(options.idempotencyKey,directCharge({...p,attempt:2},network.SITE_URL,['ES','FR']).options.idempotencyKey);
  assert.equal(params.mode,'payment');
  assert.equal(params.line_items.reduce((a,l)=>a+l.quantity*l.price_data.unit_amount,0),16200);
  assert.deepEqual(params.shipping_address_collection.allowed_countries,['ES','FR']);
  assert.equal(params.payment_intent_data.application_fee_amount,1800);
  assert.equal(params.payment_intent_data.transfer_data,undefined);
  assert.equal(params.payment_intent_data.capture_method,undefined);
  assert.equal(params.success_url,'https://mcc.example/pedido/1?ok=processing');
  const domestic=directCharge({...p,country:'ES',shipping:0},network.SITE_URL,['FR','ES']);
  assert.deepEqual(domestic.params.shipping_address_collection.allowed_countries,['ES']);
  assert.equal(domestic.params.line_items.length,1);
  assert.throws(()=>directCharge({...p,account:null},network.SITE_URL,['ES']));
});

test('solo la respuesta coincidente del proveedor y su cuenta permiten confirmar el cargo',async t=>{
  const {db,order,session,done}=pending(t);
  const payment={id:'pi_cart',livemode:false,latest_charge:{id:'ch_cart'},status:'succeeded',amount_received:16200,
    currency:'eur',metadata:session.metadata,application_fee_amount:1800};
  const api=changes=>({paymentIntents:{retrieve:async (id,params,options)=>{
    assert.equal(id,'pi_cart');
    assert.equal(options.stripeAccount,'acct_one');
    return {...payment,...changes};
  }}});
  for(const change of [{amount_received:15000},{currency:'usd'},{metadata:{attempt:'2'}},{application_fee_amount:0},
    {latest_charge:null},{livemode:true},{status:'processing'},{id:'pi_other'}])
    await assert.rejects(verifiedCharge(db,api(change),session,'acct_one'),/Conciliación/);
  assert.equal(order().state,'pending');
  assert.equal(await verifiedCharge(db,api({}),session,'acct_two'),undefined);
  const charge=await verifiedCharge(db,api({}),session,'acct_one');
  assert.equal(charge,'ch_cart');
  assert.ok(applyEvent(db,done,undefined,charge));
  assert.equal(order().state,'paid');
  assert.equal(await verifiedCharge(db,api({}),session,'acct_one'),undefined);
});
