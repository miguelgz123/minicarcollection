import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarCard } from '@/components/ui';
import { CarImage } from '@/components/CarImage';
import { FilterForm } from '@/components/client';
import { Filtros } from '@/components/Filtros';
import { Minigrafico } from '@/components/Minigrafico';
import { PageHead } from '@/components/estilos/PageHead';
import { brandList, COLORS, COUNTRIES, PAGE_SIZE, makerCounts, scope, years, type Car } from '@/lib/queries';
import { all, db } from '@/lib/db';
import { contarVentas, paginaValores, ultimasVentas, ventasDePagina, ordenDe } from '@/lib/mercado-valores.mjs';
import { marcaPorSlug } from '@/lib/marcas.mjs';
import { KIND_LABEL, TIER_LABEL } from '@/lib/format';
import { own } from '@/lib/own';
import { i18n } from '@/lib/i18n';
import '@/app/estilos/historial.css';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mercado de valores') };
}

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const KEYS = ['q', 'year', 'tier', 'series', 'casting', 'img', 'sort', 'clase', 'decada', 'marca', 'color', 'pais', 'venta', 'fab', 'vendidos'];
const DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020];
const historial = (id: string) => `/coche/${encodeURIComponent(id)}/historial`;

// «Mercado de valores» (icono de la gráfica en la barra). Encendida por decisión de Miguel (10 dic 2026); para apagarla:
// FEATURE_TENDENCIAS=0. Misma estructura que Descubrir: todos los modelos del catálogo, cada uno con sus ventas cerradas
// en la web y enlace a su historial (/coche/[id]/historial). Sin eBay, sin estimaciones y sin rellenar huecos.
// Datos y orden en lib/mercado-valores.mjs.
export default async function MercadoDeValores({ searchParams }: { searchParams: SP }) {
  if (process.env.FEATURE_TENDENCIAS === '0') notFound();
  const sp = await searchParams;
  const { t, tn, num, money, date } = await i18n();
  const verVentas = one(sp.ver) === 'ventas';

  const fab = marcaPorSlug(one(sp.fab));
  const clase = one(sp.clase);
  const f = {
    q: one(sp.q).trim(), year: parseInt(one(sp.year), 10) || undefined, tier: own(TIER_LABEL, one(sp.tier)) ? one(sp.tier) : undefined,
    series: one(sp.series) || undefined, casting: one(sp.casting) || undefined, img: one(sp.img) === '1',
    brand: one(sp.marca) || undefined, maker: fab?.name,
    colour: own(COLORS, one(sp.color)) ? one(sp.color) : undefined,
    country: own(COUNTRIES, one(sp.pais)) ? one(sp.pais) : undefined,
    selling: one(sp.venta) === '1',
    decade: DECADES.includes(parseInt(one(sp.decada), 10)) ? parseInt(one(sp.decada), 10) : undefined,
    // Clase de producto como en Descubrir: por defecto, coches 1:64; dentro de un modelo, una serie o un fabricante, todo.
    kind: one(sp.casting) || one(sp.series) || clase === 'todo' || (fab && !clase) ? undefined : own(KIND_LABEL, clase) ? clase : 'car',
  };
  const soloVentas = one(sp.vendidos) === '1';
  const orden = ordenDe(one(sp.sort));
  const pageIn = Math.min(100000, Math.max(1, parseInt(one(sp.page), 10) || 1));

  const res = verVentas ? null : paginaValores(db, scope(f), { orden, soloVentas, page: pageIn, size: PAGE_SIZE });
  const rows = res?.rids.length ? all<Car>(`SELECT * FROM cars WHERE rid IN (${res.rids.map(() => '?').join(',')})`, ...res.rids) : [];
  const porRid = new Map(rows.map((c) => [c.rid, c]));
  const cars = (res?.rids ?? []).map((r) => porRid.get(r)!).filter(Boolean);
  const ventas = ventasDePagina(db, cars.map((c) => c.id));
  // Bloque «Últimas ventas»: arriba en la primera página; la lista entera (50), en su pestaña.
  const ultimas = verVentas ? ultimasVentas(db, 50) : res!.page === 1 ? ultimasVentas(db, 8) : [];
  const ejemplo = ultimas.some((v) => v.ejemplo) || [...ventas.values()].some((v) => v.ejemplo);

  const url = (page = 1, drop?: string, set?: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const k of KEYS) if (k !== drop && one(sp[k])) p.set(k, one(sp[k]));
    for (const [k, v] of Object.entries(set ?? {})) v ? p.set(k, v) : p.delete(k);
    if (page > 1) p.set('page', String(page));
    const s = p.toString();
    return s ? `/tendencias?${s}` : '/tendencias';
  };
  const chips: [string, string][] = [];
  if (f.q) chips.push(['q', `«${f.q}»`]);
  if (soloVentas) chips.push(['vendidos', t('Solo con ventas')]);
  if (f.casting) chips.push(['casting', t('Modelo: {name}', { name: f.casting })]);
  if (f.series) chips.push(['series', t('Serie: {name}', { name: f.series })]);
  if (fab) chips.push(['fab', fab.name]);
  if (f.brand) chips.push(['marca', f.brand]);
  if (f.year) chips.push(['year', t('Año {year}', { year: f.year })]);
  if (f.decade) chips.push(['decada', t('Años {from}–{to}', { from: f.decade, to: f.decade + 9 })]);
  if (f.tier) chips.push(['tier', TIER_LABEL[f.tier] ? t(TIER_LABEL[f.tier]) : f.tier]);
  if (f.img) chips.push(['img', t('Solo con foto')]);
  if (f.colour) chips.push(['color', t('Color: {color}', { color: t(COLORS[f.colour].label).toLowerCase() })]);
  if (f.country) chips.push(['pais', t('Fabricado en {country}', { country: t(COUNTRIES[f.country].label) })]);
  if (f.selling) chips.push(['venta', t('Con vendedores')]);
  if (f.kind && f.kind !== 'car') chips.push(['clase', t(KIND_LABEL[f.kind])]);
  if (clase === 'todo' && !f.casting && !f.series) chips.push(['clase', t('Todo el catálogo')]);
  const nFilters = [soloVentas, f.maker, f.year, f.decade, f.brand, f.tier, f.colour, f.country, f.selling, f.img, !f.casting && !f.series && !fab && f.kind !== 'car'].filter(Boolean).length;
  const keep = (...but: string[]) => KEYS.filter((k) => one(sp[k]) && !but.includes(k)).map((k) => <input key={k} type="hidden" name={k} value={one(sp[k])} />);
  const pick = (key: string, now: string | undefined, opts: [string, string][]) => (
    <ul>
      {opts.map(([v, label]) => <li key={v}><Link href={url(1, undefined, { [key]: now === v ? '' : v })} scroll={false} prefetch={false} aria-current={now === v ? 'true' : undefined}>{label}</Link></li>)}
    </ul>
  );
  const toggle = (key: string, on: boolean, label: string) => (
    <li><Link href={url(1, undefined, { [key]: on ? '' : '1' })} scroll={false} prefetch={false} aria-current={on ? 'true' : undefined}>{label}</Link></li>
  );

  const tabs = (
    <nav className="seg" aria-label={t('Qué ver')}>
      <Link href="/tendencias" className={verVentas ? '' : 'on'} aria-current={verVentas ? undefined : 'page'}>{t('Modelos')}</Link>
      <Link href="/tendencias?ver=ventas" className={verVentas ? 'on' : ''} aria-current={verVentas ? 'page' : undefined}>{t('Últimas ventas')}</Link>
    </nav>
  );
  const aviso = (
    <>
      <p className="hint">{t('Solo ventas cerradas dentro de la web. Sin estimaciones.')} {t('El historial de cada modelo empieza vacío y se llena con cada venta.')}</p>
      {ejemplo && <p className="hv-demo" role="note">{t('Datos de ejemplo: estas ventas son de las cuentas de demostración, no de compradores reales.')}</p>}
    </>
  );

  if (verVentas) {
    return (
      <div className="mq">
        <PageHead title={t('Mercado de valores')} line={(() => {
          const n = contarVentas(db);
          return n > ultimas.length ? t('Las {n} más recientes de {total} ventas', { n: ultimas.length, total: num(n) }) : tn(n, '{n} venta', '{n} ventas');
        })()} action={tabs} />
        {aviso}
        <section className="panel">
          <h2>{t('Últimas ventas')}</h2>
          {ultimas.length === 0 ? <p className="empty">{t('Aún no hay ventas.')}</p> : (
            <div className="table-wrap"><table className="table">
              <thead><tr><th>{t('Modelo')}</th><th>{t('Precio')}</th><th>{t('Fecha')}</th><th><span className="sr">{t('Anuncio')}</span></th></tr></thead>
              <tbody>
                {ultimas.map((v) => (
                  <tr key={v.id}>
                    <td><Link href={historial(v.car.id)}>{v.car.name}</Link> <span className="muted">{v.car.year}</span></td>
                    <td><strong>{money(v.price)}</strong></td>
                    <td className="muted">{date(v.sold_at)}</td>
                    <td><Link href={`/anuncio/${v.id}`} className="muted small">{t('Ver anuncio')}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>
      </div>
    );
  }

  const r = res!;
  const range = { first: num((r.page - 1) * PAGE_SIZE + 1), last: num(Math.min(r.total, r.page * PAGE_SIZE)), total: num(r.total) };
  const linea = r.total === 0 ? t('Sin resultados')
    : `${r.pages > 1 ? t('{first}–{last} de {total} modelos', range) : tn(r.total, '{n} modelo', '{n} modelos')} · ${tn(r.conVentas, '{n} con ventas', '{n} con ventas')}`;

  return (
    <div className="mq">
      <PageHead title={t('Mercado de valores')} live line={linea} action={tabs} />

      <div className="ma-grid">
        <div className="ma-bar">
          <FilterForm action="/tendencias" className="ma-form">
            {keep('q', 'sort')}
            <input key={f.q} name="q" type="search" defaultValue={f.q} placeholder={t('Nombre, marca, serie, color, referencia…')} aria-label={t('Buscar en el catálogo')} />
            <select key={`s${orden}`} name="sort" defaultValue={orden === 'recientes' ? '' : orden} aria-label={t('Orden')}>
              {/* Etiquetas cortas: el selector mide 190 px (mitad de ancho en el móvil). El precio es el de la última venta. */}
              <option value="">{t('Recién vendidos')}</option>
              <option value="ventas">{t('Más ventas')}</option>
              <option value="precio_asc">{t('Más baratos')}</option>
              <option value="precio_desc">{t('Más caros')}</option>
              <option value="nombre">{t('Por nombre')}</option>
            </select>
          </FilterForm>
          {chips.length > 0 && (
            <p className="ma-on" aria-label={t('Filtros activos')}>
              {chips.map(([k, label]) => <Link key={k} href={url(1, k)} scroll={false} aria-label={t('Quitar filtro {label}', { label })}>{label} <span aria-hidden="true">×</span></Link>)}
              {chips.length > 1 && <Link href="/tendencias" className="all">{t('Limpiar todo')}</Link>}
            </p>
          )}
        </div>

        <Filtros n={nFilters} close={tn(r.total, 'Ver {n} modelo', 'Ver {n} modelos')}>
          <section>
            <ul>
              {toggle('vendidos', soloVentas, t('Solo con ventas'))}
              {toggle('venta', f.selling, t('Con vendedores'))}
              {toggle('img', f.img, t('Solo con foto'))}
            </ul>
          </section>
          <section>
            <h2>{t('Fabricante')}</h2>
            <FilterForm action="/tendencias" className="ma-sel">
              {keep('fab', 'casting')}
              <select key={`f${fab?.slug}`} name="fab" defaultValue={fab?.slug ?? ''} aria-label={t('Fabricante')}>
                <option value="">{t('Todos los fabricantes')}</option>
                {makerCounts().filter((x) => x.n).map((x) => <option key={x.slug} value={x.slug}>{`${x.name} (${num(x.n)})`}</option>)}
              </select>
            </FilterForm>
          </section>
          <section><h2>{t('Tipo')}</h2>{pick('tier', f.tier, Object.entries(TIER_LABEL).map(([k, v]) => [k, t(v)]))}</section>
          <section>
            <h2>{t('Marca del coche y año')}</h2>
            <FilterForm action="/tendencias" className="ma-sel">
              {keep('marca', 'year')}
              <select key={`m${f.brand}`} name="marca" defaultValue={f.brand ?? ''} aria-label={t('Marca del coche')}>
                <option value="">{t('Todas las marcas de coche')}</option>
                {brandList().map((b) => <option key={b.brand} value={b.brand}>{b.brand}</option>)}
              </select>
              <select key={`y${f.year}`} name="year" defaultValue={f.year ?? ''} aria-label={t('Año')}>
                <option value="">{t('Todos los años')}</option>
                {years().map((y) => <option key={y}>{y}</option>)}
              </select>
            </FilterForm>
          </section>
          <section>
            <h2>{t('Color')}</h2>
            <ul className="ma-cols">
              {Object.entries(COLORS).map(([k, v]) => (
                <li key={k}><Link href={url(1, undefined, { color: f.colour === k ? '' : k })} scroll={false} prefetch={false} title={t(v.label)} aria-label={t(v.label)} aria-current={f.colour === k ? 'true' : undefined} style={{ background: v.hex }} /></li>
              ))}
            </ul>
          </section>
          <section><h2>{t('Época')}</h2>{pick('decada', f.decade ? String(f.decade) : undefined, DECADES.map((d) => [String(d), d === 1960 ? t('Los originales (1968–69)') : t('Años {d}', { d: String(d).slice(2) })]))}</section>
          <section>
            <h2>{t('Más filtros')}</h2>
            <FilterForm action="/tendencias" className="ma-sel">
              {keep('pais', 'clase')}
              <select key={`p${f.country}`} name="pais" defaultValue={f.country ?? ''} aria-label={t('País de fabricación')}>
                <option value="">{t('Cualquier país')}</option>
                {Object.entries(COUNTRIES).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
              </select>
              {!f.casting && !f.series && (
                <select key={`c${clase}`} name="clase" defaultValue={clase} aria-label={t('Clase de producto')}>
                  <option value="">{fab ? t('Todas las clases') : t('Coches 1:64')}</option>
                  <option value="monster">{t('Monster trucks')}</option>
                  <option value="other">{t('Otros productos')}</option>
                  <option value="todo">{t('Todo el catálogo')}</option>
                </select>
              )}
            </FilterForm>
          </section>
        </Filtros>

        <div className="ma-list">
          {aviso}
          {ultimas.length > 0 && (
            <section className="mv-ult" aria-labelledby="mv-ult-h">
              <h2 id="mv-ult-h">{t('Últimas ventas')} <Link href="/tendencias?ver=ventas" className="small">{t('Ver todas')}</Link></h2>
              <ol>
                {ultimas.map((v) => (
                  <li key={v.id}>
                    <Link href={historial(v.car.id)}>
                      <span className="mv-ult-img"><CarImage src={v.car.image_url} alt="" color={v.car.color} width={160} /></span>
                      <b>{v.car.name}</b>
                      <span><strong>{money(v.price)}</strong> · <span className="muted">{date(v.sold_at)}</span></span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <div className="grid">
            {cars.map((c, i) => {
              const v = ventas.get(c.id);
              return (
                <CarCard key={c.id} car={c} eager={i < 8} href={historial(c.id)}>
                  {v ? (
                    <span className="mv-foot">
                      <span className="mv-fig">
                        <strong>{money(v.ultimo)}</strong>
                        <span className="muted small">{tn(v.n, '{n} venta', '{n} ventas')} · {date(v.fecha)}</span>
                      </span>
                      <Minigrafico puntos={v.puntos} />
                    </span>
                  ) : <span className="muted small">{t('Sin ventas todavía')}</span>}
                </CarCard>
              );
            })}
          </div>
          {r.total === 0 && (
            <div className="empty">
              <p><strong>{soloVentas ? t('Ningún modelo con esos filtros tiene ventas todavía.') : t('No hemos encontrado ningún coche con esa búsqueda.')}</strong></p>
              {chips.length > 0 && <p><Link href={url(1, chips[chips.length - 1][0])}>{t('quita el último filtro')}</Link></p>}
            </div>
          )}
          {r.pages > 1 && (
            <nav className="pager" aria-label={t('Paginación')}>
              {r.page > 1 ? <Link href={url(r.page - 1)} className="btn ghost">{t('← Anterior')}</Link> : <span />}
              <span className="muted">{t('Página {page} de {pages}', { page: r.page, pages: num(r.pages) })}</span>
              {r.page < r.pages ? <Link href={url(r.page + 1)} className="btn ghost">{t('Siguiente →')}</Link> : <span />}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
