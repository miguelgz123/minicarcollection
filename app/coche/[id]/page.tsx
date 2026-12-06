import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { CarCard, PriceChart, Stars, TierBadge } from '@/components/ui';
import { scores } from '@/lib/deals';
import { flat, decode } from '@/lib/safe';
import { listsForCar } from '@/lib/social';
import { addToList } from '@/app/social-actions';
import { ebayAffiliate, ebayUrl } from '@/lib/ebay';
import { SITE } from '@/lib/site';
import { SubmitButton, WishButton } from '@/components/client';
import { all } from '@/lib/db';
import { getCar, listingPhoto, listings, marks, salesOf, seriesContext, seriesUrl, type Car } from '@/lib/queries';
import { CONDITIONS, KIND_LABEL, PACKAGINGS } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { addToGarage } from '@/app/actions';
import { i18n } from '@/lib/i18n';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; orden?: string; lista?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const car = getCar(decode((await params).id));
  const { t } = await i18n();
  return { title: car ? [car.name, car.year].filter(Boolean).join(' ') : t('Coche no encontrado') };
}

// Ficha al estilo de un mercado de coleccionismo: arriba el coche y su mercado; debajo, quién lo vende.
export default async function CarPage({ params, searchParams }: Props) {
  const { id } = await params;
  const sp = flat(await searchParams);
  const car = getCar(decode(id));
  if (!car) notFound();
  const user = await currentUser();
  const { t, tn, money, date, locale } = await i18n();
  const order = sp.orden === 'recientes' ? 'l.created_at DESC' : 'l.price ASC';
  const forSale = listings({ where: `l.status = 'active' AND l.car_id = ?`, params: [car.id], order, limit: 100 });
  const myLists = user ? listsForCar(user.id, car.id) : [];
  const inLists = myLists.filter((l) => l.has).length;
  const ebay = ebayUrl(car, locale);
  const ebayNote = ebayAffiliate()
    ? t('Enlace de afiliado: sales de {site} y, si compras allí, podemos recibir una comisión sin coste para ti.', { site: SITE.name })
    : t('Enlace externo: sales de {site}. Lo que compres allí queda fuera de nuestros tratos.', { site: SITE.name });
  const rep = scores(forSale.map((l) => l.seller_id));
  const cheapest = forSale.reduce<number | null>((a, l) => (a == null || l.price < a ? l.price : a), null);
  const sold = listings({ where: `l.status = 'sold' AND l.car_id = ?`, params: [car.id], order: 'l.sold_at DESC', limit: 8 });
  const sales = salesOf(car.id);
  const others = all<Car>(
    'SELECT * FROM cars WHERE casting = ? AND id != ? ORDER BY (image_url IS NULL), year DESC LIMIT 12',
    car.casting, car.id,
  );
  const m = marks(user?.id, [car.id, ...others.map((c) => c.id)]);
  const ctx = seriesContext(user?.id, car);
  const owned = m.owned[car.id] ?? 0;
  const here = `/coche/${encodeURIComponent(car.id)}`;
  // Las etiquetas se quedan en español aquí y se traducen al pintarlas.
  const specs: [string, string | null | number][] = [
    ['Clase', car.kind !== 'car' && KIND_LABEL[car.kind] ? t(KIND_LABEL[car.kind]) : null], ['Marca', car.brand], ['Año', car.year], ['Serie', car.series],
    ['Nº en la serie', car.series_number], ['Nº de colección', car.collector_number], ['Toy #', car.toy_number],
    ['Color', car.color], ['Decoración', car.tampo], ['Base', car.base_color], ['Cristales', car.window_color],
    ['Interior', car.interior_color], ['Ruedas', car.wheel_type], ['Fabricado en', car.country], ['Notas', car.notes],
  ];

  // Las cifras que identifican la pieza, a la vista junto al nombre.
  const keys = ([['Año', car.year], ['Nº en la serie', car.series_number], ['Nº de colección', car.collector_number], ['Toy #', car.toy_number]] as [string, string | number | null][])
    .filter(([, v]) => v != null && v !== '');

  return (
    <div className="ficha">
      <p className="crumbs">
        <Link href="/catalogo">{t('Explorar')}</Link>
        {car.brand && <> › <Link href={`/catalogo?marca=${encodeURIComponent(car.brand)}`}>{car.brand}</Link></>}
        {car.casting && <> › <Link href={`/catalogo?casting=${encodeURIComponent(car.casting)}`}>{car.casting}</Link></>}
      </p>

      <section className="ficha-top">
        <div className="ficha-stage detail-img">
          <CarImage src={car.image_url} alt={car.name} color={car.color} width={900} eager />
          <TierBadge tier={car.tier} />
        </div>

        <div className="ficha-info">
          <p className="eyebrow">{[car.brand, car.year].filter(Boolean).join(' · ') || 'Hot Wheels'}</p>
          <h1>{car.name}</h1>
          <p className="muted ficha-meta">
            {car.series && <Link href={seriesUrl({ series: car.series, year: car.year })}>{car.series}</Link>}
            {car.series && car.color && ' · '}
            {car.color}
          </p>
          {ctx && car.series && (
            <p className="series-ctx">
              <Link href={seriesUrl({ series: car.series, year: car.year })} className="link-arrow">
                {tn(ctx.total, 'Serie de {n} versión', 'Serie de {n} versiones')}{user ? ` · ${t('tienes {n}', { n: ctx.have })}` : ''}
              </Link>
            </p>
          )}

          {keys.length > 0 && (
            <dl className="keyfigs">
              {keys.map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}
            </dl>
          )}

          <dl className="market">
            <div className="main">
              <dt>{t('A la venta')}</dt>
              <dd>{cheapest != null ? <>{t('desde')} <strong>{money(cheapest)}</strong></> : <strong className="none">{t('Nadie lo vende')}</strong>}</dd>
            </div>
            <div>
              <dt>{t('Vendedores')}</dt>
              <dd><strong>{forSale.length}</strong></dd>
            </div>
            <div>
              <dt>{t('Precio medio de venta')}</dt>
              <dd><strong>{sales.avg != null ? money(sales.avg) : '—'}</strong>{sales.n > 0 && <span> · {tn(sales.n, '{n} venta', '{n} ventas')}</span>}</dd>
            </div>
          </dl>

          {owned > 0 && (
            <p className="flash ok" role="status">
              {sp.ok === 'add' ? `${t('✓ Añadido.')} ` : ''}{t('Tienes {n} en tu garaje.', { n: owned })} <Link href="/garaje">{t('Ver mi garaje →')}</Link>
            </p>
          )}

          <div className="ficha-actions">
            {forSale.length > 0 && <a href="#vendedores" className="btn">{forSale.length === 1 ? t('Ver el vendedor') : t('Ver los {n} vendedores', { n: forSale.length })}</a>}
            <form action={addToGarage}>
              <input type="hidden" name="car_id" value={car.id} />
              <input type="hidden" name="condition" value="Como nuevo" />
              <input type="hidden" name="packaging" value="Suelto" />
              <SubmitButton className={forSale.length > 0 ? 'btn ghost' : 'btn'} pendingText={t('Añadiendo…')}>{owned > 0 ? t('+ Tengo otro') : t('+ Lo tengo')}</SubmitButton>
            </form>
            {owned === 0 && <WishButton carId={car.id} name={car.name} on={!!m.wished[car.id]} label />}
            <Link className="btn ghost" href={`/vender?coche=${encodeURIComponent(car.id)}`}>{t('Vender el mío')}</Link>
          </div>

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
        </div>
      </section>

      <section id="vendedores">
        <header className="sec-head">
          <div><p className="eyebrow">{t('Mercado')}</p><h2>{t('Vendedores')} <span className="h-count">{forSale.length}</span></h2></div>
          {forSale.length > 1 && (
            <p className="sortbar plain">
              <span>{t('Ordenar:')}</span>
              <Link href={`${here}#vendedores`} className={sp.orden !== 'recientes' ? 'on' : ''}>{t('Precio')}</Link>
              <Link href={`${here}?orden=recientes#vendedores`} className={sp.orden === 'recientes' ? 'on' : ''}>{t('Recientes')}</Link>
            </p>
          )}
        </header>
        {forSale.length === 0 ? (
          <div className="empty">
            <p><strong>{t('Nadie vende este coche ahora mismo.')}</strong></p>
            <p>{t('Guárdalo en tu lista de deseos para tenerlo localizado, o sé el primero en ofrecerlo.')}</p>
            <p className="row center">
              <Link className="btn" href={`/vender?coche=${encodeURIComponent(car.id)}`}>{t('Vender el mío')}</Link>
              <a href={ebay} target="_blank" rel="sponsored nofollow noopener" className="btn ghost">{t('Buscar este coche en eBay')} <span aria-hidden="true">↗</span></a>
            </p>
            <p className="small ebay-note">{ebayNote}</p>
          </div>
        ) : (
          <ul className="offers">
            {forSale.map((l) => (
              <li key={l.id} className={l.price === cheapest ? 'offer best' : 'offer'}>
                <Link href={`/anuncio/${l.id}`} className="offer-photo" aria-label={t('Ver el anuncio de @{seller}', { seller: l.seller })}>
                  {l.photo
                    ? <img src={listingPhoto(l.id, l.photo)} alt={t('Foto del vendedor: {name}', { name: l.name })} loading="lazy" />
                    : <span className="no-photo">{t('Sin foto')}<br />{t('del vendedor')}</span>}
                </Link>
                <div className="offer-seller">
                  <strong><Link href={`/u/${encodeURIComponent(l.seller)}`}>@{l.seller}</Link></strong>
                  <span className="muted small">{l.seller_location ?? t('Ubicación sin indicar')}</span>
                  <Stars score={rep[l.seller_id]} />
                </div>
                <div className="offer-item">
                  <p><span className="pill">{t(l.condition)}</span> <span className="pill">{t(l.packaging)}</span></p>
                  {l.description && <p className="muted small offer-desc">{l.description}</p>}
                  <p className="muted small">{t('Publicado el {date}', { date: date(l.created_at) })}</p>
                </div>
                <div className="offer-buy">
                  <strong className="offer-price">{money(l.price)}</strong>
                  {l.price === cheapest && forSale.length > 1 && <span className="offer-tag">{t('El más barato')}</span>}
                  {user?.id === l.seller_id
                    ? <Link href={`/anuncio/${l.id}`} className="btn sm ghost">{t('Tu anuncio')}</Link>
                    : <Link href={`/anuncio/${l.id}`} className="btn sm">{t('Lo quiero')}</Link>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {forSale.length > 0 && (
          <p className="ebay-line small muted">
            {t('¿No te encaja ninguno?')} <a href={ebay} target="_blank" rel="sponsored nofollow noopener" className="ebay-link">{t('Buscar este coche en eBay')} <span aria-hidden="true">↗</span></a> · {ebayNote}
          </p>
        )}
      </section>

      <p className="small" style={{ textAlign: 'right', margin: '10px 0 0' }}><Link href={`/sugerir?coche=${encodeURIComponent(car.id)}`} className="report-link">{t('¿Falta una versión o hay un dato mal? Avísanos')}</Link></p>

      <section className="two">
        <div className="panel">
          <h2>{t('Evolución del precio')}</h2>
          {sales.points.length >= 2 ? (
            <PriceChart points={sales.points} />
          ) : (
            <p className="empty">{t('Todavía no hay ventas suficientes de este coche para dibujar su evolución. El gráfico se construye solo con ventas reales hechas aquí.')}</p>
          )}
          {sold.length > 0 && (
            <>
              <h3 className="sub">{t('Últimas ventas')}</h3>
              <div className="table-wrap"><table className="table">
                <tbody>
                  {sold.map((l) => (
                    <tr key={l.id}><td>{date(l.sold_at)}</td><td>{t(l.condition)} · {t(l.packaging)}</td><td><strong>{money(l.price)}</strong></td></tr>
                  ))}
                </tbody>
              </table></div>
            </>
          )}
        </div>
        <div className="panel">
          <h2>{t('Ficha técnica')}</h2>
          <dl className="specs">
            {specs.filter(([, v]) => v != null && v !== '').map(([k, v]) => (
              <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          {car.source_url && (
            <p className="small muted">{t('Datos y foto:')} <a href={car.source_url} target="_blank" rel="noreferrer">Hot Wheels Wiki</a>{t(', licencia CC BY-SA.')}</p>
          )}
        </div>
      </section>

      {others.length > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">{t('Mismo modelo')}</p><h2>{t('Otras versiones de {casting}', { casting: car.casting })}</h2></div>
            <Link href={`/catalogo?casting=${encodeURIComponent(car.casting ?? '')}`} className="link-arrow">{t('Ver todas')}</Link>
          </header>
          <div className="rail">{others.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      )}
    </div>
  );
}
