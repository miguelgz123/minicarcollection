import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Flash } from '@/components/ui';
import { PageHead } from '@/components/estilos/PageHead';
import { listings, type Listing } from '@/lib/queries';
import { requireUser } from '@/lib/auth';
import { cancelListing } from '@/app/actions';
import { ConfirmButton } from '@/components/client';
import { i18n } from '@/lib/i18n';

async function Rows({ items, kind }: { items: Listing[]; kind: 'active' | 'sold' | 'bought' }) {
  const { t, money, date } = await i18n();
  const EMPTY = {
    active: <>{t('No tienes anuncios activos.')} <Link href="/vender">{t('Publica uno')}</Link>.</>,
    sold: <>{t('Todavía no has vendido nada.')}</>,
    bought: <>{t('Todavía no has comprado nada.')} <Link href="/mercado">{t('Echa un vistazo al mercado')}</Link>.</>,
  };
  if (items.length === 0) return <p className="empty">{EMPTY[kind]}</p>;
  return (
    <div className="table-wrap"><table className="table">
      <thead>
        <tr><th>{t('Coche')}</th><th>{t('Precio')}</th><th>{t('Estado')}</th><th>{kind === 'active' ? t('Publicado') : t('Fecha')}</th><th>{kind === 'sold' ? t('Comprador') : kind === 'bought' ? t('Vendedor') : <span className="sr">{t('Acciones')}</span>}</th></tr>
      </thead>
      <tbody>
        {items.map((l) => (
          <tr key={l.id}>
            <td><Link href={`/anuncio/${l.id}`}>{l.name}</Link> <span className="muted">{l.year}</span></td>
            <td><strong>{money(l.price)}</strong></td>
            <td>{t(l.condition)} · {t(l.packaging)}</td>
            <td>{date(kind === 'active' ? l.created_at : l.sold_at)}</td>
            <td>
              {kind === 'active' && (
                <form action={cancelListing}><input type="hidden" name="id" value={l.id} /><ConfirmButton className="btn sm ghost" danger title={t('¿Retirar el anuncio de {name}?', { name: l.name })} confirmLabel={t('Sí, retirar')}
                  body={<p>{t('Dejará de verse en el mercado. El coche sigue en tu garaje.')}</p>}>{t('Retirar')}</ConfirmButton></form>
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

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mis ventas y compras') };
}

export default async function Ventas({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  const user = await requireUser('/ventas');
  const { t, money } = await i18n();
  const active = listings({ where: `l.status = 'active' AND l.seller_id = ?`, params: [user.id] });
  const reserved = listings({ where: `l.status = 'reserved' AND l.seller_id = ?`, params: [user.id] });
  const sold = listings({ where: `l.status = 'sold' AND l.seller_id = ?`, params: [user.id], order: 'l.sold_at DESC' });
  const bought = listings({ where: `l.status = 'sold' AND l.buyer_id = ?`, params: [user.id], order: 'l.sold_at DESC' });
  const income = sold.reduce((a, l) => a + l.price, 0);
  return (
    <>
      <PageHead title={t('Mis ventas y compras')} line={<>{t('Las conversaciones con compradores y vendedores están en')} <Link href="/tratos">{t('Chat')}</Link>.</>}
        action={<Link href="/vender" className="btn">{t('Vender un coche')}</Link>} />
      <Flash ok={flat(await searchParams).ok} />
      <section><h2>{t('Anuncios activos ({n})', { n: active.length })}</h2><Rows items={active} kind="active" /></section>
      {reserved.length > 0 && (
        <section>
          <h2>{t('Reservados ({n})', { n: reserved.length })}</h2>
          <ul className="plain-list">
            {reserved.map((l) => <li key={l.id}><Link href={`/anuncio/${l.id}`}>{l.name}</Link> <span className="muted">{l.year}</span> · <strong>{money(l.price)}</strong> · <Link href="/tratos">{t('ver el trato')}</Link></li>)}
          </ul>
        </section>
      )}
      <section><h2>{t('Vendidos ({n})', { n: sold.length })} · {money(income)}</h2><Rows items={sold} kind="sold" /></section>
      <section><h2>{t('Compras ({n})', { n: bought.length })}</h2><Rows items={bought} kind="bought" /></section>
    </>
  );
}
