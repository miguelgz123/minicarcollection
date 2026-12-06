import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard, ModelCard } from '@/components/ui';
import { Desplegable, FilterForm } from '@/components/client';
import { brandList, COLORS, COUNTRIES, PAGE_SIZE, currentYear, kindCounts, marks, searchCars, seriesContext, searchModels, topSeries, years } from '@/lib/queries';
import { KIND_LABEL, TIER_LABEL } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { own } from '@/lib/own';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Catálogo') };
}

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const KEYS = ['q', 'year', 'tier', 'series', 'casting', 'img', 'sort', 'vista', 'clase', 'decada', 'marca', 'color', 'pais', 'venta', 'mio'];
const BRANDS = ['Porsche', 'Nissan', 'Ferrari', 'Lamborghini', 'Ford', 'Chevrolet', 'Dodge', 'Volkswagen', 'Honda', 'Toyota', 'BMW', 'Mercedes-Benz', 'Mazda', 'McLaren', 'Shelby', 'Pontiac'];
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
    colour: own(COLORS, one(sp.color)) ? one(sp.color) : undefined,
    country: own(COUNTRIES, one(sp.pais)) ? one(sp.pais) : undefined,
    selling: one(sp.venta) === '1',
    mine: user && own(MINE, one(sp.mio)) ? one(sp.mio) : undefined,
    userId: user?.id,
    decade: DECADES.includes(parseInt(one(sp.decada), 10)) ? parseInt(one(sp.decada), 10) : undefined,
  };
  // Clase de producto: por defecto solo coches 1:64. Dentro de un modelo o una serie no se filtra.
  const clase = one(sp.clase);
  const kind = f.casting || f.series || clase === 'todo' ? undefined : own(KIND_LABEL, clase) ? clase : 'car';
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
    return s ? `/catalogo?${s}` : '/catalogo';
  };
  const chips: [string, string][] = [];
  if (f.q) chips.push(['q', `«${f.q}»`]);
  if (f.casting) chips.push(['casting', t('Modelo: {name}', { name: f.casting })]);
  if (f.series) chips.push(['series', t('Serie: {name}', { name: f.series })]);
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
  // Filtros que viven dentro del desplegable, para avisar de cuántos hay puestos.
  const nFilters = [f.year, f.brand, f.tier, f.colour, f.country, f.mine, f.selling, f.img, !f.casting && !f.series && kind !== 'car'].filter(Boolean).length;
  const first = (res.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(res.total, res.page * PAGE_SIZE);
  const range = { first: num(first), last: num(last), total: num(res.total) };

  return (
    <>
      <div className="sec-head cat-head">
        <h1>{t('Catálogo')}</h1>
        <nav className="tabs search-tabs" aria-label={t('Qué buscar')}>
          <Link href="/catalogo" className="on" aria-current="page">{t('Coches')}</Link>
          <Link href={f.q ? `/usuarios?q=${encodeURIComponent(f.q)}` : '/usuarios'}>{t('Coleccionistas')}</Link>
        </nav>
      </div>
      <FilterForm action="/catalogo" className="filters fbar">
        <input name="q" type="search" defaultValue={f.q} placeholder={t('Nombre, serie, color, Toy #…')} aria-label={t('Buscar en el catálogo')} />
        <Desplegable label={<>{t('Filtros')}{nFilters > 0 && <b>{nFilters}</b>}</>}>
          <div className="drop-grid">
            <label>{t('Año')}
              <select name="year" defaultValue={f.year ?? ''}>
                <option value="">{t('Todos los años')}</option>
                {years().map((y) => <option key={y}>{y}</option>)}
              </select>
            </label>
            <label>{t('Marca')}
              <select name="marca" defaultValue={f.brand ?? ''}>
                <option value="">{t('Todas las marcas')}</option>
                {brandList().map((b) => <option key={b.brand} value={b.brand}>{b.brand}</option>)}
              </select>
            </label>
            <label>{t('Tipo')}
              <select name="tier" defaultValue={f.tier ?? ''}>
                <option value="">{t('Todos los tipos')}</option>
                {Object.entries(TIER_LABEL).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
              </select>
            </label>
            <label>{t('Color')}
              <select name="color" defaultValue={f.colour ?? ''}>
                <option value="">{t('Todos los colores')}</option>
                {Object.entries(COLORS).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
              </select>
            </label>
            <label>{t('País de fabricación')}
              <select name="pais" defaultValue={f.country ?? ''}>
                <option value="">{t('Cualquier país')}</option>
                {Object.entries(COUNTRIES).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
              </select>
            </label>
            {!f.casting && !f.series && (
              <label>{t('Clase de producto')}
                <select name="clase" defaultValue={clase}>
                  <option value="">{t('Coches 1:64')}</option>
                  <option value="monster">{t('Monster trucks')}</option>
                  <option value="other">{t('Otros productos')}</option>
                  <option value="todo">{t('Todo el catálogo')}</option>
                </select>
              </label>
            )}
            {user && (
              <label>{t('Mi colección')}
                <select name="mio" defaultValue={f.mine ?? ''}>
                  <option value="">{t('Los tenga o no')}</option>
                  {Object.entries(MINE).map(([k, v]) => <option key={k} value={k}>{t(v)}</option>)}
                </select>
              </label>
            )}
            <p className="drop-checks">
              <label className="check"><input type="checkbox" name="venta" value="1" defaultChecked={f.selling} /> {t('Con vendedores')}</label>
              <label className="check"><input type="checkbox" name="img" value="1" defaultChecked={f.img} /> {t('Solo con foto')}</label>
            </p>
          </div>
        </Desplegable>
        <select name="sort" defaultValue={f.sort ?? ''} aria-label={t('Orden')}>
          <option value="">{byModel ? t('Orden: más versiones') : t('Orden: relevancia')}</option>
          <option value="recientes">{t('Más recientes')}</option>
          <option value="antiguos">{t('Más antiguos')}</option>
          <option value="nombre">{t('Por nombre')}</option>
        </select>
        {f.series && <input type="hidden" name="series" value={f.series} />}
        {f.casting && <input type="hidden" name="casting" value={f.casting} />}
        {one(sp.vista) && <input type="hidden" name="vista" value={one(sp.vista)} />}
        {f.decade && <input type="hidden" name="decada" value={f.decade} />}
        <button className="btn">{t('Buscar')}</button>
      </FilterForm>

      {browsing && (
        <nav className="explore-bar" aria-label={t('Explorar el catálogo')}>
          <span>{t('Explorar por')}</span>
          <Desplegable label={t('Lo último')}>
            <p className="chips">
              <Link href="/novedades">{t('Novedades {year}', { year: thisYear })}</Link>
              <Link href={`/novedades?anio=${thisYear + 1}`}>{t('Anunciados {year}', { year: thisYear + 1 })}</Link>
              <Link href={`/catalogo?tier=sth&vista=versiones&sort=recientes`}>Super Treasure Hunts</Link>
              <Link href={`/catalogo?tier=th&vista=versiones&sort=recientes`}>Treasure Hunts</Link>
              <Link href={`/catalogo?tier=rlc&vista=versiones&sort=recientes`}>Red Line Club</Link>
              <Link href={`/catalogo?tier=premium&year=${thisYear}&vista=versiones`}>Premium {thisYear}</Link>
            </p>
          </Desplegable>
          <Desplegable label={t('Marca')}>
            <p className="chips">{BRANDS.map((b) => <Link key={b} href={`/catalogo?marca=${encodeURIComponent(b)}`}>{b}</Link>)}</p>
          </Desplegable>
          <Desplegable label={t('Color')}>
            <p className="chips">
              {Object.entries(COLORS).map(([k, v]) => (
                <Link key={k} href={`/catalogo?color=${k}`}><i className="sw" style={{ background: v.hex }} />{t(v.label)}</Link>
              ))}
            </p>
          </Desplegable>
          <Desplegable label={t('Época')}>
            <p className="chips">
              {DECADES.map((d) => <Link key={d} href={`/catalogo?decada=${d}`}>{d === 1960 ? t('Los originales (1968–69)') : t('Años {d}', { d: String(d).slice(2) })}</Link>)}
            </p>
          </Desplegable>
          <Desplegable label={t('Series de {year}', { year: thisYear })}>
            <p className="chips">
              {topSeries(thisYear, 12).map((s) => (
                <Link key={s.series} href={`/catalogo?series=${encodeURIComponent(s.series)}&year=${thisYear}`}>{s.series} <span className="count">{s.n}</span></Link>
              ))}
            </p>
          </Desplegable>
        </nav>
      )}

      <div className="result-bar">
        <p className="muted" role="status">
          {res.total === 0 ? t('Sin resultados') : res.pages > 1
            ? (byModel ? t('{first}–{last} de {total} modelos', range) : t('{first}–{last} de {total} versiones', range))
            : (byModel ? tn(res.total, '{n} modelo', '{n} modelos') : tn(res.total, '{n} versión', '{n} versiones'))}
        </p>
        {ctx && f.year && (
          <p className="series-have">
            <span className={`bar${ctx.have >= ctx.total ? ' done' : ''}`}><i style={{ width: `${Math.max(2, (ctx.have / ctx.total) * 100)}%` }} /></span>
            {ctx.have >= ctx.total ? t('✓ Serie completa') : t('Tienes {have} de {total}', { have: ctx.have, total: ctx.total })}
          </p>
        )}
        {!f.casting && !f.series && res.total > 0 && (
          <p className="seg" role="group" aria-label={t('Agrupar resultados')}>
            <Link href={url(1, 'vista')} className={byModel ? 'on' : ''} aria-current={byModel ? 'true' : undefined}>{t('Por modelo')}</Link>
            <Link href={url(1, undefined, { vista: 'versiones' })} className={byModel ? '' : 'on'} aria-current={byModel ? undefined : 'true'}>{t('Todas las versiones')}</Link>
          </p>
        )}
        {chips.length > 0 && (
          <ul className="chips" aria-label={t('Filtros activos')}>
            {chips.map(([k, label]) => (
              <li key={k}>
                <Link href={url(1, k)} aria-label={t('Quitar filtro {label}', { label })}>{label} <span aria-hidden="true">✕</span></Link>
              </li>
            ))}
            {chips.length > 1 && <li><Link href="/catalogo" className="clear">{t('Limpiar todo')}</Link></li>}
          </ul>
        )}
      </div>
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
          <ModelCard key={m.casting} m={m} eager={i < 8} href={url(1, 'vista', { casting: m.casting, q: '', sort: '' })} />
        ))}
        {cars.map((c, i) => <CarCard key={c.id} car={c} marks={m} eager={i < 8} />)}
      </div>
      {res.total === 0 && (
        <div className="empty">
          <p><strong>{t('No hemos encontrado ningún coche con esa búsqueda.')}</strong></p>
          <p><Link href="/sugerir">{t('¿Falta un coche en el catálogo? Avísanos')}</Link></p>
          <p>
            {t('Prueba con menos palabras o con el nombre en inglés, que es como figura en el catálogo')}
            {chips.length > 1 && <>{t(', o')} <Link href={url(1, chips[chips.length - 1][0])}>{t('quita el último filtro')}</Link></>}.
          </p>
          <p className="chips center">
            {['Skyline', 'Bone Shaker', 'Camaro', 'Porsche 911', 'Twin Mill'].map((s) => (
              <Link key={s} href={`/catalogo?q=${encodeURIComponent(s)}`}>{s}</Link>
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
    </>
  );
}
