import { availableListing } from '@/lib/orders.mjs';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { modelPhotos } from '@/lib/portada';
import { FotosFicha } from '@/components/FotosFicha';
import { PrecioRef } from '@/components/PrecioRef';
import { preciosDe, rangosFicha } from '@/lib/precios';
import { offerFilters, sellerClause } from '@/lib/market';
import { countryName } from '@/lib/countries';
import { MorePages, PriceChart, Stars, TierBadge } from '@/components/ui';
import { scores } from '@/lib/deals';
import { flat, decode } from '@/lib/safe';
import { listsForCar } from '@/lib/social';
import { addToList } from '@/app/social-actions';
import { ebayAffiliate, ebayUrl } from '@/lib/ebay';
import { SITE } from '@/lib/site';
import { SubmitButton, WishButton } from '@/components/client';
import { CartButton } from '@/components/Carrito';
import { IcoChat } from '@/components/estilos/iconos';
import { cartIds } from '@/lib/carrito.mjs';
import { all, db } from '@/lib/db';
import { getCar, listingPhoto, listings, marks, salesOf, seriesContext, seriesUrl, type Car } from '@/lib/queries';
import { CONDITIONS, KIND_LABEL, PACKAGINGS, carUrl } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { addToGarage } from '@/app/actions';
import { i18n } from '@/lib/i18n';
import { fichaDenunciaHref } from '@/lib/moderation';
import { MARCA_POR_DEFECTO, slugDeMarca, wikiDeUrl } from '@/lib/marcas.mjs';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; orden?: string; lista?: string; formato?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const car = getCar(decode((await params).id));
  const { t } = await i18n();
  return { title: car ? [car.name, car.year].filter(Boolean).join(' ') : t('Coche no encontrado') };
}

// Página de compra: a la izquierda el coche, quién lo vende y su historial; a la derecha, siempre a la vista, el precio y el botón.
// Elegir formato (suelto o blíster) cambia a la vez el precio, los vendedores y las ventas.
export default async function CarPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = flat(await searchParams);
  const car = getCar(decode(id));
  if (!car) notFound();
  const user = await currentUser();
  const { t, tn, money, date, locale } = await i18n();
  const offers=offerFilters(sp);
  const {where,params:values}=sellerClause(offers);
  const orderByTotal=sp.orden==='entregado';
  const bestOrder=orderByTotal?'ROUND(l.price*100)+l.shipping,l.price,l.id':'l.price,l.shipping,l.id';
  const order = sp.orden === 'recientes' ? 'l.created_at DESC' : bestOrder;
  const criteria=(format?:string)=>({
    where:where+' AND l.car_id=?'+(format?' AND l.packaging=?':''),
    params:[...values,car.id,...(format?[format]:[])],
  });
  const counts=all<{packaging:string;n:number}>(`SELECT l.packaging,COUNT(*) n FROM listings l
    JOIN users u ON u.id=l.seller_id WHERE ${where} AND l.car_id=? GROUP BY l.packaging`,...values,car.id);
  const fmt=PACKAGINGS.find(p=>p===sp.formato && counts.some(row=>row.packaging===p));
  const offerCount=counts.reduce((sum,row)=>sum+(!fmt || fmt===row.packaging?row.n:0),0);
  const pages=Math.max(1,Math.ceil(offerCount/30));
  const page=Math.min(pages,Math.max(1,parseInt(sp.pag??'',10)||1));
  const forSale=listings({...criteria(fmt),order,limit:30,offset:(page-1)*30});
  const lowest=(format?:string)=>listings({...criteria(format),order:`l.seller_id=${user?.id??0},${bestOrder}`,limit:1})[0];
  const featured=offerCount?lowest(fmt):undefined;
  const buy=featured?.seller_id===user?.id?undefined:featured;
  const finalPrice=(l:typeof forSale[number])=>l.price+(orderByTotal?l.shipping/100:0);
  const myLists = user ? listsForCar(user.id, car.id) : [];
  const inLists = myLists.filter((l) => l.has).length;
  const ebay = ebayUrl(car, locale);
  const ebayNote = ebayAffiliate()
    ? t('Enlace de afiliado: sales de {site} y, si compras allí, podemos recibir una comisión sin coste para ti.', { site: SITE.name })
    : t('Enlace externo: sales de {site}. Lo que compres allí queda fuera de nuestros tratos.', { site: SITE.name });
  const rep = scores(forSale.map((l) => l.seller_id));
  const cheapest=featured ? finalPrice(featured):null;
  const inCart = user ? cartIds(db, user.id) : new Set<number>();
  const sold = listings({ where: `l.status = 'sold' AND l.car_id = ?${fmt ? ' AND l.packaging = ?' : ''}`, params: fmt ? [car.id, fmt] : [car.id], order: 'l.sold_at DESC', limit: 8 });
  const sales = salesOf(car.id, fmt);
  // Precio de referencia: la fuente propia y la de eBay por separado (eBay solo con el interruptor encendido).
  const ref = await preciosDe(car, { packaging: fmt });
  // Mínimo y máximo con su periodo: propio de 90 días e histórico de 30 días de eBay (este, solo con su interruptor).
  const rangos = rangosFicha(car, { packaging: fmt });
  // Las demás versiones del modelo; primero las que se pueden comprar.
  const others = car.casting ? all<Car>(
    `SELECT * FROM cars c WHERE casting = ? AND maker = ? AND id != ?
     ORDER BY EXISTS (SELECT 1 FROM listings l WHERE l.car_id = c.id AND ${availableListing()}) DESC, (image_url IS NULL), year DESC LIMIT 14`,
    car.casting, car.maker, car.id,
  ) : [];
  const m = marks(user?.id, [car.id, ...others.map((c) => c.id)]);
  const ctx = seriesContext(user?.id, car);
  const owned = m.owned[car.id] ?? 0;
  const hasFilters=Object.values(offers).some(Boolean);
  const url = (q: { formato?: string; orden?: string; pag?: number }, hash = '') => {
    const query=new URLSearchParams();
    for(const [k,v] of Object.entries({...offers,...q})) if(v!=null) query.set(k,String(v));
    const qs=query.toString();
    return `${carUrl(car.id)}${qs ? `?${qs}` : ''}${hash}`;
  };
  const orden = sp.orden === 'recientes' ? 'recientes' : orderByTotal?'entregado':undefined;
  const sell = `/vender?coche=${encodeURIComponent(car.id)}`;
  // Fabricante del juguete (Hot Wheels, Matchbox…): su página y el enlace al modelo dentro de esa marca.
  const fab = slugDeMarca(car.maker);
  const modelHref = `/descubrir?casting=${encodeURIComponent(car.casting ?? '')}${fab ? `&fab=${fab}` : ''}`;
  const wiki = wikiDeUrl(car.source_url);
  // Fotos de la ficha (car_photos): en su blíster y fuera, cada una con su crédito. Sin ellas, la imagen de siempre.
  const fotos=modelPhotos(car);
  const conCredito = fotos.some((f) => f.page_url);
  // Denuncia de fichas de usuario: no a sí mismo (reportTarget no lo admite).
  const denunciaHref = car.added_by != null && !car.source_url && car.added_by !== user?.id ? fichaDenunciaHref(car.id) : undefined;
  // Las etiquetas se quedan en español aquí y se traducen al pintarlas.
  const specs: [string, string | null | number][] = [
    ['Fabricante', car.maker], ['Escala', car.scale],
    ['Clase', car.kind !== 'car' && KIND_LABEL[car.kind] ? t(KIND_LABEL[car.kind]) : null], ['Marca del coche', car.brand], ['Año', car.year], ['Serie', car.series],
    ['Nº en la serie', car.series_number], ['Nº de colección', car.collector_number],
    [car.maker === MARCA_POR_DEFECTO ? 'Toy #' : 'Referencia', car.toy_number ?? car.maker_ref],
    ['Color', car.color], ['Decoración', car.tampo], ['Base', car.base_color], ['Cristales', car.window_color],
    ['Interior', car.interior_color], ['Ruedas', car.wheel_type], ['Fabricado en', car.country], ['Notas', car.notes],
  ];

  return (
    <div className="ficha fc">
      <p className="crumbs">
        <Link href="/descubrir">{t('Descubrir')}</Link>
        {fab && <> › <Link href={`/descubrir?fab=${fab}`}>{car.maker}</Link></>}
        {car.brand && <> › <Link href={`/descubrir?marca=${encodeURIComponent(car.brand)}`}>{car.brand}</Link></>}
        {car.casting && <> › <Link href={modelHref}>{car.casting}</Link></>}
      </p>

      <div className="fc-grid">
        <div className="fc-see">
          <FotosFicha fotos={fotos} alt={car.name} color={car.color} width={1100} eager stageClass="fc-stage detail-img">
            {car.year && <span className="fc-year" aria-hidden="true">{car.year}</span>}
            <TierBadge tier={car.tier} />
          </FotosFicha>
          {others.length > 0 && (
            <nav className="fc-vers" aria-label={t('Otras versiones de {casting}', { casting: car.casting })}>
              {others.map((c) => (
                <Link key={c.id} href={carUrl(c.id)} title={[c.name, c.year, c.color].filter(Boolean).join(' · ')}>
                  <span className="mk-th"><CarImage src={c.image_url} alt={[c.name, c.color].filter(Boolean).join(', ')} color={c.color} width={240} /></span>
                  <small>{c.year ?? '—'}</small>
                  <b>{m.offers[c.id] ? money(m.offers[c.id].from) : ' '}</b>
                </Link>
              ))}
              <Link href={modelHref} className="fc-all">{t('Ver todas')}</Link>
            </nav>
          )}
        </div>

        <aside className="fc-buy">
          <p className="fc-kind">
            {car.series ? <Link href={seriesUrl({ series: car.series, year: car.year })}>{[car.series, car.year].filter(Boolean).join(' · ')}</Link> : [car.brand, car.year].filter(Boolean).join(' · ') || car.maker}
          </p>
          <h1>{car.name}</h1>
          <p className="fc-sub">{[car.color, car.toy_number].filter(Boolean).join(' · ')}</p>

          {hasFilters && <p className="fc-note">
            {offers.destino?t('Envío a {country}',{country:countryName(offers.destino,locale)}):t('Filtros del mercado')} · <Link href={carUrl(car.id)}>{t('Ver todas las ofertas')}</Link>
          </p>}
          {offerCount > 0 && (
            <nav className="fc-fmt" aria-label={t('Formato')}>
              {[undefined, ...PACKAGINGS].map((p) => {
                const low = p===fmt?featured:lowest(p);
                const inner = <><span>{p ? t(p) : t('Cualquiera')}</span><b>{low ? money(finalPrice(low)) : '—'}</b></>;
                return low
                  ? <Link key={p ?? ''} href={url({ formato: p, orden })} scroll={false} replace aria-current={p === fmt ? 'true' : undefined}>{inner}</Link>
                  : <span key={p ?? ''} className="off">{inner}</span>;
              })}
            </nav>
          )}

          <p className="fc-price">
            {cheapest != null
              ? <><span>{orderByTotal?t('Precio con envío'):offerCount > 1 ? t('Desde') : t('Precio')}</span><strong>{money(cheapest)}</strong></>
              : <><span>{t('A la venta')}</span><strong className="none">{hasFilters?t('Sin ofertas'):t('Nadie lo vende')}</strong></>}
          </p>
          {buy ? (
            <>
              <Link href={`/carrito/caja?l=${buy.id}`} className="btn fc-go">{t('Comprar por {price}', { price: money(finalPrice(buy)) })}</Link>
              <CartButton listing={buy.id} name={car.name} on={inCart.has(buy.id)} />
              <p className="fc-note">{t('De @{seller}', { seller: buy.seller })} · {t(buy.condition)} · {t(buy.packaging)}. {buy.shipping?t('{price} con envío',{price:money(buy.price+buy.shipping/100)}):t('Envío gratis')}. {t('Revisa el importe y el destino antes de pagar al vendedor.')}</p>
            </>
          ) : forSale.length > 0 ? (
            <Link href={`/anuncio/${forSale[0].id}`} className="btn fc-go">{t('Tu anuncio')}</Link>
          ) : (
            <Link href={sell} className="btn fc-go">{t('Vender el mío')}</Link>
          )}

          <div className="fc-acts">
            {(buy || forSale.length > 0) && <Link className="btn ghost" href={sell}>{t('Vender el mío')}</Link>}
            {owned === 0 && <WishButton carId={car.id} name={car.name} on={!!m.wished[car.id]} label />}
            <form action={addToGarage}>
              <input type="hidden" name="car_id" value={car.id} />
              <input type="hidden" name="condition" value="Como nuevo" />
              <input type="hidden" name="packaging" value="Suelto" />
              <SubmitButton className="btn ghost" pendingText={t('Añadiendo…')}>{owned > 0 ? t('+ Tengo otro') : t('+ Lo tengo')}</SubmitButton>
            </form>
          </div>

          {owned > 0 && (
            <p className="flash ok" role="status">
              {sp.ok === 'add' ? `${t('✓ Añadido.')} ` : ''}{t('Tienes {n} en tu garaje.', { n: owned })} <Link href="/garaje">{t('Ver mi garaje →')}</Link>
            </p>
          )}

          <PrecioRef propio={ref.propio} ebay={ref.ebay} propio90={rangos.propio90} historico={rangos.historico} />
          {sales.n > 0 && (
            <dl className="fc-figs">
              <div><dt>{t('Última venta')}</dt><dd>{sold[0] ? money(sold[0].price) : '—'}</dd></div>
              <div><dt>{t('Ventas')}</dt><dd>{sales.n}</dd></div>
            </dl>
          )}

          <details className="ficha-more" id="listas" open={!!sp.lista}>
            <summary>{t('Guardar en una lista')}{inLists > 0 && <span className="count">{inLists}</span>}</summary>
            {sp.lista && (
              <p className={`flash ${sp.lista === 'ok' ? 'ok' : 'err'}`} role="status">
                {t(({ ok: 'Guardado en la lista.', elige: 'Elige una lista o escribe el nombre de una nueva.', limite: 'Has llegado al máximo de listas.', llena: 'Esa lista está llena.' } as Record<string, string>)[sp.lista] ?? 'No se pudo completar la operación.')}
              </p>
            )}
            {myLists.filter((l) => l.has).length > 0 && (
              <p className="small muted">{t('Ya está en:')} {myLists.filter((l) => l.has).map((l, i) => <span key={l.id}>{i > 0 && ', '}<Link href={`/lista/${l.id}`}>{l.name}</Link></span>)}</p>
            )}
            <form action={addToList} className="form-grid">
              <input type="hidden" name="car_id" value={car.id} />
              {myLists.some((l) => !l.has) && (
                <label>{t('Lista')}
                  <select name="list" defaultValue="">
                    <option value="">{t('Elige una lista')}</option>
                    {myLists.filter((l) => !l.has).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                  </select>
                </label>
              )}
              <label>{t('O crea una nueva')}<input name="new" maxLength={60} placeholder={t('Nombre de la lista nueva')} /></label>
              <div className="form-end"><SubmitButton className="btn ghost" pendingText={t('Guardando…')}>{t('Guardar en la lista')}</SubmitButton></div>
            </form>
          </details>
          <details className="ficha-more">
            <summary>{t('Añadirlo al garaje con más detalle')}</summary>
            <form action={addToGarage} className="form-grid">
              <input type="hidden" name="car_id" value={car.id} />
              <label>{t('Estado')}<select name="condition" defaultValue="Como nuevo">{CONDITIONS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
              <label>{t('Formato')}<select name="packaging">{PACKAGINGS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
              <label>{t('Unidades')}<input name="qty" type="number" min="1" max="99" defaultValue="1" /></label>
              <SubmitButton className="btn ghost" pendingText={t('Añadiendo…')}>{t('Añadir al garaje')}</SubmitButton>
            </form>
            {!user && <p className="muted small">{t('Te pediremos entrar o crear tu garaje; es un momento.')}</p>}
          </details>
        </aside>

        <div className="fc-rest">
          <section>
            <header className="sec-head"><h2>{t('Ficha técnica')}</h2></header>
            <dl className="specs fc-specs">
              {specs.filter(([, v]) => v != null && v !== '').map(([k, v]) => (
                <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>
              ))}
            </dl>
            {ctx && car.series && (
              <p className="series-ctx">
                <Link href={seriesUrl({ series: car.series, year: car.year })} className="link-arrow">
                  {tn(ctx.total, 'Serie de {n} versión', 'Serie de {n} versiones')}{user ? ` · ${t('tienes {n}', { n: ctx.have })}` : ''}
                </Link>
              </p>
            )}
            <p className="small muted fc-src">
              {car.source_url && <span>{t(conCredito ? 'Datos:' : 'Datos y foto:')} <a href={car.source_url} target="_blank" rel="noreferrer">{wiki ?? t('la fuente')}</a>{car.licence ? t(', licencia {licence}.', { licence: car.licence }) : '.'}</span>}
              {car.added_by != null && !car.source_url && <span>{t('Ficha añadida por un coleccionista, sin foto de catálogo.')}</span>}
              {denunciaHref && <Link href={denunciaHref} className="report-link">{t('Denunciar esta ficha')}</Link>}
              <Link href={`/sugerir?coche=${encodeURIComponent(car.id)}`} className="report-link">{t('¿Falta una versión o hay un dato mal? Avísanos')}</Link>
            </p>
          </section>

          <section id="vendedores">
            <header className="sec-head">
              <h2>{t('Vendedores')} <span className="h-count">{offerCount}</span></h2>
              {offerCount > 1 && (
                <p className="sortbar plain">
                  <span>{t('Ordenar:')}</span>
                  <Link href={url({ formato: fmt }, '#vendedores')} scroll={false} className={!orden ? 'on' : ''}>{t('Precio')}</Link>
                  <Link href={url({ formato: fmt, orden: 'entregado' }, '#vendedores')} scroll={false} className={orderByTotal ? 'on' : ''}>{t('Precio con envío')}</Link>
                  <Link href={url({ formato: fmt, orden: 'recientes' }, '#vendedores')} scroll={false} className={orden==='recientes' ? 'on' : ''}>{t('Recientes')}</Link>
                </p>
              )}
            </header>
            {forSale.length === 0 ? (
          <div className="empty">
            <p><strong>{hasFilters?t('No hay anuncios con esos filtros.'):t('Nadie vende este coche ahora mismo.')}</strong></p>
            <p>{t('Guárdalo en tu lista de deseos para tenerlo localizado, o sé el primero en ofrecerlo.')}</p>
            <p className="row center">
              <a href={ebay} target="_blank" rel="sponsored nofollow noopener" className="btn ghost">{t('Buscar este coche en eBay')} <span aria-hidden="true">↗</span></a>
            </p>
            <p className="small ebay-note">{ebayNote}</p>
          </div>
            ) : (
          <ul className="offers">
            {forSale.map((l) => (
              <li key={l.id} className={l.id === featured?.id ? 'offer best' : 'offer'}>
                <Link href={`/anuncio/${l.id}`} className="offer-photo" aria-label={t('Ver el anuncio de @{seller}', { seller: l.seller })}>
                  {l.photo
                    ? <img src={listingPhoto(l.id, l.photo)} alt={t('Foto del vendedor: {name}', { name: l.name })} loading="lazy" />
                    : <span className="no-photo">{t('Sin foto')}<br />{t('del vendedor')}</span>}
                </Link>
                <div className="offer-seller">
                  <strong><Link href={`/u/${encodeURIComponent(l.seller)}`}>@{l.seller}</Link></strong>
                  <span className="muted small">{[l.seller_location,countryName(l.seller_country,locale)].filter(Boolean).join(' · ') || t('Ubicación sin indicar')}</span>
                  <Stars score={rep[l.seller_id]} />
                </div>
                <div className="offer-item">
                  <p><strong>{t(l.condition)}</strong> · {t(l.packaging)}{l.card_condition && <> · {t(l.card_condition)}</>}</p>
                  <p className="small muted">{l.domestic?t('Solo envíos a {country}',{country:countryName(l.domestic,locale)}):t('Envío internacional')}</p>
                  {l.description && <p className="muted small offer-desc">{l.description}</p>}
                  <p className="muted small">{t('Publicado el {date}', { date: date(l.created_at) })}</p>
                </div>
                <div className="offer-buy">
                  <strong className="offer-price">{money(l.price)}</strong>
                  <span className="small muted">{l.shipping?t('{price} con envío',{price:money(l.price+l.shipping/100)}):t('Envío gratis')}</span>
                  {l.id===buy?.id && offerCount > 1 && <span className="offer-tag">{t('El más barato')}</span>}
                  {user?.id === l.seller_id
                    ? <Link href={`/anuncio/${l.id}`} className="btn sm ghost">{t('Tu anuncio')}</Link>
                    : <span className="offer-acts">
                      <Link href={`/carrito/caja?l=${l.id}`} className="btn sm" aria-label={t('Comprar a @{seller} por {price}', { seller: l.seller, price: money(l.price) })}>{t('Comprar')}</Link>
                      <CartButton listing={l.id} name={car.name} on={inCart.has(l.id)} compact />
                      <Link href={`/anuncio/${l.id}#contactar`} className="cart-ico" aria-label={t('Contactar con @{seller}', { seller: l.seller })} title={t('Contactar con el vendedor')}><IcoChat /></Link>
                    </span>}
                </div>
              </li>
            ))}
          </ul>
            )}
        <MorePages page={page} pages={pages} href={pag=>url({formato:fmt,orden,pag},'#vendedores')}/>
        {forSale.length > 0 && (
          <p className="ebay-line small muted">
            {t('¿No te encaja ninguno?')} <a href={ebay} target="_blank" rel="sponsored nofollow noopener" className="ebay-link">{t('Buscar este coche en eBay')} <span aria-hidden="true">↗</span></a> · {ebayNote}
          </p>
        )}
          </section>

          <section>
            <header className="sec-head"><h2>{t('Historial de ventas')}{fmt && <span className="h-count">{t(fmt)}</span>}</h2><Link href={`${carUrl(car.id)}/historial`} prefetch={false}>{t('Ver el historial de ventas →')}</Link></header>
            {sales.points.length >= 2 ? (
              <div className="fc-hist"><PriceChart points={sales.points} height={280} /></div>
            ) : (
              <p className="empty">{t('Todavía no hay ventas suficientes de este coche para dibujar su evolución. El gráfico se construye solo con ventas reales hechas aquí.')}</p>
            )}
            {sold.length > 0 && (
              <ul className="fc-sold">
                {sold.map((l) => <li key={l.id}><span>{date(l.sold_at)}</span><span>{t(l.condition)} · {t(l.packaging)}</span><strong>{money(l.price)}</strong></li>)}
              </ul>
            )}
          </section>
        </div>
      </div>

      {buy && (
        <div className="fc-bar">
          <span><small>{[orderByTotal?t('Con envío'):offerCount > 1 && t('Desde'), fmt && t(fmt)].filter(Boolean).join(' · ') || t('Precio')}</small><strong>{money(finalPrice(buy))}</strong></span>
          <Link href={`/carrito/caja?l=${buy.id}`} className="btn">{t('Comprar')}</Link>
        </div>
      )}
    </div>
  );
}
