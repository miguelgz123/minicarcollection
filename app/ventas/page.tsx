import type { Metadata } from 'next';
import Link from 'next/link';
import { Flash } from '@/components/ui';
import { listings, type Listing } from '@/lib/queries';
import { dateEs, eur } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { cancelListing } from '@/app/actions';
import { ConfirmButton } from '@/components/client';

const EMPTY = {
  active: <>No tienes anuncios activos. <Link href="/vender">Publica uno</Link>.</>,
  sold: <>Todavía no has vendido nada.</>,
  bought: <>Todavía no has comprado nada. <Link href="/mercado">Echa un vistazo al mercado</Link>.</>,
};

function Rows({ items, kind }: { items: Listing[]; kind: 'active' | 'sold' | 'bought' }) {
  if (items.length === 0) return <p className="empty">{EMPTY[kind]}</p>;
  return (
    <div className="table-wrap"><table className="table">
      <thead>
        <tr><th>Coche</th><th>Precio</th><th>Estado</th><th>{kind === 'active' ? 'Publicado' : 'Fecha'}</th><th>{kind === 'sold' ? 'Comprador' : kind === 'bought' ? 'Vendedor' : <span className="sr">Acciones</span>}</th></tr>
      </thead>
      <tbody>
        {items.map((l) => (
          <tr key={l.id}>
            <td><Link href={`/anuncio/${l.id}`}>{l.name}</Link> <span className="muted">{l.year}</span></td>
            <td><strong>{eur(l.price)}</strong></td>
            <td>{l.condition} · {l.packaging}</td>
            <td>{dateEs(kind === 'active' ? l.created_at : l.sold_at)}</td>
            <td>
              {kind === 'active' && (
                <form action={cancelListing}><input type="hidden" name="id" value={l.id} /><ConfirmButton className="btn sm ghost" danger title={`¿Retirar el anuncio de ${l.name}?`} confirmLabel="Sí, retirar"
                  body={<p>Dejará de verse en el mercado. El coche sigue en tu garaje.</p>}>Retirar</ConfirmButton></form>
              )}
              {kind === 'sold' && `@${l.buyer}`}
              {kind === 'bought' && `@${l.seller}`}
            </td>
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}

export const metadata: Metadata = { title: 'Mis ventas y compras' };

export default async function Ventas({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const user = await requireUser('/ventas');
  const active = listings({ where: `l.status = 'active' AND l.seller_id = ?`, params: [user.id] });
  const sold = listings({ where: `l.status = 'sold' AND l.seller_id = ?`, params: [user.id], order: 'l.sold_at DESC' });
  const bought = listings({ where: `l.status = 'sold' AND l.buyer_id = ?`, params: [user.id], order: 'l.sold_at DESC' });
  const income = sold.reduce((a, l) => a + l.price, 0);
  return (
    <>
      <div className="sec-head"><h1>Mis ventas y compras</h1><Link href="/vender" className="btn">Vender un coche</Link></div>
      <Flash ok={(await searchParams).ok} />
      <section><h2>Anuncios activos ({active.length})</h2><Rows items={active} kind="active" /></section>
      <section><h2>Vendidos ({sold.length}) · {eur(income)}</h2><Rows items={sold} kind="sold" /></section>
      <section><h2>Compras ({bought.length})</h2><Rows items={bought} kind="bought" /></section>
    </>
  );
}
