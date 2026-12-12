import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard, ModelCard } from '@/components/ui';
import { FilterForm } from '@/components/client';
import { Filtros } from '@/components/Filtros';
import { PageHead } from '@/components/estilos/PageHead';
import { brandList, COLORS, COUNTRIES, PAGE_SIZE, currentYear, kindCounts, makerCounts, marks, searchCars, seriesContext, searchModels, topSeries, years } from '@/lib/queries';
import { marcaPorSlug, slugDeMarca } from '@/lib/marcas.mjs';
import { KIND_LABEL, TIER_LABEL } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { own } from '@/lib/own';
import { claveModelo, preciosModelosDe, preciosTarjetasDe } from '@/lib/precios';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Descubrir') };
}

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const KEYS = ['q', 'year', 'tier', 'series', 'casting', 'img', 'sort', 'vista', 'clase', 'decada', 'marca', 'color', 'pais', 'venta', 'mio', 'fab'];
const MINE: Record<string, string> = { tengo: 'Los que tengo', falta: 'Los que me faltan', deseo: 'En mi lista de deseos' };
const DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020];

export default async function Catalogo({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const user = await currentUser();
  const { t, tn, num } = await i18n();
  const f = {
    q: one(sp.q).trim(), year: parseInt(one(sp.year), 10) || undefined, tier: own(TIER_LABEL, one(sp.tier)) ? one(sp.tier) : undefined,
    series: one(sp.series) || undefined, casting: one(sp.casting) || undefined, img: one(sp.img) === '1',
    sort: one(sp.sort) || undefined, page: Math.min(100000, Math.max(1, parseInt(one(sp.page), 10) || 1)),
    brand: one(sp.marca) || undefined,
    maker: marcaPorSlug(one(sp.fab))?.name,
    colour: own(COLORS, one(sp.color)) ? one(sp.color) : undefined,
    country: own(COUNTRIES, one(sp.pais)) ? one(sp.pais) : undefined,
    selling: one(sp.venta) === '1',
    mine: user && own(MINE, one(sp.mio)) ? one(sp.mio) : undefined,
    userId: user?.id,
    decade: DECADES.includes(parseInt(one(sp.decada), 10)) ? parseInt(one(sp.decada), 10) : undefined,
  };
  // Clase de producto: por defecto solo coches 1:64. Dentro de un modelo, una serie o un fabricante no se filtra
  // (Maisto o Bburago hacen sobre todo escalas mayores, que el importador clasifica como «otros»).
  const fab = marcaPorSlug(one(sp.fab));
  const clase = one(sp.clase);
  const kind = f.casting || f.series || clase === 'todo' || (fab && !clase) ? undefined : own(KIND_LABEL, clase) ? clase : 'car';
  const fabN = fab ? makerCounts().find((x) => x.slug === fab.slug)?.n ?? 0 : 0;
  Object.assign(f, { kind });
  const counts = kind ? kindCounts(f) : null;
  const elsewhere = counts ? Object.entries(counts).filter(([k, n]) => k !== kind && n > 0) : [];
  // Por defecto se agrupa por modelo; dentro de un modelo o una serie, o si se pide, se listan versiones.
  const wantModels = !f.casting && !f.series && one(sp.vista) !== 'versiones';
  const grouped = wantModels ? searchModels(f, user?.id) : null;
  const byModel = !!grouped && grouped.total > 1;
  const flat = byModel ? null : searchCars(f);
  const res = byModel ? grouped! : flat!;
  const cars = flat?.cars ?? [];
  // Mediana de referencia de toda la página en una lectura (caché de eBay o anuncios propios): nunca llama a eBay.
  const precios = preciosTarjetasDe(cars.map((c) => c.id));
  const preciosModelo = byModel ? preciosModelosDe(grouped!.models) : new Map();
  const m = marks(user?.id, cars.map((c) => c.id));
  // Sin ningún filtro, el catálogo empieza proponiendo por dónde explorar.
  const browsing = !KEYS.some((k) => one(sp[k])) && f.page === 1;
  const thisYear = currentYear();
  const ctx = user && f.series ? seriesContext(user.id, { series: f.series, year: f.year ?? null }) : null;
  /** URL del catálogo con los filtros actuales, quitando `drop` y fijando la página. */
  const url = (page = 1, drop?: string, set?: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const k of KEYS) if (k !== drop && one(sp[k])) p.set(k, one(sp[k]));
    for (const [k, v] of Object.entries(set ?? {})) v ? p.set(k, v) : p.delete(k);
    if (page > 1) p.set('page', String(page));
    const s = p.toString();
    return s ? `/descubrir?${s}` : '/descubrir';
  };
  const chips: [string, string][] = [];
  if (f.q) chips.push(['q', `«${f.q}»`]);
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
  if (f.mine) chips.push(['mio', t(MINE[f.mine])]);
  if (kind && kind !== 'car') chips.push(['clase', t(KIND_LABEL[kind])]);
  if (clase === 'todo' && !f.casting && !f.series) chips.push(['clase', t('Todo el catálogo')]);
  // Filtros de la columna, para avisar en el móvil de cuántos hay puestos.
  const nFilters = [f.maker, f.year, f.decade, f.brand, f.tier, f.colour, f.country, f.mine, f.selling, f.img, !f.casting && !f.series && !fab && kind !== 'car'].filter(Boolean).length;
  const first = (res.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(res.total, res.page * PAGE_SIZE);
  const range = { first: num(first), last: num(last), total: num(res.total) };

  /** Lo ya elegido, para que un formulario no lo pierda. */
  const keep = (...but: string[]) => KEYS.filter((k) => one(sp[k]) && !but.includes(k)).map((k) => <input key={k} type="hidden" name={k} value={one(sp[k])} />);
  /** Opciones de un filtro: pulsar la elegida la quita. */
  const pick = (key: string, now: string | undefined, rows: [string, string][]) => (
    <ul>
      {rows.map(([v, label]) => <li key={v}><Link href={url(1, undefined, { [key]: now === v ? '' : v })} scroll={false} prefetch={false} aria-current={now === v ? 'true' : undefined}>{label}</Link></li>)}
    </ul>
  );

  return (
    <div className="mq">
      <PageHead title={t('Descubrir')} live
        line={res.total === 0 ? t('Sin resultados') : res.pages > 1
          ? (byModel ? t('{first}–{last} de {total} modelos', range) : t('{first}–{last} de {total} versiones', range))
          : (byModel ? tn(res.total, '{n} modelo', '{n} modelos') : tn(res.total, '{n} versión', '{n} versiones'))}
        action={
          <nav className="seg" aria-label={t('Qué buscar')}>
            <Link href="/descubrir" className="on" aria-current="page">{t('Coches')}</Link>
            <Link href={f.q ? `/usuarios?q=${encodeURIComponent(f.q)}` : '/usuarios'}>{t('Coleccionistas')}</Link>
          </nav>
        } />

      <div className="ma-grid">
        <div className="ma-bar">
          <FilterForm action="/descubrir" className="ma-form">
            {keep('q', 'sort')}
            <input key={f.q} name="q" type="search" defaultValue={f.q} placeholder={t('Nombre, marca, serie, color, referencia…')} aria-label={t('Buscar en el catálogo')} />
            <select key={`s${f.sort}`} name="sort" defaultValue={f.sort ?? ''} aria-label={t('Orden')}>
              <option value="">{byModel ? t('Orden: más versiones') : t('Orden: relevancia')}</option>
              <option value="recientes">{t('Más recientes')}</option>
              <option value="antiguos">{t('Más antiguos')}</option>
              <option value="nombre">{t('Por nombre')}</option>
            </select>
          </FilterForm>
          {chips.length > 0 && (
            <p className="ma-on" aria-label={t('Filtros activos')}>
              {chips.map(([k, label]) => <Link key={k} href={url(1, k)} scroll={false} aria-label={t('Quitar filtro {label}', { label })}>{label} <span aria-hidden="true">×</span></Link>)}
              {chips.length > 1 && <Link href="/descubrir" className="all">{t('Limpiar todo')}</Link>}
            </p>
          )}
          {browsing && (
            <nav className="ma-quick" aria-label={t('Explorar el catálogo')}>
              <Link href="/novedades?ver=lanzamientos">{t('Novedades {year}', { year: thisYear })}</Link>
              <Link href={`/novedades?anio=${thisYear + 1}`}>{t('Anunciados {year}', { year: thisYear + 1 })}</Link>
              {topSeries(thisYear, 8).map((s) => <Link key={s.series} href={`/descubrir?series=${encodeURIComponent(s.series)}&year=${thisYear}`}>{s.series}</Link>)}
            </nav>
          )}
        </div>

        <Filtros n={nFilters} close={byModel ? tn(res.total, 'Ver {n} modelo', 'Ver {n} modelos') : tn(res.total, 'Ver {n} versión', 'Ver {n} versiones')}>
          {!f.casting && !f.series && res.total > 0 && (
            <p className="seg wide" role="group" aria-label={t('Agrupar resultados')}>
              <Link href={url(1, 'vista')} scroll={false} className={byModel ? 'on' : ''} aria-current={byModel ? 'true' : undefined}>{t('Por modelo')}</Link>
              <Link href={url(1, undefined, { vista: 'versiones' })} scroll={false} className={byModel ? '' : 'on'} aria-current={byModel ? undefined : 'true'}>{t('Versiones')}</Link>
            </p>
          )}
          <section>
            <ul>
              <li><Link href={url(1, undefined, { venta: f.selling ? '' : '1' })} scroll={false} prefetch={false} aria-current={f.selling ? 'true' : undefined}>{t('Con vendedores')}</Link></li>
              <li><Link href={url(1, undefined, { img: f.img ? '' : '1' })} scroll={false} prefetch={false} aria-current={f.img ? 'true' : undefined}>{t('Solo con foto')}</Link></li>
            </ul>
          </section>
          <section>
            <h2>{t('Fabricante')}</h2>
            <FilterForm action="/descubrir" className="ma-sel">
              {keep('fab', 'casting')}
              <select key={`f${fab?.slug}`} name="fab" defaultValue={fab?.slug ?? ''} aria-label={t('Fabricante')}>
                <option value="">{t('Todos los fabricantes')}</option>
                {makerCounts().map((x) => <option key={x.slug} value={x.slug}>{x.n ? `${x.name} (${num(x.n)})` : t('{name} (en construcción)', { name: x.name })}</option>)}
              </select>
            </FilterForm>
            <p className="muted"><Link href="/marcas">{t('Ver todos los fabricantes')}</Link></p>
          </section>
          <section><h2>{t('Tipo')}</h2>{pick('tier', f.tier, Object.entries(TIER_LABEL).map(([k, v]) => [k, t(v)]))}</section>
          <section>
            <h2>{t('Marca del coche y año')}</h2>
            <FilterForm action="/descubrir" className="ma-sel">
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
          {user && <section><h2>{t('Mi colección')}</h2>{pick('mio', f.mine, Object.entries(MINE).map(([k, v]) => [k, t(v)]))}</section>}
          <section>
            <h2>{t('Más filtros')}</h2>
            <FilterForm action="/descubrir" className="ma-sel">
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
          {fab && !fab.fuente && (
            <p className="hint">
              {fabN ? t('{name} no tiene un catálogo abierto del que partir: estas fichas las han añadido coleccionistas.', { name: fab.name }) : t('Catálogo de {name} en construcción.', { name: fab.name })}{' '}
              <Link href={`/garaje/nuevo?marca=${fab.slug}`}>{t('Añade el tuyo')}</Link>
            </p>
          )}
          {ctx && f.year && (
            <p className="series-have">
              <span className={`bar${ctx.have >= ctx.total ? ' done' : ''}`}><i style={{ width: `${Math.max(2, (ctx.have / ctx.total) * 100)}%` }} /></span>
              {ctx.have >= ctx.total ? t('✓ Serie completa') : t('Tienes {have} de {total}', { have: ctx.have, total: ctx.total })}
            </p>
          )}
          {elsewhere.length > 0 && (f.q || res.total === 0) && (
            <p className="hint">
              {t('También hay resultados fuera de {kind}:', { kind: t(KIND_LABEL[kind!]).toLowerCase() })}{' '}
              {elsewhere.map(([k, n], i) => (
                <span key={k}>{i > 0 && ' · '}<Link href={url(1, undefined, { clase: k })}>{t('{n} en {kind}', { n: num(n), kind: t(KIND_LABEL[k]).toLowerCase() })}</Link></span>
              ))}
            </p>
          )}
          {!byModel && res.total > 0 && !user && (
            <p className="hint">{t('Pulsa')} <strong>+</strong> {t('para guardar un coche en tu garaje, o el corazón si es uno que quieres conseguir.')}</p>
          )}
          <div className="grid">
            {byModel && grouped!.models.map((m, i) => (
              <ModelCard key={`${m.maker}|${m.casting}`} m={m} eager={i < 8} precio={preciosModelo.get(claveModelo(m))} href={url(1, 'vista', { casting: m.casting, fab: slugDeMarca(m.maker) ?? '', q: '', sort: '' })} />
            ))}
            {cars.map((c, i) => <CarCard key={c.id} car={c} marks={m} eager={i < 8} precio={precios.get(c.id)} />)}
          </div>
          {res.total === 0 && (
            <div className="empty">
              {fab && fabN === 0
                ? <p><strong>{t('Catálogo en construcción: añade el tuyo.')}</strong> <Link href={`/garaje/nuevo?marca=${fab.slug}`}>{t('Añadir un {name}', { name: fab.name })}</Link></p>
                : <p><strong>{t('No hemos encontrado ningún coche con esa búsqueda.')}</strong></p>}
              <p><Link href="/sugerir">{t('¿Falta un coche en el catálogo? Avísanos')}</Link></p>
              <p>
                {t('Prueba con menos palabras o con el nombre en inglés, que es como figura en el catálogo')}
                {chips.length > 1 && <>{t(', o')} <Link href={url(1, chips[chips.length - 1][0])}>{t('quita el último filtro')}</Link></>}.
              </p>
              <p className="chips center">
                {['Skyline', 'Bone Shaker', 'Camaro', 'Porsche 911', 'Twin Mill'].map((s) => (
                  <Link key={s} href={`/descubrir?q=${encodeURIComponent(s)}`}>{s}</Link>
                ))}
              </p>
            </div>
          )}
          {res.pages > 1 && (
            <nav className="pager" aria-label={t('Paginación')}>
              {res.page > 1 ? <Link href={url(res.page - 1)} className="btn ghost">{t('← Anterior')}</Link> : <span />}
              <span className="muted">{t('Página {page} de {pages}', { page: res.page, pages: num(res.pages) })}</span>
              {res.page < res.pages ? <Link href={url(res.page + 1)} className="btn ghost">{t('Siguiente →')}</Link> : <span />}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
