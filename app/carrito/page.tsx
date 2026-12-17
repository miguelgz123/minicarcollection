import type { Metadata } from 'next';
import Link from 'next/link';
import { CartGroups, DemoNote } from '@/components/CarritoFilas';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { bySeller, cartRows, total, payable, postage } from '@/lib/carrito.mjs';
import { i18n } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Carrito'), robots: { index: false } };
}

// Carrito: los anuncios que el usuario ha apartado, por vendedor. Los que ya no se pueden comprar van aparte.
export default async function Carrito() {
  const user = await requireUser('/carrito');
  const { t, tn, money } = await i18n();
  const rows = cartRows(db, user.id);
  const ok = rows.filter((r) => !r.block);
  const gone = rows.filter((r) => r.block);
  return (
    <div className="cr">
      <header className="cr-head">
        <h1>{t('Carrito')}</h1>
        <p className="muted">{rows.length ? tn(rows.length, '{n} anuncio apartado', '{n} anuncios apartados') : t('Aquí se guardan los anuncios que apartas en el mercado.')}</p>
      </header>
      {!rows.length ? (
        <section className="cr-empty">
          <p><strong>{t('Tu carrito está vacío.')}</strong></p>
          <p>{t('Pulsa el carrito de cualquier anuncio del mercado para apartarlo y comprarlo junto con otros.')}</p>
          <Link href="/mercado" className="btn">{t('Ir al mercado')}</Link>
        </section>
      ) : (
        <div className="cr-grid">
          <div className="cr-main">
            {ok.length > 0 ? <CartGroups rows={ok} next="/carrito" /> : <p className="flash err">{t('Ninguno de tus anuncios apartados se puede comprar ahora.')}</p>}
            {gone.length > 0 && (
              <section className="cr-gone">
                <h2>{t('Ya no disponibles')}</h2>
                <p className="muted small">{t('No entran en la caja. Si el vendedor cancela una reserva, vuelven a estar a la venta.')}</p>
                <CartGroups rows={gone} next="/carrito" />
              </section>
            )}
          </div>
          <aside className="cr-sum" aria-label={t('Resumen')}>
            <h2>{t('Resumen')}</h2>
            <dl>
              <div><dt>{tn(ok.length, '{n} coche', '{n} coches')} · {tn(bySeller(ok).length, '{n} vendedor', '{n} vendedores')}</dt><dd>{money(total(ok))}</dd></div>
              <div><dt>{t('Envío')}</dt><dd className="muted">{money(postage(ok))}</dd></div>
              <div className="cr-total"><dt>{t('Total')}</dt><dd>{money(payable(ok))}</dd></div>
            </dl>
            {ok.length > 0
              ? <Link href="/carrito/caja" className="btn fc-go">{t('Pasar por caja')}</Link>
              : <span className="btn fc-go" aria-disabled="true">{t('Pasar por caja')}</span>}
            <DemoNote />
            <Link href="/mercado" className="cr-back">{t('Seguir comprando')}</Link>
          </aside>
        </div>
      )}
    </div>
  );
}
