import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { MorePages, CarCard, Flash } from '@/components/ui';
import { get } from '@/lib/db';
import { PhotoField, SubmitButton } from '@/components/client';
import { garageOf, getCar, type Car } from '@/lib/queries';
import { CONDITIONS, PACKAGINGS } from '@/lib/format';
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

type SP = Promise<{ coche?: string; garaje?: string; error?: string; pag?: string }>;

export default async function Vender({ searchParams }: { searchParams: SP }) {
  const sp = flat(await searchParams);
  const user = await requireUser('/vender');
  const { t, tn, money, locale } = await i18n();
  let car: Car | undefined;
  let g: { id: number; car_id: string; condition: string; packaging: string } | undefined;
  if (sp.garaje) {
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

  const cheapest = get<{ p: number; n: number }>(`SELECT MIN(price) p, COUNT(*) n FROM listings WHERE car_id = ? AND status = 'active'`, car.id);
  const lastSale = get<{ price: number }>(`SELECT price FROM listings WHERE car_id = ? AND status = 'sold' ORDER BY sold_at DESC LIMIT 1`, car.id);
  // El precio se escribe y se guarda siempre en euros; solo cambia el separador decimal según el idioma.
  const suggested = (cheapest?.p ?? lastSale?.price)?.toFixed(2) ?? '';
  const ref = precioPropioDe(car, { packaging: g?.packaging });

  return (
    <>
      <p className="crumbs"><Link href="/vender">{t('Vender')}</Link> › {t('Publicar anuncio')}</p>
      <h1>{t('Publicar anuncio')}</h1>
      <Flash error={sp.error} />
      <div className="detail">
        <div className="detail-img"><CarImage src={car.image_url} alt={car.name} color={car.color} width={900} eager /></div>
        <form action={createListing} className="panel form-col">
          <h2>{car.name}</h2>
          <p className="muted">{[car.maker, car.year, car.series, car.color].filter(Boolean).join(' · ')}</p>
          <ul className="guide">
            <li><span className="muted">{t('Más barato a la venta')}</span> <strong>{cheapest?.n ? `${money(cheapest.p)} (${tn(cheapest.n, '{n} anuncio', '{n} anuncios')})` : t('nadie lo vende ahora')}</strong></li>
            {lastSale && <li><span className="muted">{t('Última venta aquí')}</span> <strong>{money(lastSale.price)}</strong></li>}
            <li><PrecioLinea p={ref} /></li>
          </ul>
          {g ? <input type="hidden" name="gid" value={g.id} /> : <input type="hidden" name="car_id" value={car.id} />}
          <PhotoField />
          <label>{t('Tu precio (€)')}<input name="price" inputMode="decimal" required defaultValue={locale === 'es' ? suggested.replace('.', ',') : suggested} placeholder={locale === 'es' ? '0,00' : '0.00'} aria-describedby="price-help" />
            <span id="price-help" className="small">{t('Tú decides el precio. Arriba tienes lo que piden otros vendedores y la última venta, si las hay.')}</span></label>
          <label>{t('Estado')}<select name="condition" defaultValue={g?.condition ?? 'Como nuevo'}>{CONDITIONS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
          <label>{t('Formato')}<select name="packaging" defaultValue={g?.packaging ?? 'Suelto'}>{PACKAGINGS.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select></label>
          <label className="check"><input type="checkbox" name="lot" value="1" aria-describedby="lot-help" /> {t('Es un lote de varios coches')}</label>
          <span id="lot-help" className="small muted">{t('Márcalo si vendes este coche junto con otros por un solo precio. Cuenta en la descripción qué coches entran.')}</span>
          <label>{t('Descripción')}<textarea name="description" rows={4} maxLength={600} placeholder={t('Detalles del estado, del cartón, envío…')} /></label>
          <div className="row">
            <SubmitButton className="btn big-btn" pendingText={t('Publicando…')}>{t('Publicar anuncio')}</SubmitButton>
            <Link href={g ? '/garaje' : '/vender'} className="btn ghost">{t('Cancelar')}</Link>
          </div>
        </form>
      </div>
    </>
  );
}
