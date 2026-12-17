import { availableListing } from '@/lib/orders.mjs';
import { ListingPrice, ListingPackaging } from '@/components/commerce/ListingPrice';
import { Availability } from '@/components/commerce/Availability';
import { commerceFor } from '@/lib/commerce';
import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { MorePages, CarCard, Flash } from '@/components/ui';
import { get } from '@/lib/db';
import { PhotoField, SubmitButton } from '@/components/client';
import { garageOf, getCar, getListing,listingPhoto, type Car } from '@/lib/queries';
import { CONDITIONS } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { createListing } from '@/app/actions';
import { i18n } from '@/lib/i18n';
// Solo la fuente propia: el contrato con eBay (§9.5) no deja usar sus datos para fijar el precio de un anuncio.
import { precioPropioDe } from '@/lib/precios';
import { PrecioLinea } from '@/components/PrecioRef';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Vender un coche') };
}

type SP = Promise<{ editar?:string; coche?: string; garaje?: string; error?: string; pag?: string }>;

export default async function Vender({ searchParams }: { searchParams: SP }) {
  const sp = flat(await searchParams);
  const user = await requireUser('/vender');
  const { t, tn, money, locale } = await i18n();
  const {m,mode,tariff,plan,ready} = commerceFor(user.id);
  let car: Car | undefined;
  let g: { id: number; car_id: string; condition: string; packaging: string } | undefined;
  const edit=sp.editar?getListing(Number(sp.editar)):null;
  if (sp.editar && (!edit || edit.seller_id!==user.id || edit.status!=='active')) {
    return <p className="flash err">{t('No se puede editar este anuncio.')} <Link href="/ventas">{t('Mis ventas')}</Link></p>;
  }
  const title=edit?t('Editar anuncio'):t('Publicar anuncio');
  if (edit) {
    car=getCar(edit.car_id);
  } else if (sp.garaje) {
    g = get('SELECT id, car_id, condition, packaging FROM garage WHERE id = ? AND user_id = ?', Number(sp.garaje), user.id);
    if (g) car = getCar(g.car_id);
  } else if (sp.coche) {
    car = getCar(sp.coche);
  }

  if (!car) {
    const free = garageOf(user.id).filter((i) => !i.listing_id);
    const pages = Math.max(1, Math.ceil(free.length / 240));
    const page = Math.min(pages, Math.max(1, parseInt(sp.pag ?? '', 10) || 1));
    const items = free.slice((page - 1) * 240, page * 240);
    return (
      <>
        <h1>{t('Vender un coche')}</h1>
        <p className="muted">{t('Elige qué coche de tu garaje quieres anunciar. ¿No lo tienes guardado? Búscalo en el')} <Link href="/descubrir">{t('catálogo')}</Link> {t('y pulsa «Vender este coche».')} {t('¿Es de una marca sin catálogo o no lo encuentras?')} <Link href="/garaje/nuevo?desde=vender">{t('Añádelo a mano')}</Link>.</p>
        <Flash error={sp.error} />
        <Availability mode={mode} ready={ready} />
        <div className="grid">
          {items.map((it, i) => (
            <CarCard key={it.gid} car={it} eager={i < 8} href={`/vender?garaje=${it.gid}`}>
              <span className="muted small">{t(it.packaging)} · {t(it.condition)}</span>
            </CarCard>
          ))}
        </div>
        <MorePages page={page} pages={pages} href={(n) => `/vender?pag=${n}`} />
        {items.length === 0 && (
          <div className="empty">
            <p><strong>{t('No tienes coches libres para vender.')}</strong></p>
            <p>{t('Añade coches a tu garaje desde el catálogo, o revisa los que ya tienes anunciados en')} <Link href="/ventas">{t('Ventas')}</Link>.</p>
            <p><Link href="/descubrir" className="btn">{t('Ir al catálogo')}</Link></p>
          </div>
        )}
      </>
    );
  }

  const cheapest = get<{ p: number; n: number }>(`SELECT MIN(price) p, COUNT(*) n FROM listings l WHERE car_id = ? AND ${availableListing()}`, car.id);
  const lastSale = get<{ price: number }>(`SELECT price FROM listings WHERE car_id = ? AND status = 'sold' ORDER BY sold_at DESC LIMIT 1`, car.id);
  // El precio se escribe y se guarda siempre en euros; solo cambia el separador decimal según el idioma.
  const suggested = (edit?.price ?? cheapest?.p ?? lastSale?.price)?.toFixed(2) ?? '';
  const ref = precioPropioDe(car, { packaging: edit?.packaging??g?.packaging });

  return (
    <>
      <p className="crumbs"><Link href="/vender">{t('Vender')}</Link> › {title}</p>
      <h1>{title}</h1>
      <Flash error={sp.error} />
      <div className="detail">
        <div className="detail-img">{edit?.photo ? <img className="real" src={listingPhoto(edit.id,edit.photo)} alt={car.name}/> :
          <CarImage src={car.image_url} alt={car.name} color={car.color} width={900} eager />}</div>
        <form action={createListing} className="panel form-col">
          <h2>{car.name}</h2>
          <p className="muted">{[car.maker, car.year, car.series, car.color].filter(Boolean).join(' · ')}</p>
          <ul className="guide">
            <li><span className="muted">{t('Más barato a la venta')}</span> <strong>{cheapest?.n ? `${money(cheapest.p)} (${tn(cheapest.n, '{n} anuncio', '{n} anuncios')})` : t('nadie lo vende ahora')}</strong></li>
            {lastSale && <li><span className="muted">{t('Última venta aquí')}</span> <strong>{money(lastSale.price)}</strong></li>}
            <li><PrecioLinea p={ref} /></li>
          </ul>
          {edit && <><input type="hidden" name="edit" value={edit.id}/><input type="hidden" name="revision" value={edit.revision}/></>}
          {g ? <input type="hidden" name="gid" value={g.id} /> : <input type="hidden" name="car_id" value={car.id} />}
          <Availability mode={mode} ready={ready} />
          <PhotoField help={edit?.photo?t('Si no subes otra imagen, conservaremos la actual.'):mode==='sandbox'?undefined:t('Necesitas una foto real del artículo para poder venderlo.')} />
          <label>{t('Estado')}<select name="condition" defaultValue={edit?.condition ?? g?.condition ?? 'Como nuevo'}>{CONDITIONS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
          <ListingPackaging initial={edit?.packaging ?? g?.packaging} grade={edit?.card_condition} />
          <ListingPrice price={suggested} tariff={tariff} plan={plan} country={m?.country} local={edit?!!edit.domestic:undefined} shipping={edit?(edit.shipping/100).toFixed(2):'0'} />
          <label className="check"><input type="checkbox" name="lot" value="1" defaultChecked={!!edit?.is_lot} aria-describedby="lot-help" /> {t('Es un lote de varios coches')}</label>
          <span id="lot-help" className="small muted">{t('Márcalo si vendes este coche junto con otros por un solo precio. Cuenta en la descripción qué coches entran.')}</span>
          <label>{t('Descripción')}<textarea name="description" defaultValue={edit?.description??''} rows={4} maxLength={600} placeholder={t('Detalles del estado, del cartón, envío…')} /></label>
          <div className="row">
            {ready && <SubmitButton className="btn big-btn" pendingText={t('Guardando…')}>{edit?t('Guardar cambios'):title}</SubmitButton>}
            <Link href={g ? '/garaje' : '/vender'} className="btn ghost">{t('Cancelar')}</Link>
          </div>
        </form>
      </div>
    </>
  );
}
