import { get, db, run } from './db';
import { activePlan, type Plan } from './fees.mjs';
import { rates, paymentMode } from './orders.mjs';

export type Merchant = {
  user_id:number; country:string|null; shop_name:string|null; dispatch_days:number;
  account_sync:number; account_mode:'test'|'live'|null; billing_mode:'test'|'live'|null;
  account:string|null; enabled:number; customer:string|null; subscription:string|null;
  plan:Plan; plan_until:number|null; billing_status:string|null;
  signup_token:string|null; signup_url:string|null; signup_at:number|null; signup_id:string|null; signup_plan:Plan|null;
};
export function merchant(id:number) {
  return get<Merchant>('SELECT * FROM merchants WHERE user_id=?',id);
}
export function commerceFor(id:number) {
  const m=merchant(id);
  const mode=paymentMode();
  const tariff=rates(db);
  const plan=m?.billing_mode && m.billing_mode!==mode?'free':activePlan(m,mode==='sandbox');
  return { m, mode, tariff, plan, ready:mode==='sandbox' || (mode!=='disabled' && !!m?.account && m.account_mode===mode && !!m.enabled) };
}
export type Order = {
  id:number; buyer_id:number; seller_id:number; plan:Plan; subtotal:number; shipping:number;
  buyer_fee:number; seller_fee:number; country:string|null; mode:'sandbox'|'live'|'test'; account:string|null;
  state:'ready'|'pending'|'paid'|'void'|'refunded'; attempt:number; started:number|null;
  session_id:string|null; checkout_url:string|null; intent:string|null; refunded:number; fee_refunded:number;
  charge:string|null; dispute:string|null; created_at:string; paid_at:string|null;
};
export const orderFor=(deal:number)=>get<Order>('SELECT p.* FROM payment_orders p JOIN deals d ON p.id=d.order_id WHERE d.id=?',deal);
export const paused=(order:number)=>!!get(`SELECT 1 FROM reports r JOIN deals d ON d.id=r.target_id
  WHERE r.kind='deal' AND r.status='open' AND d.order_id=?`,order);
export const audit=(actor:number,action:string,target:string,note:string)=>
  run('INSERT INTO admin_log(actor,action,target,note) VALUES(?,?,?,?)',actor,action,target,note);
export class BusinessError extends Error {}
export function check(value:unknown, why:string): asserts value {
  if (!value) throw new BusinessError(why);
}
