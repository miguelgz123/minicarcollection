import { availableListing } from '@/lib/orders.mjs';
import { UserAvatar } from '@/components/commerce/SellerSettings';
import { commerceFor } from '@/lib/commerce';
import { countryName } from '@/lib/countries';
import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listingPhotoProps } from '@/lib/portada';
import { CarImage } from '@/components/CarImage';
import { ShopCard } from '@/components/ShopCard';
import { Flash, Stars, TierBadge } from '@/components/ui';
import { get } from '@/lib/db';
import { scores } from '@/lib/deals';
import { contactEmail } from '@/lib/legal';
import { isAdmin } from '@/lib/moderation';
import { getListing, listingPhoto, listings, marks, salesOf, seriesUrl } from '@/lib/queries';
import { carUrl } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { cancelListing, startDeal } from '@/app/actions';
import { ConfirmButton, SubmitButton } from '@/components/client';
import { CartButton } from '@/components/Carrito';
import { db } from '@/lib/db';
import { cartBlock, cartIds } from '@/lib/carrito.mjs';
import { i18n } from '@/lib/i18n';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const l = getListing(Number((await params).id));
  const { t } = await i18n();
  return { title: l ? t('{name} en venta', { name: l.name }) : t('Anuncio no encontrado') };
}

export default async function Anuncio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const l = getListing(Number((await params).id));
  if (!l) notFound();
  const { t, money, date,locale } = await i18n();
  const user = await currentUser();
  const mine = user?.id === l.seller_id;
  const score = scores([l.seller_id])[l.seller_id];
  // Si ya hay un trato abierto con este comprador, se le lleva a él en vez de abrir otro.
  const myDeal = user && !mine
    ? get<{ id: number; status: string }>(`SELECT id, status FROM deals WHERE listing_id = ? AND buyer_id = ? AND status NOT IN ('cancelled','declined') ORDER BY id DESC`, l.id, user.id)
    : undefined;
  const hidden = !!get('SELECT 1 FROM users WHERE id=? AND (suspended=1 OR deleted_at IS NOT NULL)',l.seller_id);
  const shown = (!hidden && ['active', 'reserved', 'sold'].includes(l.status)) || mine || isAdmin(user);
  const removed = get<{ removed_reason: string | null }>('SELECT removed_reason FROM listings WHERE id = ?', l.id);
  // Para seguir mirando: el mismo coche con otros vendedores y el resto de anuncios de este.
  const same = listings({ where: `${availableListing()} AND l.car_id = ? AND l.id <> ?`, params: [l.car_id, l.id], order: 'l.price ASC', limit: 5 });
  const more = listings({ where: `${availableListing()} AND l.seller_id = ? AND l.id <> ?`, params: [l.seller_id, l.id], limit: 4 });
  const rep = scores(same.map((x) => x.seller_id));
  const sales = salesOf(l.car_id, l.packaging);
  const last = sales.points.at(-1);
  const m = marks(user?.id, [l.car_id, ...more.map((x) => x.car_id)]);
  // Comprar o apartar: anuncio activo, no tuyo y sin un trato ya reservado (uno solo «interesado» se convierte en pedido).
  const {m:shop,mode} = commerceFor(l.seller_id);
  const available=!!get(`SELECT 1 FROM listings l WHERE l.id=? AND ${availableListing()}`,l.id);
  const blocked=available && user && !mine?cartBlock(db,user.id,l.id):null;
  const canBuy = available && !blocked && !mine && (!myDeal || myDeal.status === 'open');
  // Contactar abre el chat del trato; si ya lo hay, el botón de arriba lleva a él.
  const canTalk = available && !blocked && !mine && !myDeal;
  const inCart = user ? cartIds(db, user.id) : new Set<number>();
  const pending = mine ? get<{ n: number }>(`SELECT COUNT(*) n FROM deals WHERE listing_id = ? AND status NOT IN ('cancelled','declined','received')`, l.id)!.n : 0;
  return (
    <div className="ficha fc">
      <p className="crumbs"><Link href="/mercado">{t('Mercado')}</Link> › <Link href={carUrl(l.car_id)}>{l.name}</Link> › {t('Anuncio #{id}', { id: l.id })}</p>
      <Flash error={flat(await searchParams).error} />
      <div className="fc-grid">
        <div className="fc-see">
          <div className="fc-stage detail-img">
            {l.photo && shown
              ? <img src={listingPhoto(l.id, l.photo)} alt={t('Foto del vendedor: {name}', { name: l.name })} className="real" />
              : <><CarImage {...listingPhotoProps(l.car_id,l.packaging,l.image_url)} alt={l.name} color={l.color} width={1100} eager /><p className="an-cap">{t('Foto del catálogo, no de esta unidad')}</p></>}
            <TierBadge tier={l.tier} />
          </div>
        </div>

        <aside className="fc-buy">
          <p className="fc-kind">{l.series ? <Link href={seriesUrl({ series: l.series, year: l.year })}>{[l.series, l.year].filter(Boolean).join(' · ')}</Link> : l.year}</p>
          <h1>{l.name}</h1>
          <p className="fc-sub">{l.color}</p>
          <dl className="an-state">
            <div><dt>{t('Estado')}</dt><dd>{t(l.condition)}</dd></div>
            <div><dt>{t('Formato')}</dt><dd>{t(l.packaging)}</dd></div>
            {l.card_condition && <div><dt>{t('Estado del cartón')}</dt><dd>{t(l.card_condition)}</dd></div>}
            <div><dt>{t('Anuncio')}</dt><dd>{l.is_lot ? t('Lote de varios coches') : t('Pieza suelta')}</dd></div>
            <div><dt>{t('Vendedor')}</dt><dd>{l.seller_type === 'tienda' ? t('Tienda (profesional)') : t('Particular')}</dd></div>
          </dl>
          <p className="fc-price"><span>{t('Precio')}</span><strong>{money(l.price)}</strong></p>

          {l.status==='active' && <dl className="mc-totals mc-sale">
            {l.base_cents!=null && <div><dt>{t('Comisión de compra incluida')}</dt><dd>{money((Math.round(l.price*100)-l.base_cents)/100)}</dd></div>}
            <div><dt>{t('Envío')} · {l.domestic?t('Solo {country}',{country:countryName(l.domestic,locale)}):t('Internacional')}</dt><dd>{money(l.shipping/100)}</dd></div>
            {shop && <div><dt>{t('Preparación')}</dt><dd>{t('Hasta {n} días',{n:shop.dispatch_days})}</dd></div>}
            <div className="mc-total"><dt>{t('Total con envío')}</dt><dd>{money(l.price+l.shipping/100)}</dd></div>
          </dl>}
          {l.status==='active' && !available && <p className="mc-notice">{t('El vendedor aún no tiene el cobro disponible.')}</p>}
          {blocked && <p className="mc-notice">{t('No puedes abrir otro trato por este anuncio.')}</p>}
          {l.status === 'sold' && mine && removed?.removed_reason && <p className="flash err" role="note">{t('Un moderador ha retirado el texto y la foto de este anuncio.')} {t('Motivo: {reason}', { reason: removed.removed_reason })} {t('Si no estás de acuerdo, escribe a {email}.', { email: contactEmail() })}</p>}
          {l.status === 'reserved' && <p className="flash ok">{t('Reservado: hay un trato en curso por este coche.')}</p>}
          {myDeal && <p><Link href={`/tratos/${myDeal.id}`} className="btn">{t('Ir a mi trato con @{seller}', { seller: l.seller })}</Link></p>}
          {mine && pending > 0 && <p><Link href="/tratos" className="btn">{pending === 1 ? t('Ver el trato abierto') : t('Ver los {n} tratos abiertos', { n: pending })}</Link></p>}
          {l.status === 'sold' && <p className="flash ok">{t('Vendido el {date}.', { date: date(l.sold_at) })}</p>}
          {l.status === 'cancelled' && <p className="flash err">{t('Este anuncio se ha retirado.')}</p>}
          {l.status === 'removed' && (
            <p className="flash err">
              {t('Este anuncio ha sido retirado por moderación.')}
              {mine && <> {t('Motivo: {reason}', { reason: removed?.removed_reason ?? '—' })} {t('Si no estás de acuerdo, escribe a {email}.', { email: contactEmail() })}</>}
            </p>
          )}
          {canBuy && (
            <div className="an-buy" id="comprar">
              <Link href={`/carrito/caja?l=${l.id}`} className="btn fc-go">{t('Comprar')}</Link>
              <CartButton listing={l.id} name={l.name} on={inCart.has(l.id)} />
              <p className="fc-note">{mode==='sandbox'?t('Simulación local. No se mueve dinero.'):t('Revisa el importe y el destino antes de pagar al vendedor.')}</p>
            </div>
          )}
          {canTalk && (
            <form action={startDeal} className="an-form" id="contactar">
              <input type="hidden" name="listing" value={l.id} />
              <label>{t('Mensaje para @{seller} (opcional)', { seller: l.seller })}
                <textarea name="message" rows={1} maxLength={1000} placeholder={t('Hola, me interesa. ¿Haces envío a…?')} />
              </label>
              <SubmitButton className="btn ghost" pendingText={t('Abriendo…')}>{t('Contactar con el vendedor')}</SubmitButton>
              <p className="fc-note">{t('Abre la conversación con el vendedor. No compromete a nada hasta que acordéis el pago.')}</p>
            </form>
          )}
          {l.status === 'active' && mine && (
            <form action={cancelListing}>
              <input type="hidden" name="id" value={l.id} />
              <p className="muted">{t('Este anuncio es tuyo.')}</p>
              {!pending && <p><Link className="btn" href={'/vender?editar='+l.id}>{t('Editar anuncio')}</Link></p>}
              <ConfirmButton className="btn ghost" danger title={t('¿Retirar este anuncio?')} confirmLabel={t('Sí, retirar')}
                body={<p>{t('Dejará de verse en el mercado. El coche sigue en tu garaje y puedes volver a anunciarlo cuando quieras.')}</p>}>
                {t('Retirar mi anuncio')}
              </ConfirmButton>
            </form>
          )}

          {last && sales.avg != null && (
            <dl className="fc-figs">
              <div><dt>{t('Última venta')}</dt><dd>{money(last.price)}</dd></div>
              <div><dt>{t('Venta media')}</dt><dd>{money(sales.avg)}</dd></div>
              <div><dt>{t('Ventas ({format})', { format: t(l.packaging).toLowerCase() })}</dt><dd>{sales.n}</dd></div>
            </dl>
          )}
          <p className="an-links">
            <Link href={carUrl(l.car_id)}>{t('Ver la ficha del coche y sus vendedores →')}</Link>
            {!mine && <Link href={`/denunciar?tipo=listing&id=${l.id}`} className="report-link">{t('Denunciar este anuncio')}</Link>}
          </p>
        </aside>

        <div className="fc-rest">
          <section>
            <header className="sec-head"><h2>{t('Quién lo vende')}</h2></header>
            <div className="an-who">
              <UserAvatar user={{id:l.seller_id,username:l.seller}}/>
              <div>
                <strong><Link href={`/u/${encodeURIComponent(l.seller)}`}>@{l.seller}</Link></strong>
                <Stars score={score} />
                <span className="muted small">{[shop?.shop_name,countryName(shop?.country,locale),l.seller_location].filter(Boolean).join(' · ') || t('Ubicación sin indicar')} · {t('publicado el {date}', { date: date(l.created_at) })}</span>
              </div>
              <Link href={`/u/${encodeURIComponent(l.seller)}`} className="btn sm ghost">{t('Ver su perfil')}</Link>
              {l.description && shown && !hidden && <blockquote>{l.description}</blockquote>}
            </div>
          </section>

          {canBuy && (
            <section>
              <header className="sec-head"><h2>{t('Cómo va la compra')}</h2></header>
              <ol className="an-steps">
                <li><b>{t('Lo pides')}</b>{t('Con «Comprar» o desde el carrito queda reservado y se abre el trato. Antes puedes preguntar lo que quieras.')}</li>
                <li><b>{t('Pagas')}</b>{t('Stripe procesa el pago en la cuenta del vendedor.')}</li>
                <li><b>{t('Te lo envía')}</b>{t('Lo marca como enviado y lo ves en el trato.')}</li>
                <li><b>{t('Lo recibes')}</b>{t('Entra en tu garaje y os valoráis.')}</li>
              </ol>
            </section>
          )}

          {same.length > 0 && (
            <section>
              <header className="sec-head">
                <h2>{t('El mismo coche, otros vendedores')}</h2>
                <Link href={carUrl(l.car_id)} className="link-arrow">{t('Ver la ficha')}</Link>
              </header>
              <ul className="offers">
                {same.map((x) => (
                  <li key={x.id} className="offer">
                    <Link href={`/anuncio/${x.id}`} className="offer-photo" aria-label={t('Ver el anuncio de @{seller}', { seller: x.seller })}>
                      {x.photo
                        ? <img src={listingPhoto(x.id, x.photo)} alt={t('Foto del vendedor: {name}', { name: x.name })} loading="lazy" />
                        : <span className="no-photo">{t('Sin foto')}<br />{t('del vendedor')}</span>}
                    </Link>
                    <div className="offer-seller"><strong><Link href={`/u/${encodeURIComponent(x.seller)}`}>@{x.seller}</Link></strong><Stars score={rep[x.seller_id]} /></div>
                    <div className="offer-item"><p><strong>{t(x.condition)}</strong> · {t(x.packaging)}</p><p /></div>
                    <div className="offer-buy"><strong className="offer-price">{money(x.price)}</strong><Link href={`/anuncio/${x.id}`} className="btn sm ghost">{t('Ver')}</Link>
                      {x.seller_id !== user?.id && <CartButton listing={x.id} name={x.name} on={inCart.has(x.id)} compact />}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {more.length > 0 && (
            <section>
              <header className="sec-head"><h2>{t('Más anuncios de @{seller}', { seller: l.seller })}</h2></header>
              <div className="an-more">
                {more.map((x) => (
                  <ShopCard key={x.id} c={{ ...x, id: x.car_id, low: x.price, sellers: 1, last: null }} exact wished={!!m.wished[x.car_id]}
                    href={`/anuncio/${x.id}`} photo={x.photo ? listingPhoto(x.id, x.photo) : undefined} packaging={x.packaging} foot={`${t(x.condition)} · ${t(x.packaging)}`}
                    buy={mine ? null : { listing: x.id, inCart: inCart.has(x.id) }} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
      {canBuy && (
        <div className="fc-bar">
          <span><small>{t(l.condition)} · {t(l.packaging)}</small><strong>{money(l.price)}</strong></span>
          <Link href={`/carrito/caja?l=${l.id}`} className="btn">{t('Comprar')}</Link>
        </div>
      )}
    </div>
  );
}
