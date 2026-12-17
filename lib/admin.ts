import { notFound } from 'next/navigation';
import { requireUser } from './auth';
import { get } from './db';
import { isAdmin } from './moderation';

export async function requireAdmin() {
  const u=await requireUser('/admin');
  if (!isAdmin(u)) notFound();
  return u;
}

export function protectedMember(id:number){
  const member=get<{id:number;username:string}>('SELECT id,username FROM users WHERE id=? AND deleted_at IS NULL',id);
  return !member || isAdmin(member);
}

/** El titular debe conservar acceso al portal mientras se cobra una suscripción. */
export function hasBillingCommitment(id:number) {
  return !!get(`SELECT 1 FROM merchants WHERE user_id=? AND
    (subscription IS NOT NULL OR signup_id IS NOT NULL OR signup_at>unixepoch()-86400)`,id);
}

/** La moderación no debe reabrir un artículo cobrado ni desactivar al titular de un pago en curso. */
export function paymentInProgress(kind:'member'|'listing'|'deal'|'car',id:number){
  const where={member:'(d.buyer_id=? OR d.seller_id=?)',listing:'d.listing_id=?',deal:'d.id=?',
    car:'d.car_id IN (SELECT id FROM cars WHERE rid=?)'}[kind];
  return !!get(`SELECT 1 FROM deals d JOIN payment_orders p ON d.order_id=p.id WHERE ${where} AND
    (p.state='pending' OR p.dispute IS NOT NULL OR (p.state='paid' AND p.mode<>'sandbox' AND
    (d.status IN ('paid','shipped') OR EXISTS (SELECT 1 FROM reports r WHERE r.kind='deal' AND r.status='open' AND r.target_id=d.id))))`,
    id,...(kind==='member'?[id]:[]));
}
