import { paymentMode } from '@/lib/orders.mjs';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Filtros } from '@/components/Filtros';
import { FilterForm } from '@/components/client';
import { ShopCard } from '@/components/ShopCard';
import { MorePages } from '@/components/ui';
import { PageHead } from '@/components/estilos/PageHead';
import { currentUser } from '@/lib/auth';
import { CONDITIONS, PACKAGINGS, TIER_LABEL, carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { browse, facet, upTo, offerFilters, TIPOS, VENDEDORES, type Browse } from '@/lib/market';
import { own } from '@/lib/own';
import { db } from '@/lib/db';
import { cartIds } from '@/lib/carrito.mjs';
import { CARD_GRADES } from '@/lib/fees.mjs';
import { countryName, regionsFor } from '@/lib/countries';
import { listingPhoto, marks } from '@/lib/queries';
import { preciosTarjetasDe } from '@/lib/precios';
import { flat } from '@/lib/safe';
import { marcaPorSlug, slugDeMarca } from '@/lib/marcas.mjs';

type SP = Promise<Record<string, string | undefined>>;
type Query = Partial<Record<'destino' | 'foto' | 'gratis' | 'carton' | 'q' | 'tier' | 'fab' | 'marca' | 'pack' | 'estado' | 'tipo' | 'vende' | 'max' | 'orden' | 'pag', string>>;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mercado') };
}

const href = (q: Query) => {
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString();
  return qs ? `/mercado?${qs}` : '/mercado';
};
/** Lo que ya está elegido, para que un formulario no lo pierda. */
const Keep = ({ q, but }: { q: Query; but: (keyof Query)[] }) =>
  (Object.keys(q) as (keyof Query)[]).filter((k) => q[k] && !but.includes(k)).map((k) => <input key={k} type="hidden" name={k} value={q[k]} />);

// Un coche por tarjeta, con su precio más bajo, como en StockX o Cardmarket. Los anuncios de cada vendedor están en la ficha.
export default async function Mercado({ searchParams }: { searchParams: SP }) {
  const sp = flat(await searchParams);
  const { t, tn, money,locale } = await i18n();
  const user = await currentUser();
  const offers=offerFilters(sp);
  const f: Browse = {
    q: sp.q?.trim().slice(0, 80) || undefined, tier: own(TIER_LABEL, sp.tier) ? sp.tier : undefined, fab: marcaPorSlug(sp.fab)?.name, marca: sp.marca?.slice(0, 60) || undefined,
    pack: PACKAGINGS.find((p) => p === sp.pack), ...offers,
  };
  const TIPO: Record<string, string> = { lote: t('Lotes'), suelto: t('Piezas sueltas') };
  const VENDE: Record<string, string> = { tienda: t('Tiendas'), particular: t('Particulares') };
  const orden = own({ barato: 'barato', caro: 'caro', entregado: 'entregado' } as const, sp.orden);
  // En la URL el fabricante va por su slug (?fab=matchbox), como en Descubrir.
  const q: Query = { ...f, fab: slugDeMarca(f.fab) ?? undefined, max: f.max ? String(f.max) : undefined, orden };
  const sellerQuery = new URLSearchParams();
  for (const [k,v] of Object.entries(offers)) if (v!=null) sellerQuery.set(k,String(v));
  if(f.pack) sellerQuery.set('formato',f.pack);
  if(orden==='entregado') sellerQuery.set('orden',orden);
  const suffix=sellerQuery.size?'?'+sellerQuery:'';
  const r = browse(f, orden ?? 'nuevo', Math.trunc(Number(sp.pag)) || 1, 48, user?.id);
  const inCart = user ? cartIds(db, user.id) : new Set<number>();
  const m = marks(user?.id, r.items.map((c) => c.id));
  // Mediana de referencia de toda la página en una lectura (caché de eBay o anuncios propios): nunca llama a eBay.
  const precios = preciosTarjetasDe(r.items.map((c) => c.id));
  const euros = (n: number) => money(n).replace(/[.,]00(?!\d)/, '');

  const brands = facet(f, 'marca');
  const fabs = facet(f, 'fab').map((x) => ({ ...x, slug: slugDeMarca(x.v) })).filter((x) => x.slug);
  const group = (key: 'carton' | 'tier' | 'marca' | 'pack' | 'estado' | 'tipo' | 'vende', rows: { v: string; n: number }[], label = (v: string) => v) => rows.map((x) => ({
    key: x.v, label: label(x.v), n: x.n, on: f[key] === x.v, to: href({ ...q, [key]: f[key] === x.v ? undefined : x.v }),
  }));
  const sorted = (rows: { v: string; n: number }[], as: string[]) => rows.filter((x) => as.includes(x.v)).sort((a, b) => as.indexOf(a.v) - as.indexOf(b.v));
  const groups = [
    { name: t('Tipo'), rows: group('tier', sorted(facet(f, 'tier'), Object.keys(TIER_LABEL)), (v) => t(TIER_LABEL[v])) },
    { name: t('Formato'), rows: group('pack', sorted(facet(f, 'pack'), PACKAGINGS), (v) => t(v)) },
    { name: t('Estado del cartón'), rows: group('carton', sorted(facet(f,'carton'), CARD_GRADES), v=>t(v)) },
    { name: t('Anuncio'), rows: group('tipo', sorted(facet(f, 'tipo'), [...TIPOS]), (v) => TIPO[v]) },
    { name: t('Vendedor'), rows: group('vende', sorted(facet(f, 'vende'), [...VENDEDORES]), (v) => VENDE[v]) },
    { name: t('Precio'), price: true, rows: upTo(f, [5, 15, 50]).map((x) => ({ key: String(x.v), label: t('Hasta {price}', { price: euros(x.v) }), n: x.n, on: f.max === x.v, to: href({ ...q, max: f.max === x.v ? undefined : String(x.v) }) })) },
    { name: t('Estado'), rows: group('estado', sorted(facet(f, 'estado'), CONDITIONS), (v) => t(v)) },
    { name: t('Fabricante'), rows: fabs.map((x) => ({ key: x.v, label: x.v, n: x.n, on: f.fab === x.v, to: href({ ...q, fab: f.fab === x.v ? undefined : x.slug! }) })) },
    { name: t('Marca del coche'), rows: group('marca', brands.filter((b, i) => i < 10 || b.v === f.marca)) },
  ];
  const active = [
    f.destino && { label: t('Envío a {country}', {country:countryName(f.destino,locale)}), to:href({...q,destino:undefined}) },
    f.foto && { label: t('Foto del vendedor'), to:href({...q,foto:undefined}) },
    f.gratis && { label: t('Envío gratis'), to:href({...q,gratis:undefined}) },
    f.carton && { label: t(f.carton), to:href({...q,carton:undefined}) },
    f.q && { label: `«${f.q}»`, to: href({ ...q, q: undefined }) },
    f.tier && { label: t(TIER_LABEL[f.tier]), to: href({ ...q, tier: undefined }) },
    f.pack && { label: t(f.pack), to: href({ ...q, pack: undefined }) },
    f.tipo && { label: TIPO[f.tipo], to: href({ ...q, tipo: undefined }) },
    f.vende && { label: VENDE[f.vende], to: href({ ...q, vende: undefined }) },
    f.max && { label: t('Hasta {price}', { price: euros(f.max) }), to: href({ ...q, max: undefined }) },
    f.estado && { label: t(f.estado), to: href({ ...q, estado: undefined }) },
    f.fab && { label: f.fab, to: href({ ...q, fab: undefined }) },
    f.marca && { label: f.marca, to: href({ ...q, marca: undefined }) },
  ].filter((x) => !!x);
  const nFilters = active.length - (f.q ? 1 : 0);

  return (
    <div className="mq">
      <PageHead title={t('Mercado')} live={paymentMode()!=='disabled'} line={<>{tn(r.cars, '{n} coche', '{n} coches')} · {tn(r.ads, '{n} anuncio', '{n} anuncios')}</>} />

      {paymentMode()==='disabled' && <p className="mc-notice">{t('Las ventas están en pausa hasta que se activen los cobros.')}</p>}
      {paymentMode()==='sandbox' && <p className="mc-notice">{t('Demostración local con anuncios de ejemplo. No se mueve dinero.')}</p>}
      <div className="ma-grid">
        <div className="ma-bar">
          <FilterForm action="/mercado" className="ma-form">
            <Keep q={q} but={['q', 'orden']} />
            <input key={f.q} name="q" type="search" defaultValue={f.q} placeholder={t('Buscar entre los anuncios…')} aria-label={t('Buscar entre los anuncios')} />
            <select key={orden} name="orden" defaultValue={orden ?? ''} aria-label={t('Orden')}>
              <option value="">{t('Más recientes')}</option>
              <option value="barato">{t('Más baratos')}</option>
              <option value="entregado">{t('Precio con envío')}</option>
              <option value="caro">{t('Más caros')}</option>
            </select>
          </FilterForm>
          {active.length > 0 && (
            <p className="ma-on">
              {active.map((a) => <Link key={a.to + a.label} href={a.to} scroll={false} aria-label={t('Quitar el filtro {name}', { name: a.label })}>{a.label} <span aria-hidden="true">×</span></Link>)}
              {active.length > 1 && <Link href={href({ orden })} scroll={false} className="all">{t('quitar filtros')}</Link>}
            </p>
          )}
        </div>

        <Filtros n={nFilters} close={tn(r.cars, 'Ver {n} coche', 'Ver {n} coches')}>
          <section>
            <h2>{t('Envío')}</h2>
            <FilterForm action="/mercado" className="mc-destination">
              <Keep q={q} but={['destino','gratis','foto']} />
              <select name="destino" key={f.destino??''} defaultValue={f.destino??''} aria-label={t('País de destino')}>
                <option value="">{t('Todos los destinos')}</option>
                {regionsFor(locale).map(r=><option key={r.code} value={r.code}>{r.name}</option>)}
              </select>
              <label className="check"><input name="gratis" key={f.gratis??'paid'} type="checkbox" value="1" defaultChecked={!!f.gratis}/>{t('Envío gratis')}</label>
              <label className="check"><input name="foto" key={f.foto??'all'} type="checkbox" value="1" defaultChecked={!!f.foto}/>{t('Foto del vendedor')}</label>
              <noscript><button className="btn ghost">{t('Aplicar')}</button></noscript>
            </FilterForm>
          </section>
          {groups.filter((g) => g.rows.length > 0).map((g) => (
            <section key={g.name}>
              <h2>{g.name}</h2>
              <ul>
                {g.rows.map((x) => (
                  <li key={x.key}>
                    {x.n > 0 || x.on
                      ? <Link href={x.to} scroll={false} prefetch={false} aria-current={x.on ? 'true' : undefined}>{x.label} <small>{x.n}</small></Link>
                      : <span>{x.label} <small>0</small></span>}
                  </li>
                ))}
              </ul>
              {g.price && (
                <FilterForm action="/mercado" className="ma-max">
                  <Keep q={q} but={['max']} />
                  <input key={f.max} name="max" inputMode="decimal" maxLength={8} defaultValue={f.max} placeholder={t('Precio máx. €')} aria-label={t('Precio máximo en euros')} />
                  <button className="btn ghost">{t('Aplicar')}</button>
                </FilterForm>
              )}
            </section>
          ))}
        </Filtros>

        <div className="ma-list">
          {r.items.length > 0
            ? <div className="ma-cards">{r.items.map((c, i) => <ShopCard key={c.id} c={c} wished={!!m.wished[c.id]} eager={i < 8}
                precio={precios.get(c.id)} buy={c.pick ? { listing: c.pick, inCart: inCart.has(c.pick) } : null}
                href={carUrl(c.id)+suffix} packaging={c.offer.packaging} photo={c.offer.photo?listingPhoto(c.offer.id,c.offer.photo):undefined}
                exact={orden==='entregado'}
                foot={[orden==='entregado'?t('{price} con envío',{price:money(c.low+c.offer.shipping/100)}):
                  c.offer.shipping?t('+ {price} de envío',{price:money(c.offer.shipping/100)}):t('Envío gratis'),
                  tn(c.sellers,'{n} anuncio','{n} anuncios')].join(' · ')} />)}</div>
            : <p className="empty">{t('No hay anuncios con esos filtros.')} <Link href="/mercado">{t('Ver todos los anuncios')}</Link>.</p>}
          <MorePages page={r.page} pages={r.pages} href={(n) => href({ ...q, pag: n > 1 ? String(n) : undefined })} />
        </div>
      </div>
    </div>
  );
}
