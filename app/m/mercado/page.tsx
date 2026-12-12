import Link from 'next/link';
import { ShopCard } from '@/components/ShopCard';
import { MvTop } from '@/components/movil/partes';
import { currentUser } from '@/lib/auth';
import { browse } from '@/lib/market';
import { db } from '@/lib/db';
import { cartIds } from '@/lib/carrito.mjs';
import { marks } from '@/lib/queries';
import { preciosTarjetasDe } from '@/lib/precios';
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
  const user = await currentUser();
  // Un solo filtro de tipo: lotes, tiendas o particulares (en la web, ?tipo=lote y ?vende=tienda|particular).
  const tipo = one(sp.tipo) === 'lote' ? 'lote' : undefined;
  const vende = tipo ? undefined : (['tienda', 'particular'] as const).find((x) => x === one(sp.vende));
  const r = browse({ q: q || undefined, tipo, vende }, order, page, 24, user?.id);
  const inCart = user ? cartIds(db, user.id) : new Set<number>();
  const m = marks(user?.id, r.items.map((c) => c.id));
  // Mediana de referencia de toda la página en una lectura: nunca llama a eBay.
  const precios = preciosTarjetasDe(r.items.map((c) => c.id));
  const label = { nuevo: t('Lo último'), barato: t('Más baratos'), caro: t('Más caros') };
  const kind: Record<string, string> = tipo ? { tipo } : vende ? { vende } : {};
  const url = (o: string, p = 1, k = kind) => `/m/mercado?${new URLSearchParams({ ...(q ? { q } : {}), ...k, ...(o !== 'nuevo' ? { orden: o } : {}), ...(p > 1 ? { p: String(p) } : {}) })}`;
  const KINDS: [string, Record<string, string>, boolean][] = [
    [t('Todos'), {}, !tipo && !vende], [t('Lotes'), { tipo: 'lote' }, !!tipo], [t('Tiendas'), { vende: 'tienda' }, vende === 'tienda'], [t('Particulares'), { vende: 'particular' }, vende === 'particular'],
  ];
  return (
    <>
      <MvTop title={t('Mercado')} sub={tn(r.cars, '{n} coche a la venta', '{n} coches a la venta')} />
      <form className="mv-search" action="/m/mercado" role="search" style={{ paddingTop: 14 }}>
        {order !== 'nuevo' && <input type="hidden" name="orden" value={order} />}
        {Object.entries(kind).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <input type="search" name="q" defaultValue={q} placeholder={t('Buscar en el mercado')} aria-label={t('Buscar en el mercado')} enterKeyHint="search" />
        <button className="mv-btn" type="submit">{t('Buscar')}</button>
      </form>
      <nav className="mv-chips" aria-label={t('Ordenar')} style={{ paddingTop: 12 }}>
        {ORDERS.map((o) => <Link key={o} href={url(o)} aria-current={o === order ? 'true' : undefined}>{label[o]}</Link>)}
      </nav>
      <nav className="mv-chips" aria-label={t('Tipo de anuncio')} style={{ paddingTop: 8 }}>
        {KINDS.map(([name, k, on]) => <Link key={name} href={url(order, 1, k)} aria-current={on ? 'true' : undefined}>{name}</Link>)}
      </nav>
      {r.items.length ? (
        <div className="mv-grid" style={{ paddingTop: 14 }}>
          {r.items.map((c, i) => <ShopCard key={c.id} c={c} wished={!!m.wished[c.id]} href={mvCar(c.id)} buy={c.pick ? { listing: c.pick, inCart: inCart.has(c.pick) } : null} i={i} eager={i < 4} precio={precios.get(c.id)} />)}
        </div>
      ) : (
        <section className="mv-empty"><p>{q ? t('Nadie vende «{q}» ahora mismo.', { q }) : tipo || vende ? t('No hay anuncios de este tipo ahora mismo.') : t('No hay nada a la venta todavía.')}</p></section>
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
