import Stripe from 'stripe';
import { db, get, run, tx } from './db';
import { check, merchant, paused, type Order } from './commerce';
import { paymentMode } from './orders.mjs';
import { after } from 'next/server';
import { notifyDeal } from './notify';
import { pushDeal } from './push';
import { directCharge, signedEvent, verifiedCharge } from './stripe-flow.mjs';
import { applyEvent, checkoutEvent, ref, subscriptionEvent } from './billing-events.mjs';
import { countries } from './countries';

export function origin() {
  check(process.env.SITE_URL,'Configura SITE_URL.');
  return new URL(process.env.SITE_URL).origin;
}
export function stripe() {
  check(['live','test'].includes(paymentMode()),'Stripe no está configurado.');
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {maxNetworkRetries:1, timeout:12000});
}

// Una sola notificación al vendedor por pedido, después de confirmar el primer cobro.
function alertSeller(order:number) {
  const d=get<{id:number;buyer_id:number}>('SELECT id,buyer_id FROM deals WHERE order_id=? ORDER BY id LIMIT 1',order);
  if (!d) return;
  after(()=>notifyDeal(d.id,d.buyer_id,origin()));
  after(()=>pushDeal(d.id,d.buyer_id));
}

export async function beginCheckout(id:number,uid:number) {
  const api=stripe();
  const order=tx(()=>{
    const p=get<Order>('SELECT * FROM payment_orders WHERE id=? AND buyer_id=?',id,uid);
    check(p && p.mode===paymentMode() && p.account && !paused(p.id),'Pago no disponible.');
    const m=merchant(p.seller_id);
    check(m?.enabled && m.account_mode===p.mode && m.account===p.account,'El vendedor debe revisar su cuenta de cobro.');
    check(!get(`SELECT 1 FROM deals d JOIN listings l ON l.id=d.listing_id JOIN users u ON u.id=d.seller_id
      WHERE d.order_id=? AND (d.status!='accepted' OR l.status!='reserved' OR u.suspended=1 OR u.deleted_at IS NOT NULL)`,id),'Reserva no disponible.');
    if (p.state==='ready') {
      run(`UPDATE payment_orders SET state='pending',started=unixepoch(),attempt=attempt+1,session_id=NULL,checkout_url=NULL WHERE id=?`,id);
    } else {
      check(p.state==='pending','Reserva no disponible.');
      check(p.started && p.started>Date.now()/1000-23*3600,'Espera la confirmación de Stripe o abre una incidencia.');
    }
    return get<Order>('SELECT * FROM payment_orders WHERE id=?',id)!;
  });
  if (order.checkout_url) return order.checkout_url;
  let session;
  try {
    const {params,options}=directCharge(order,origin(),countries);
    session=await api.checkout.sessions.create(params,options);
  } catch (e) {
    // Solo liberar si Stripe ha rechazado los parámetros. Un fallo de red puede ocultar un cobro válido.
    if (e instanceof Stripe.errors.StripeInvalidRequestError && e.statusCode===400) {
      run("UPDATE payment_orders SET state='ready' WHERE id=? AND attempt=? AND state='pending' AND session_id IS NULL",id,order.attempt);
    }
    throw e;
  }
  check(session.url,'No se ha podido abrir el pago.');
  check(run(`UPDATE payment_orders SET session_id=?,checkout_url=? WHERE id=? AND state='pending'
    AND attempt=? AND (session_id IS NULL OR session_id=?)`,session.id,session.url,id,order.attempt,session.id).changes,
    'El pago ya ha cambiado de estado.');
  return session.url;
}

export async function expireCheckout(id:number,uid:number) {
  const order=get<Order>("SELECT * FROM payment_orders WHERE id=? AND buyer_id=? AND state='pending'",id,uid);
  check(order?.session_id && order.account && order.mode===paymentMode(),'Espera la confirmación de Stripe.');
  const result=await stripe().checkout.sessions.expire(order.session_id,{}, {stripeAccount:order.account});
  if (result.status==='expired') run("UPDATE payment_orders SET state='ready',session_id=NULL,checkout_url=NULL WHERE id=? AND session_id=? AND state='pending'",id,result.id);
}

/** Consulta autenticada a Stripe ante un aviso de cobro retrasado. No crea una sesión ni un cargo. */
export async function syncOrder(id:number,uid:number) {
  const p=get<Order>(`SELECT * FROM payment_orders WHERE id=? AND (buyer_id=? OR seller_id=?) AND state='pending'`,id,uid,uid);
  check(p?.session_id && p.account && p.mode===paymentMode(),'Espera la confirmación de Stripe.');
  const api=stripe();
  const s=await api.checkout.sessions.retrieve(p.session_id,{}, {stripeAccount:p.account});
  if (s.status==='open') return 'open';
  const charge=s.status==='complete'?await verifiedCharge(db,api,s,p.account):undefined;
  const done=tx(()=>{
    if (!get(`SELECT 1 FROM payment_orders WHERE id=? AND state='pending' AND session_id=?`,id,s.id)) return false;
    checkoutEvent(db,s,p.account!,s.status==='expired',charge);
    return !!get("SELECT 1 FROM payment_orders WHERE id=? AND state='paid'",id);
  });
  if(done) alertSeller(id);
  return 'checked';
}

/** Reanudar una suscripción siempre consulta el estado de la sesión original antes de abrir otra. */
export async function syncPlan(uid:number,cancel=false) {
  const m=merchant(uid);
  check(m?.customer && m.billing_mode===paymentMode(),'Revisa el entorno de tu suscripción.');
  const api=stripe();
  let subscription=m.subscription;
  if (!subscription && m.signup_id) {
    let session=await api.checkout.sessions.retrieve(m.signup_id);
    check(session.mode==='subscription' && ref(session.customer)===m.customer && session.livemode===(paymentMode()==='live'),
      'Revisa tu suscripción en Mi cuenta.');
    if (cancel && session.status==='open') session=await api.checkout.sessions.expire(m.signup_id);
    if(session.status==='expired') {
      run(`UPDATE merchants SET signup_id=NULL,signup_url=NULL,signup_plan=NULL,signup_token=NULL,signup_at=NULL
        WHERE user_id=? AND signup_id=? AND subscription IS NULL`,uid,session.id);
      return 'expired';
    }
    if(session.status==='open') return 'open';
    subscription=ref(session.subscription)??null;
  }
  check(subscription,'Espera la confirmación de Stripe.');
  const latest=await api.subscriptions.retrieve(subscription);
  check(ref(latest.customer)===m.customer && latest.livemode===(paymentMode()==='live'),'Revisa el entorno de tu suscripción.');
  tx(()=>subscriptionEvent(db,latest,Math.floor(Date.now()/1000)));
  return 'checked';
}

export async function handleWebhook(raw:string,signature:string,connect:boolean) {
  const api=stripe();
  const secret=(connect?process.env.STRIPE_CONNECT_WEBHOOK_SECRET:process.env.STRIPE_WEBHOOK_SECRET)!;
  const e=signedEvent(api,raw,signature,secret,connect,paymentMode()==='live');
  check(e,'Entorno de cobro incorrecto.');
  if (get('SELECT 1 FROM payment_events WHERE id=?',e.id)) return;
  let latest:Stripe.Subscription|undefined;
  let charge:string|undefined;
  let paid:number|undefined;
  if (!connect && (e.type==='customer.subscription.created' || e.type==='customer.subscription.updated' || e.type==='customer.subscription.deleted')) {
    if(get('SELECT 1 FROM merchants WHERE customer=? AND billing_mode=?',ref(e.data.object.customer)??'',paymentMode()))
      latest=await api.subscriptions.retrieve(e.data.object.id);
  }
  if (connect && e.type==='checkout.session.completed' && e.data.object.metadata?.mcc_order) {
    const s=e.data.object;
    charge=await verifiedCharge(db,api,s,e.account!);
    if(charge) paid=get<{id:number}>("SELECT id FROM payment_orders WHERE session_id=? AND state='pending'",s.id)?.id;
  }
  if(applyEvent(db,e,latest,charge) && paid && get("SELECT 1 FROM payment_orders WHERE id=? AND state='paid'",paid))
    alertSeller(paid);
}
