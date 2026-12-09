import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { TierBadge } from '@/components/ui';
import { MvTop } from '@/components/movil/partes';
import { AnadirGaraje } from '@/components/movil/cliente';
import { currentUser } from '@/lib/auth';
import { getCar, listings, offersOf, ownedMap, salesOf } from '@/lib/queries';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { modoOf, one, type MvSP } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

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
  const ads = listings({ where: `l.car_id = ? AND l.status = 'active'`, params: [car.id], order: 'l.price ASC', limit: 6 });
  const specs: [string, string | null][] = [
    [t('Año'), car.year ? String(car.year) : null],
    [t('Serie'), car.series],
    [t('Color'), car.color],
    [t('Ruedas'), car.wheel_type],
    [t('Código'), car.toy_number],
    [t('Gama'), t(TIER_LABEL[car.tier] ?? car.tier)],
  ];
  return (
    <>
      <MvTop title={car.name} back={modo ? `/m/escanear?modo=${modo}` : '/m/mercado'} sub={modo ? t('Desde tu escaneo') : undefined} />
      <div className="mv-stage">
        <CarImage src={car.image_url} alt={car.name} color={car.color} width={900} eager />
        <TierBadge tier={car.tier} />
      </div>
      <div className="mv-head">
        <h2>{car.name}</h2>
        <p>{[car.year, car.series].filter(Boolean).join(' · ')}</p>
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
          <small>{sales.n ? tn(sales.n, 'Media de {n} venta', 'Media de {n} ventas') : t('Aún sin ventas en la web')}</small>
          {sales.avg != null && <strong style={{ fontSize: 20 }}>{money(sales.avg)}</strong>}
        </div>
      </div>
      <div className="mv-acts">
        <AnadirGaraje carId={car.id} owned={owned} />
        <Link className="mv-btn ghost block" href={`/m/vender?coche=${encodeURIComponent(car.id)}${modo ? `&modo=${modo}` : ''}`}>{t('Vender el mío')}</Link>
      </div>
      <dl className="mv-specs">
        {specs.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      </dl>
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
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mv-acts"><Link className="mv-link" href={carUrl(car.id)}>{t('Ver la ficha completa en la web')}</Link></div>
    </>
  );
}
