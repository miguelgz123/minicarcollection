import { paymentMode } from '@/lib/orders.mjs';
import { countryName } from '@/lib/countries';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { removeFromCart } from '@/app/carrito-actions';
import { bySeller, total, postage, type CartRow } from '@/lib/carrito.mjs';
import { cartWhy } from '@/lib/carrito-why';
import { listingPhoto } from '@/lib/queries';
import { i18n } from '@/lib/i18n';

// Filas del carrito y de la caja, agrupadas por vendedor (cada vendedor envía lo suyo y se acuerda con él).

/** Un anuncio: foto, nombre, estado y formato, precio y «Quitar» (si `next`, vuelve ahí al quitarlo). */
async function Line({ r, next }: { r: CartRow; next?: string }) {
  const { t, money } = await i18n();
  return (
    <li className={`cr-line${r.block ? ' off' : ''}`}>
      <Link href={`/anuncio/${r.id}`} className="cr-img" tabIndex={-1} aria-hidden="true">
        {r.photo ? <img src={listingPhoto(r.id, r.photo)} alt="" loading="lazy" /> : <CarImage src={r.image_url} alt="" color={r.color} width={240} />}
      </Link>
      <div className="cr-what">
        <Link href={`/anuncio/${r.id}`}><strong>{r.name}</strong></Link>
        <span className="muted small">{[r.year, r.series].filter(Boolean).join(' · ')}</span>
        <span className="small">{t(r.condition)} · {t(r.packaging)}</span>
        {r.base_cents!=null && <span className="muted small">{t('Comisión de compra incluida')} · {money((Math.round(r.price * 100) - r.base_cents)/100)}</span>}
        {r.block && <span className="cr-why" role="note">{cartWhy(t, r.block)}</span>}
      </div>
      <strong className="cr-price">{money(r.price)}</strong>
      {next && (
        <form action={removeFromCart} className="cr-del">
          <input type="hidden" name="listing" value={r.id} />
          <input type="hidden" name="next" value={next} />
          <button type="submit" className="cr-x" aria-label={t('Quitar {name} del carrito', { name: r.name })}>{t('Quitar')}</button>
        </form>
      )}
    </li>
  );
}

/** Los anuncios agrupados por vendedor, con su subtotal y la nota del envío. */
export async function CartGroups({ rows, next }: { rows: CartRow[]; next?: string }) {
  const { t, tn, money,locale } = await i18n();
  return (
    <>
      {bySeller(rows).map((g) => (
        <section key={g[0].seller_id} className="cr-group" aria-label={t('Anuncios de @{seller}', { seller: g[0].seller })}>
          <header className="cr-seller">
            <span className="avatar" aria-hidden="true">{g[0].seller[0]?.toUpperCase()}</span>
            <span><Link href={`/u/${encodeURIComponent(g[0].seller)}`}>@{g[0].seller}</Link>
              <small className="muted">{g[0].seller_location ?? t('Ubicación sin indicar')}</small></span>
          </header>
          <ul className="cr-lines">{g.map((r) => <Line key={r.id} r={r} next={next} />)}</ul>
          <dl className="cr-sub">
            <div><dt>{tn(g.length, '{n} coche', '{n} coches')}</dt><dd>{money(total(g))}</dd></div>
            <div><dt>{t('Envío')}</dt><dd className="muted">{money(postage(g))} · {g.some(x=>x.domestic) ? t('Solo {country}', {country:countryName(g.find(x=>x.domestic)?.domestic,locale)}) : t('Internacional')}</dd></div>
          </dl>
        </section>
      ))}
    </>
  );
}

export async function DemoNote() {
  const { t } = await i18n();
  const mode=paymentMode();
  return <p className="cr-demo" role="note">
    {mode==='sandbox' && <b>{t('Simulación local. No se mueve dinero.')} </b>}
    {mode==='test' && <b>{t('Stripe en modo de prueba. Utiliza solo tarjetas de prueba.')} </b>}
    {mode==='disabled' ? t('Las ventas están en pausa hasta que se activen los cobros.') :
      t('Reservar no genera un cargo. Cada vendedor recibe un único pago en euros. Solo se aplica el envío más alto por vendedor.')}
  </p>;
}
