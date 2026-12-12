'use server';

// Carrito y caja del mercado (lógica en lib/carrito.mjs). Sin pasarela de pago: la caja reserva los anuncios y abre
// un trato por cada uno, como «Lo quiero» con el vendedor ya conforme; el pago y el envío se acuerdan en el trato.

import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { currentUser, requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { cartAdd, cartRemove, checkout } from '@/lib/carrito.mjs';
import { baseUrl, notifyDeal } from '@/lib/notify';
import { pushDeal } from '@/lib/push';
import { allow, safePath } from '@/lib/safe';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();

/** Botón «Añadir al carrito / En el carrito» de tarjetas y anuncios. Sin sesión devuelve login y el botón lleva a entrar. */
export async function toggleCart(listingId: number, on: boolean): Promise<{ ok: boolean; in: boolean; login?: boolean; why?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, in: false, login: true };
  const id = Math.trunc(Number(listingId));
  if (!(id > 0)) return { ok: false, in: false, why: 'gone' };
  if (!on) {
    cartRemove(db, user.id, id);
    revalidatePath('/carrito');
    return { ok: true, in: false };
  }
  if (!allow(`cart:${user.id}`, 300, 3600)) return { ok: false, in: false, why: 'rate' };
  const why = cartAdd(db, user.id, id);
  revalidatePath('/carrito');
  return why ? { ok: false, in: false, why } : { ok: true, in: true };
}

/** «Quitar» dentro del carrito y de la caja. */
export async function removeFromCart(fd: FormData) {
  const back = safePath(str(fd, 'next'), '/carrito');
  const user = await requireUser(back);
  cartRemove(db, user.id, Math.trunc(Number(str(fd, 'listing'))));
  revalidatePath('/carrito');
  redirect(back);
}

/** Confirmar en la caja. `ids` son los anuncios que se le enseñaron y `total`, la suma que vio. */
export async function checkoutCart(fd: FormData) {
  const ids = str(fd, 'ids').split(',').map((s) => Math.trunc(Number(s))).filter((n) => n > 0);
  const solo = ids.length === 1 && str(fd, 'solo') === '1';
  const back = solo ? `/carrito/caja?l=${ids[0]}` : '/carrito/caja';
  const user = await requireUser(back);
  if (!allow(`checkout:${user.id}`, 20, 3600)) redirect(`${back}${solo ? '&' : '?'}error=rate`);
  const r = checkout(db, user, ids, Number(str(fd, 'total')));
  if (!r.ok) {
    // No se ha reservado nada: vuelve a la caja, que enseña qué ha cambiado.
    const why = r.changed ? 'changed' : r.lost.length ? 'lost' : 'empty';
    redirect(`${back}${solo ? '&' : '?'}error=${why}`);
  }
  const base = await baseUrl();
  for (const d of r.deals) {
    after(() => notifyDeal(d, user.id, base));
    after(() => pushDeal(d, user.id));
  }
  revalidatePath('/mercado');
  revalidatePath('/carrito');
  redirect(`/carrito/caja?pedidos=${r.deals.join(',')}`);
}
