/** Importes en céntimos. La cuota del comprador siempre va incluida en el precio visible.
 * @typedef {'free'|'premium'|'shop'} Plan
 * @typedef {{id:number,buyer:number,free:number,premium:number,shop:number}} Tariff
 */
export const CARD_GRADES = ['Sin cartón', 'Impecable', 'Marcas leves', 'Doblado', 'Dañado'];
export const PLANS = {
  free: { name: 'Gratis', monthly: 0, listings: 300 },
  premium: { name: 'Premium', monthly: 300, listings: 1000 },
  shop: { name: 'Tienda', monthly: 1200, listings: 5000 },
};
/** @param {{plan: string,plan_until: number|null,billing_status?:string|null}|undefined} m @param {boolean} [demo] @returns {Plan} */
export function activePlan(m,demo=false) {
  if (m?.billing_status!==(demo?'sandbox':'active')) return 'free';
  return m && (m.plan==='premium' || m.plan==='shop') && (m.plan_until ?? 0)>Date.now()/1000 ? m.plan : 'free';
}
/** @param {string} value */
export function parseCents(value) {
  const match=value.trim().match(/^(\d{1,6})(?:[,.](\d{1,2}))?$/);
  return match ? Number(match[1])*100 + Number((match[2]??'').padEnd(2,'0')) : null;
}
/** @param {number} base @param {number} bps */
const fee=(base,bps)=>Math.round(base*bps/10000);
/** @param {number} base @param {Tariff} rates @param {Plan} plan */
export function quote(base,rates,plan) {
  const buyerFee=fee(base,rates.buyer), sellerFee=fee(base,rates[plan]);
  return {base,buyerFee,sellerFee,price:base+buyerFee,fee:buyerFee+sellerFee,net:base-sellerFee};
}
/** @param {number} bps @param {string} [locale] */
export const percent=(bps,locale='es')=>(bps/100).toLocaleString(locale)+' %';
/** @param {number} cents @param {string} [locale] */
export const euros=(cents,locale='es')=>new Intl.NumberFormat(locale,{style:'currency',currency:'EUR'}).format(cents/100);

/** El vendedor elige el precio de escaparate, incluso si termina en ,99. Se despeja la base una sola vez.
 * @param {number} price @param {Tariff} rates @param {Plan} plan */
export function splitGross(price,rates,plan) {
  const buyerFee=Math.round(price*rates.buyer/(10000+rates.buyer));
  const base=price-buyerFee;
  const sellerFee=fee(base,rates[plan]);
  return {base,buyerFee,sellerFee,price,fee:buyerFee+sellerFee,net:base-sellerFee};
}
