import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FotosFicha } from '@/components/FotosFicha';
import { fotosFicha } from '@/lib/fotos.mjs';
import { wikiDeUrl } from '@/lib/marcas.mjs';
import { TierBadge } from '@/components/ui';
import { PrecioRef } from '@/components/PrecioRef';
import { preciosDe, rangosFicha } from '@/lib/precios';
import { MvTop } from '@/components/movil/partes';
import { AnadirGaraje } from '@/components/movil/cliente';
import { currentUser } from '@/lib/auth';
import { CartButton } from '@/components/Carrito';
import { db } from '@/lib/db';
import { cartIds } from '@/lib/carrito.mjs';
import { getCar, listings, offersOf, ownedMap, salesOf } from '@/lib/queries';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { modoOf, one, type MvSP } from '@/lib/movil';
import { i18n } from '@/lib/i18n';
import { fichaDenunciaHref } from '@/lib/moderation';

export const metadata = { title: 'Ficha' };

export default async function MvCoche({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: MvSP }) {
  const { t, tn, money } = await i18n();
  const { id: raw } = await params;
  const id = decodeURIComponent(raw);
  const car = getCar(id);
  if (!car) notFound();
  const sp = await searchParams;
  const modo = one(sp.modo) ? modoOf(sp.modo) : '';
  const user = await currentUser();
  const owned = ownedMap(user?.id, [car.id])[car.id] ?? 0;
  const offer = offersOf([car.id])[car.id];
  const sales = salesOf(car.id);
  // Referencia con las dos fuentes por separado; eBay solo con el interruptor encendido.
  const ref = await preciosDe(car);
  const rangos = rangosFicha(car);
  // Ficha aportada por un coleccionista: se dice y se puede denunciar (no por su autor).
  const fichaUsuario = car.added_by != null && !car.source_url;
  const denunciaHref = fichaUsuario && car.added_by !== user?.id ? fichaDenunciaHref(car.id) : undefined;
  const ads = listings({ where: `l.car_id = ? AND l.status = 'active'`, params: [car.id], order: 'l.price ASC', limit: 6 });
  const inCart = user ? cartIds(db, user.id) : new Set<number>();
  // En su blíster y fuera, con el crédito de cada foto (lib/fotos.mjs).
  const fotos = fotosFicha(db, car).map((f) => ({ ...f, wiki: wikiDeUrl(f.page_url) }));
  const specs: [string, string | null][] = [
    [t('Año'), car.year ? String(car.year) : null],
    [t('Serie'), car.series],
    [t('Color'), car.color],
    [t('Ruedas'), car.wheel_type],
    [t('Código'), car.toy_number ?? car.maker_ref],
    [t('Gama'), t(TIER_LABEL[car.tier] ?? car.tier)],
  ];
  return (
    <>
      <MvTop title={car.name} back={modo ? `/m/escanear?modo=${modo}` : '/m/mercado'} sub={modo ? t('Desde tu escaneo') : undefined} />
      <FotosFicha fotos={fotos} alt={car.name} color={car.color} width={900} eager stageClass="mv-stage">
        <TierBadge tier={car.tier} />
      </FotosFicha>
      <div className="mv-head">
        <h2>{car.name}</h2>
        <p>{[car.maker, car.year, car.series].filter(Boolean).join(' · ')}</p>
      </div>
      <div className="mv-price">
        <div>
          {offer ? (
            <>
              <small>{offer.n > 1 ? t('Desde') : t('En venta por')}</small>
              <strong>{money(offer.from)}</strong>
              <small>{tn(offer.n, '{n} vendedor en la web', '{n} vendedores en la web')}</small>
            </>
          ) : (
            <>
              <small>{t('Sin vendedores')}</small>
              <strong className="none">{t('Nadie lo vende ahora')}</strong>
            </>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <small>{sales.n ? t('Ventas en la web') : t('Aún sin ventas en la web')}</small>
          {sales.n > 0 && <strong style={{ fontSize: 20 }}>{sales.n}</strong>}
        </div>
      </div>
      <PrecioRef propio={ref.propio} ebay={ref.ebay} propio90={rangos.propio90} historico={rangos.historico} className="mv-ref" />
      <div className="mv-acts"><Link className="mv-link" href={`/m/coche/${encodeURIComponent(car.id)}/historial`}>{t('Historial de ventas')}</Link></div>
      <div className="mv-acts">
        <AnadirGaraje carId={car.id} owned={owned} />
        <Link className="mv-btn ghost block" href={`/m/vender?coche=${encodeURIComponent(car.id)}${modo ? `&modo=${modo}` : ''}`}>{t('Vender el mío')}</Link>
      </div>
      <dl className="mv-specs">
        {specs.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
      {fichaUsuario && (
        <div className="mv-acts">
          <p className="small muted" style={{ margin: 0 }}>{t('Ficha añadida por un coleccionista, sin foto de catálogo.')}</p>
          {denunciaHref && <Link className="mv-link" href={denunciaHref}>{t('Denunciar esta ficha')}</Link>}
        </div>
      )}
      {ads.length > 0 && (
        <section className="mv-sec">
          <header><h2>{t('En venta')}</h2></header>
          <ul className="mv-offers">
            {ads.map((a) => (
              <li key={a.id}>
                <Link href={`/anuncio/${a.id}`}>
                  <span><span>@{a.seller}</span><small>{t(a.condition)} · {t(a.packaging)}{a.seller_location ? ` · ${a.seller_location}` : ''}</small></span>
                  <b>{money(a.price)}</b>
                </Link>
                {a.seller_id !== user?.id && <CartButton listing={a.id} name={car.name} on={inCart.has(a.id)} compact />}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mv-acts"><Link className="mv-link" href={carUrl(car.id)}>{t('Ver la ficha completa en la web')}</Link></div>
    </>
  );
}
