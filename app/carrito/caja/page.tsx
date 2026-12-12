import type { Metadata } from 'next';
import Link from 'next/link';
import { CartGroups, DemoNote } from '@/components/CarritoFilas';
import { SubmitButton } from '@/components/client';
import { checkoutCart } from '@/app/carrito-actions';
import { requireUser } from '@/lib/auth';
import { all, db } from '@/lib/db';
import { bySeller, cartRows, oneRow, total } from '@/lib/carrito.mjs';
import { cartWhy } from '@/lib/carrito-why';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Caja'), robots: { index: false } };
}

type Done = { id: number; seller: string; name: string; price: number };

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
      `SELECT d.id, u.username seller, c.name, d.price FROM deals d JOIN users u ON u.id = d.seller_id JOIN cars c ON c.id = d.car_id
       WHERE d.buyer_id = ? AND d.id IN (${ids.map(() => '?').join(',')}) ORDER BY u.username, d.id`, user.id, ...ids) : [];
    return (
      <div className="cr">
        <header className="cr-head">
          <h1>{t('Pedido hecho')}</h1>
          <p className="muted">{done.length ? tn(done.length, 'Tienes {n} coche reservado.', 'Tienes {n} coches reservados.') : t('No hay nada que enseñar aquí.')}</p>
        </header>
        <DemoNote />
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
        <p className="cr-next">{t('Cada vendedor ha recibido un aviso. Si alguno cancela, el coche vuelve al mercado.')} <Link href="/tratos">{t('Ver todos mis tratos')}</Link></p>
      </div>
    );
  }

  const one = solo > 0 ? oneRow(db, user.id, solo) : undefined;
  const rows = solo > 0 ? (one ? [one] : []) : cartRows(db, user.id);
  const ok = rows.filter((r) => !r.block);
  const gone = rows.filter((r) => r.block);
  const err: Record<string, string> = {
    changed: t('El precio de algún anuncio ha cambiado. Revisa el total y confirma otra vez.'),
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
              <div><dt>{t('Envío')}</dt><dd className="muted">{t('A acordar')}</dd></div>
              <div><dt>{t('Pago')}</dt><dd className="muted">{t('En el trato, con cada vendedor')}</dd></div>
              <div className="cr-total"><dt>{t('Total')}</dt><dd>{money(total(ok))}</dd></div>
            </dl>
            <DemoNote />
            {ok.length > 0 && (
              <form action={checkoutCart}>
                <input type="hidden" name="ids" value={ok.map((r) => r.id).join(',')} />
                <input type="hidden" name="total" value={String(total(ok))} />
                {solo > 0 && <input type="hidden" name="solo" value="1" />}
                <SubmitButton className="btn fc-go" pendingText={t('Reservando…')}>{t('Confirmar pedido (sin pago)')}</SubmitButton>
              </form>
            )}
            <Link href={solo > 0 ? `/anuncio/${solo}` : '/carrito'} className="cr-back">{solo > 0 ? t('Volver al anuncio') : t('Volver al carrito')}</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
