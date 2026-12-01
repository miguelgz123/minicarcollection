import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { Flash, TierBadge } from '@/components/ui';
import { getListing } from '@/lib/queries';
import { carUrl, dateEs, eur } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { cancelListing } from '@/app/actions';
import { ConfirmButton } from '@/components/client';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const l = getListing(Number((await params).id));
  return { title: l ? `${l.name} en venta` : 'Anuncio no encontrado' };
}

export default async function Anuncio({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const l = getListing(Number((await params).id));
  if (!l) notFound();
  const user = await currentUser();
  const mine = user?.id === l.seller_id;
  return (
    <>
      <p className="crumbs"><Link href="/mercado">Mercado</Link> › Anuncio #{l.id}</p>
      <Flash error={(await searchParams).error} />
      <div className="detail">
        <div className="detail-img"><CarImage src={l.image_url} alt={l.name} color={l.color} width={900} eager /></div>
        <div>
          <TierBadge tier={l.tier} />
          <h1>{l.name}</h1>
          <p className="muted">{[l.year, l.series, l.color].filter(Boolean).join(' · ')}</p>
          <div className="price-box">
            <div><span className="muted small">Precio</span><strong className="big">{eur(l.price)}</strong></div>
            <div><span className="muted small">Estado</span><strong>{l.condition}</strong></div>
            <div><span className="muted small">Formato</span><strong>{l.packaging}</strong></div>
          </div>
          {l.description && <p>{l.description}</p>}
          <p className="muted">
            Vende <strong>{l.seller_public ? <Link href={`/u/${encodeURIComponent(l.seller)}`}>@{l.seller}</Link> : `@${l.seller}`}</strong>{l.seller_location && ` desde ${l.seller_location}`} · publicado el {dateEs(l.created_at)}
          </p>
          {l.status === 'sold' && <p className="flash ok">Vendido el {dateEs(l.sold_at)}.</p>}
          {l.status === 'cancelled' && <p className="flash err">Este anuncio se ha retirado.</p>}
          {l.status === 'active' && (mine ? (
            <form action={cancelListing}>
              <input type="hidden" name="id" value={l.id} />
              <p className="muted">Este anuncio es tuyo.</p>
              <ConfirmButton className="btn ghost" danger title="¿Retirar este anuncio?" confirmLabel="Sí, retirar"
                body={<p>Dejará de verse en el mercado. El coche sigue en tu garaje y puedes volver a anunciarlo cuando quieras.</p>}>
                Retirar mi anuncio
              </ConfirmButton>
            </form>
          ) : (
            <div className="panel soft">
              <p><strong>Contacto con el vendedor: en desarrollo.</strong></p>
              <p className="muted small">Aquí irá el botón «Lo quiero», que abre la conversación con @{l.seller} y el trato guiado. La compra simulada de la demo se ha retirado.</p>
            </div>
          ))}
          <p><Link href={carUrl(l.car_id)}>Ver la ficha del coche y sus vendedores →</Link></p>
        </div>
      </div>
    </>
  );
}
