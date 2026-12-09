import Link from 'next/link';
import type { CSSProperties } from 'react';
import { CarImage } from '@/components/CarImage';
import { WishButton } from '@/components/client';
import { TierBadge } from '@/components/ui';
import { carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import type { Shop } from '@/lib/market';

type Item = Pick<Shop, 'id' | 'name' | 'year' | 'series' | 'color' | 'image_url' | 'tier' | 'low' | 'sellers' | 'last'>;

/** Tarjeta de compra: foto, nombre y, sobre todo, el precio. `photo` es la foto real de un anuncio, si la hay. */
export async function ShopCard({ c, wished, foot, href, photo, big, eager, exact, i = 0 }: {
  c: Item; wished: boolean; foot?: string; href?: string; photo?: string; big?: boolean; eager?: boolean;
  /** El precio es el de un anuncio concreto, no el más bajo de varios. */
  exact?: boolean; i?: number;
}) {
  const { t, tn, money } = await i18n();
  return (
    <article className={`sp${big ? ' big' : ''}`} style={{ '--i': i } as CSSProperties}>
      <Link href={href ?? carUrl(c.id)}>
        <span className="sp-img">
          {/* A11: el nombre ya está en el texto del enlace; la imagen es decorativa (alt vacío) para no leerlo dos veces */}
          {photo ? <img src={photo} alt="" loading="lazy" /> : <CarImage src={c.image_url} alt="" color={c.color} width={big ? 900 : 420} eager={eager} />}
          <TierBadge tier={c.tier} />
        </span>
        <strong>{c.name}</strong>
        <span className="sp-sub">{[c.year, c.series].filter(Boolean).join(' · ') || ' '}</span>
        {c.low != null ? (
          <span className="sp-price">{!exact && c.sellers > 1 && <small>{t('Desde')}</small>}<b>{money(c.low)}</b></span>
        ) : <span className="sp-price none"><small>{t('Sin vendedores')}</small><b>{t('Sé el primero')}</b></span>}
        <span className="sp-foot">{foot ?? ([c.sellers > 0 && tn(c.sellers, '{n} vendedor', '{n} vendedores'), c.last != null && t('Última venta {price}', { price: money(c.last) })].filter(Boolean).join(' · ') || ' ')}</span>
      </Link>
      <WishButton carId={c.id} name={c.name} on={wished} />
    </article>
  );
}
