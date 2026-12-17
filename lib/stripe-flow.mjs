// Adaptador para cargos directos. No guarda datos de tarjetas ni direcciones en la base de la plataforma.
/** @typedef {import('stripe').Stripe} Stripe */
/** @typedef {import('./commerce').Order} Order */
/** @typedef {import('node:sqlite').DatabaseSync} Db */
import { ref } from './billing-events.mjs';

/** @param {Order} p @param {string} site @param {string[]} destinations
 * @returns {{params:import('stripe').Stripe.Checkout.SessionCreateParams,options:import('stripe').Stripe.RequestOptions}} */
export function directCharge(p,site,destinations) {
  if (!p.account || !['test','live'].includes(p.mode) || !p.attempt) throw new Error('Falta la cuenta de cobro.');
  const metadata={mcc_order:String(p.id),attempt:String(p.attempt)};
  const line=(/** @type {string} */ name,/** @type {number} */ unit_amount)=>({quantity:1,price_data:{currency:'eur',unit_amount,product_data:{name}}});
  const base=site+'/pedido/'+p.id;
  const allowed=p.country?[p.country]:destinations.filter(code=>code!=='ZZ');
  const fee=p.buyer_fee+p.seller_fee;
  return {
    params:{
      mode:'payment', allowed_payment_method_types:['card'], metadata, client_reference_id:String(p.id),
      line_items:[line('Mini Car Collection #'+p.id,p.subtotal),...(p.shipping?[line('Envío / Shipping',p.shipping)]:[])],
      payment_intent_data:{...(fee?{application_fee_amount:fee}:{}),metadata},
      shipping_address_collection:{allowed_countries:/** @type {import('stripe').Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[]} */(allowed)},
      success_url:base+'?ok=processing',cancel_url:base,
    },
    options:{stripeAccount:p.account,idempotencyKey:'mcc-order-'+p.id+'-'+p.attempt},
  };
}

/** @param {Stripe} api @param {string} payload @param {string} signature @param {string} secret
 * @param {boolean} connect @param {boolean} live */
export function signedEvent(api,payload,signature,secret,connect,live) {
  const event=api.webhooks.constructEvent(payload,signature,secret);
  return !!event.account===connect && event.livemode===live ? event : null;
}

/** Consulta a Stripe en la cuenta del vendedor. Un retorno de navegador nunca confirma un cobro.
 * @param {Db} db @param {Stripe} api @param {import('stripe').Stripe.Checkout.Session} s @param {string} account */
export async function verifiedCharge(db,api,s,account) {
  if (!s.metadata?.mcc_order) return;
  const intent=ref(s.payment_intent);
  const p=/** @type {Order|undefined} */(db.prepare('SELECT * FROM payment_orders WHERE id=? AND account=?')
    .get(Number(s.metadata.mcc_order),account));
  if (!p || p.state!=='pending' || (p.session_id && p.session_id!==s.id) || String(p.attempt)!==s.metadata.attempt) return;
  if (!intent) throw new Error('Falta el identificador de pago.');
  const payment=await api.paymentIntents.retrieve(intent,{}, {stripeAccount:account});
  const charge=ref(payment.latest_charge);
  if (!charge || payment.id!==intent || payment.status!=='succeeded' || payment.amount_received!==p.subtotal+p.shipping
      || payment.livemode!==(p.mode==='live') || payment.currency!=='eur' || payment.metadata.mcc_order!==String(p.id)
      || payment.metadata.attempt!==String(p.attempt) || (payment.application_fee_amount??0)!==p.buyer_fee+p.seller_fee)
    throw new Error('Conciliación de pago pendiente.');
  return charge;
}
