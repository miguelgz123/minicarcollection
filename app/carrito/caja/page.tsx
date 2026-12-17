import type { Metadata } from 'next';
import Link from 'next/link';
import { CartGroups, DemoNote } from '@/components/CarritoFilas';
import { SubmitButton } from '@/components/client';
import { checkoutCart } from '@/app/carrito-actions';
import { requireUser } from '@/lib/auth';
import { all, db } from '@/lib/db';
import { bySeller, cartRows, cartVersion, oneRow, total, payable, postage } from '@/lib/carrito.mjs';
import { cartWhy } from '@/lib/carrito-why';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Caja'), robots: { index: false } };
}

type Done = { id: number; order_id: number; subtotal: number; shipping: number; state: string; seller: string; name: string; price: number };

// Caja: repaso y confirmación. Con ?l=ID es «Comprar» de un solo anuncio, sin pasar por el carrito.
// Con ?pedidos= enseña lo que se acaba de reservar. Mirar esta página no cambia nada: solo el botón de confirmar.
export default async function Caja({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = flat(await searchParams);
  const solo = Math.trunc(Number(sp.l)) || 0;
  const user = await requireUser(solo > 0 ? `/carrito/caja?l=${solo}` : sp.pedidos ? '/tratos' : '/carrito/caja');
  const { t, tn, money } = await i18n();

  if (sp.pedidos) {
    const ids = sp.pedidos.split(',').map((s) => Math.trunc(Number(s))).filter((n) => n > 0).slice(0, 50);
    const done = ids.length ? all<Done>(
      `SELECT d.id, d.order_id, p.subtotal, p.shipping, p.state, u.username seller, c.name, d.price
       FROM deals d JOIN payment_orders p ON p.id=d.order_id JOIN users u ON u.id = d.seller_id JOIN cars c ON c.id = d.car_id
       WHERE d.buyer_id = ? AND d.id IN (${ids.map(() => '?').join(',')}) ORDER BY u.username, d.id`, user.id, ...ids) : [];
    const orders = Array.from(new Map(done.map(row=>[row.order_id,row])).values());
    return (
      <div className="cr">
        <header className="cr-head">
          <h1>{t('Tus pedidos')}</h1>
          <p className="muted">{done.length ? tn(orders.length, 'Un pedido con un vendedor.', '{n} pedidos, uno por vendedor.') : t('No hay nada que enseñar aquí.')}</p>
        </header>
        <DemoNote />
        {orders.map(p=><div className="mc-order-link" key={p.order_id}>
          <div><strong>{t('Pedido')} #{p.order_id} · @{p.seller}</strong> · {money((p.subtotal+p.shipping)/100)}</div>
          <Link className="btn" href={'/pedido/'+p.order_id}>{['ready','pending'].includes(p.state) ? t('Revisar y pagar') : t('Ver pedido')}</Link>
        </div>)}
        {done.length > 0 && (
          <ul className="cr-done">
            {done.map((d) => (
              <li key={d.id}>
                <span><strong>{d.name}</strong><small className="muted">@{d.seller}</small></span>
                <b>{money(d.price)}</b>
                <Link href={`/tratos/${d.id}`} className="btn sm">{t('Ir al trato con @{seller}', { seller: d.seller })}</Link>
              </li>
            ))}
          </ul>
        )}
        <p className="cr-next">{t('Puedes consultar cada reserva en tus pedidos.')} <Link href="/pedidos">{t('Mis pedidos')}</Link> · <Link href="/tratos">{t('Ver todos mis tratos')}</Link></p>
      </div>
    );
  }

  const one = solo > 0 ? oneRow(db, user.id, solo) : undefined;
  const rows = solo > 0 ? (one ? [one] : []) : cartRows(db, user.id);
  const ok = rows.filter((r) => !r.block);
  const gone = rows.filter((r) => r.block);
  const err: Record<string, string> = {
    changed: t('Algún anuncio ha cambiado. Revisa los artículos y el total antes de confirmar.'),
    lost: t('Algún anuncio ya no está disponible y no se ha reservado nada. Revisa la lista y confirma otra vez.'),
    empty: t('No hay nada que confirmar.'),
    rate: t('Demasiados pedidos seguidos. Espera un rato.'),
  };
  return (
    <div className="cr">
      <p className="crumbs">{solo > 0 ? <Link href={`/anuncio/${solo}`}>{t('Volver al anuncio')}</Link> : <Link href="/carrito">{t('Carrito')}</Link>} › {t('Caja')}</p>
      <header className="cr-head">
        <h1>{t('Caja')}</h1>
        <p className="muted">{t('Repasa tu pedido y confírmalo.')}</p>
      </header>
      {sp.error && Object.hasOwn(err, sp.error) && <p className="flash err" role="alert">{err[sp.error]}</p>}
      {!rows.length ? (
        <section className="cr-empty">
          <p><strong>{solo > 0 ? t('Este anuncio ya no está a la venta.') : t('Tu carrito está vacío.')}</strong></p>
          <Link href="/mercado" className="btn">{t('Ir al mercado')}</Link>
        </section>
      ) : (
        <div className="cr-grid">
          <div className="cr-main">
            {ok.length > 0 && <CartGroups rows={ok} next={solo > 0 ? undefined : '/carrito/caja'} />}
            {gone.length > 0 && (
              <section className="cr-gone">
                <h2>{solo > 0 ? cartWhy(t, gone[0].block) : t('No entran en este pedido')}</h2>
                <CartGroups rows={gone} next={solo > 0 ? undefined : '/carrito/caja'} />
              </section>
            )}
          </div>
          <aside className="cr-sum" aria-label={t('Resumen')}>
            <h2>{t('Tu pedido')}</h2>
            <dl>
              <div><dt>{tn(ok.length, '{n} coche', '{n} coches')} · {tn(bySeller(ok).length, '{n} vendedor', '{n} vendedores')}</dt><dd>{money(total(ok))}</dd></div>
              <div><dt>{t('Envío')}</dt><dd className="muted">{money(postage(ok))}</dd></div>
              <div><dt>{t('Pago')}</dt><dd className="muted">{t('Uno por vendedor')}</dd></div>
              <div className="cr-total"><dt>{t('Total')}</dt><dd>{money(payable(ok))}</dd></div>
            </dl>
            <DemoNote />
            {ok.length > 0 && (
              <form action={checkoutCart}>
                <input type="hidden" name="ids" value={ok.map((r) => r.id).join(',')} />
                <input type="hidden" name="version" value={cartVersion(ok)} />
                <input type="hidden" name="total" value={String(payable(ok))} />
                {solo > 0 && <input type="hidden" name="solo" value="1" />}
                <SubmitButton className="btn fc-go" pendingText={t('Reservando…')}>{t('Reservar y continuar')}</SubmitButton>
              </form>
            )}
            <Link href={solo > 0 ? `/anuncio/${solo}` : '/carrito'} className="cr-back">{solo > 0 ? t('Volver al anuncio') : t('Volver al carrito')}</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
