import Link from 'next/link';
import { ShopCard } from '@/components/ShopCard';
import { MvTop } from '@/components/movil/partes';
import { currentUser } from '@/lib/auth';
import { browse } from '@/lib/market';
import { marks } from '@/lib/queries';
import { mvCar, one, type MvSP } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Mercado' };
const ORDERS = ['nuevo', 'barato', 'caro'] as const;

export default async function MvMercado({ searchParams }: { searchParams: MvSP }) {
  const { t, tn } = await i18n();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const order = (ORDERS as readonly string[]).includes(one(sp.orden)) ? (one(sp.orden) as (typeof ORDERS)[number]) : 'nuevo';
  const page = Math.max(1, Number(one(sp.p)) || 1);
  const r = browse({ q: q || undefined }, order, page, 24);
  const user = await currentUser();
  const m = marks(user?.id, r.items.map((c) => c.id));
  const label = { nuevo: t('Lo último'), barato: t('Más baratos'), caro: t('Más caros') };
  const url = (o: string, p = 1) => `/m/mercado?${new URLSearchParams({ ...(q ? { q } : {}), ...(o !== 'nuevo' ? { orden: o } : {}), ...(p > 1 ? { p: String(p) } : {}) })}`;
  return (
    <>
      <MvTop title={t('Mercado')} sub={tn(r.cars, '{n} coche a la venta', '{n} coches a la venta')} />
      <form className="mv-search" action="/m/mercado" role="search" style={{ paddingTop: 14 }}>
        {order !== 'nuevo' && <input type="hidden" name="orden" value={order} />}
        <input type="search" name="q" defaultValue={q} placeholder={t('Buscar en el mercado')} aria-label={t('Buscar en el mercado')} enterKeyHint="search" />
        <button className="mv-btn" type="submit">{t('Buscar')}</button>
      </form>
      <nav className="mv-chips" aria-label={t('Ordenar')} style={{ paddingTop: 12 }}>
        {ORDERS.map((o) => <Link key={o} href={url(o)} aria-current={o === order ? 'true' : undefined}>{label[o]}</Link>)}
      </nav>
      {r.items.length ? (
        <div className="mv-grid" style={{ paddingTop: 14 }}>
          {r.items.map((c, i) => <ShopCard key={c.id} c={c} wished={!!m.wished[c.id]} href={mvCar(c.id)} i={i} eager={i < 4} referencia />)}
        </div>
      ) : (
        <section className="mv-empty"><p>{q ? t('Nadie vende «{q}» ahora mismo.', { q }) : t('No hay nada a la venta todavía.')}</p></section>
      )}
      {r.pages > 1 && (
        <div className="mv-acts two">
          {r.page > 1 ? <Link className="mv-btn ghost sm" href={url(order, r.page - 1)}>{t('Anterior')}</Link> : <span />}
          {r.page < r.pages ? <Link className="mv-btn ghost sm" href={url(order, r.page + 1)}>{t('Siguiente')}</Link> : <span />}
        </div>
      )}
    </>
  );
}
