import Link from 'next/link';
import type { CSSProperties } from 'react';
import { listingPhotoProps } from '@/lib/portada';
import { CarImage } from '@/components/CarImage';
import { CartButton } from '@/components/Carrito';
import { IcoChat } from '@/components/estilos/iconos';
import { WishButton } from '@/components/client';
import { PrecioTarjeta } from '@/components/PrecioRef';
import { TierBadge } from '@/components/ui';
import { carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import type { Shop } from '@/lib/market';
import type { Precio } from '@/lib/precios';

type Item = Pick<Shop, 'id' | 'name' | 'year' | 'series' | 'color' | 'image_url' | 'tier' | 'low' | 'sellers' | 'last' | 'lots' | 'shops'>;

/** Tarjeta de compra: foto, nombre y, sobre todo, el precio. `photo` es la foto real de un anuncio, si la hay. */
export async function ShopCard({ c, wished, foot, href, photo, packaging, big, eager, exact, precio, buy, i = 0 }: {
  c: Item; wished: boolean; foot?: string; href?: string; photo?: string; packaging?: string; big?: boolean; eager?: boolean;
  /** El precio es el de un anuncio concreto, no el más bajo de varios. */
  exact?: boolean; i?: number;
  /** Mediana de referencia ya leída para TODA la página con preciosTarjetasDe (caché de eBay o anuncios propios, una
   *  sola fuente y con su origen). La tarjeta no consulta nada: desde un listado nunca se llama a eBay. */
  precio?: Precio | null;
  /** Anuncio que se compra desde la tarjeta (el más barato que no es tuyo) y si ya está en tu carrito. Sin él no hay botones. */
  buy?: { listing: number; inCart: boolean } | null;
}) {
  const { t, tn, money } = await i18n();
  // Distintivos solo si TODOS los anuncios que cuenta la tarjeta son lotes (o de tiendas): así el precio les corresponde.
  const tags = c.sellers > 0 ? [c.lots === c.sellers && t('Lote'), c.shops === c.sellers && t('Tienda')].filter((x): x is string => !!x) : [];
  return (
    <article className={`sp${big ? ' big' : ''}`} style={{ '--i': i } as CSSProperties}>
      <Link href={href ?? carUrl(c.id)}>
        <span className="sp-img">
          {/* A11: el nombre ya está en el texto del enlace; la imagen es decorativa (alt vacío) para no leerlo dos veces */}
          {photo ? <img src={photo} alt="" loading="lazy" /> : <CarImage {...listingPhotoProps(c.id,packaging,c.image_url)} alt="" color={c.color} width={big ? 900 : 420} eager={eager} />}
          <TierBadge tier={c.tier} />
          {tags.length > 0 && <span className="sp-tags">{tags.map((x) => <i key={x}>{x}</i>)}</span>}
        </span>
        <strong>{c.name}</strong>
        <span className="sp-sub">{[c.year, c.series].filter(Boolean).join(' · ') || ' '}</span>
        {c.low != null ? (
          <span className="sp-price">{!exact && c.sellers > 1 && <small>{t('Desde')}</small>}<b>{money(c.low)}</b></span>
        ) : <span className="sp-price none"><small>{t('Sin vendedores')}</small><b>{t('Sé el primero')}</b></span>}
        {/* Sin dato no se escribe nada (sería ruido en casi todas): «Sin datos suficientes» queda en la ficha. */}
        <PrecioTarjeta p={precio} />
        <span className="sp-foot">{foot ?? ([c.sellers > 0 && tn(c.sellers, '{n} vendedor', '{n} vendedores'), c.last != null && t('Última venta {price}', { price: money(c.last) })].filter(Boolean).join(' · ') || ' ')}</span>
      </Link>
      <WishButton carId={c.id} name={c.name} on={wished} />
      {buy && (
        <div className="sp-acts">
          <Link className="sp-buy" href={`/carrito/caja?l=${buy.listing}`}
            aria-label={c.sellers > 1 && !exact ? t('Comprar el anuncio más barato de {name}', { name: c.name }) : t('Comprar {name}', { name: c.name })}>{t('Comprar')}</Link>
          <CartButton listing={buy.listing} name={c.name} on={buy.inCart} compact cheapest={c.sellers > 1 && !exact} />
          <Link className="cart-ico" href={`/anuncio/${buy.listing}#contactar`} aria-label={t('Contactar con el vendedor de {name}', { name: c.name })}
            title={t('Contactar con el vendedor')}><IcoChat /></Link>
        </div>
      )}
    </article>
  );
}
