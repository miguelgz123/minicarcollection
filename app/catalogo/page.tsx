import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard, ModelCard } from '@/components/ui';
import { FilterForm } from '@/components/client';
import { brandList, PAGE_SIZE, currentYear, kindCounts, marks, searchCars, seriesContext, searchModels, topSeries, years } from '@/lib/queries';
import { KIND_LABEL, TIER_LABEL, num } from '@/lib/format';
import { currentUser } from '@/lib/auth';

export const metadata: Metadata = { title: 'Catálogo' };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
const KEYS = ['q', 'year', 'tier', 'series', 'casting', 'img', 'sort', 'vista', 'clase', 'decada', 'marca'];
const BRANDS = ['Porsche', 'Nissan', 'Ferrari', 'Lamborghini', 'Ford', 'Chevrolet', 'Dodge', 'Volkswagen', 'Honda', 'Toyota', 'BMW', 'Mercedes-Benz', 'Mazda', 'McLaren', 'Shelby', 'Pontiac'];
const DECADES = [1960, 1970, 1980, 1990, 2000, 2010, 2020];

export default async function Catalogo({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const user = await currentUser();
  const f = {
    q: one(sp.q).trim(), year: parseInt(one(sp.year), 10) || undefined, tier: one(sp.tier) || undefined,
    series: one(sp.series) || undefined, casting: one(sp.casting) || undefined, img: one(sp.img) === '1',
    sort: one(sp.sort) || undefined, page: parseInt(one(sp.page), 10) || 1,
    brand: one(sp.marca) || undefined,
    decade: DECADES.includes(parseInt(one(sp.decada), 10)) ? parseInt(one(sp.decada), 10) : undefined,
  };
  // Clase de producto: por defecto solo coches 1:64. Dentro de un modelo o una serie no se filtra.
  const clase = one(sp.clase);
  const kind = f.casting || f.series || clase === 'todo' ? undefined : KIND_LABEL[clase] ? clase : 'car';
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
  if (f.casting) chips.push(['casting', `Modelo: ${f.casting}`]);
  if (f.series) chips.push(['series', `Serie: ${f.series}`]);
  if (f.brand) chips.push(['marca', f.brand]);
  if (f.year) chips.push(['year', `Año ${f.year}`]);
  if (f.decade) chips.push(['decada', `Años ${f.decade}–${f.decade + 9}`]);
  if (f.tier) chips.push(['tier', TIER_LABEL[f.tier] ?? f.tier]);
  if (f.img) chips.push(['img', 'Solo con foto']);
  if (kind && kind !== 'car') chips.push(['clase', KIND_LABEL[kind]]);
  if (clase === 'todo' && !f.casting && !f.series) chips.push(['clase', 'Todo el catálogo']);
  const unit = byModel ? ['modelo', 'modelos'] : ['versión', 'versiones'];
  const first = (res.page - 1) * PAGE_SIZE + 1;
  const last = Math.min(res.total, res.page * PAGE_SIZE);

  return (
    <>
      <h1>Catálogo</h1>
      <FilterForm action="/catalogo">
        <input name="q" type="search" defaultValue={f.q} placeholder="Nombre, serie, color, Toy #…" aria-label="Buscar en el catálogo" />
        <select name="year" defaultValue={f.year ?? ''} aria-label="Año">
          <option value="">Todos los años</option>
          {years().map((y) => <option key={y}>{y}</option>)}
        </select>
        <select name="marca" defaultValue={f.brand ?? ''} aria-label="Marca">
          <option value="">Todas las marcas</option>
          {brandList().map((b) => <option key={b.brand} value={b.brand}>{b.brand}</option>)}
        </select>
        <select name="tier" defaultValue={f.tier ?? ''} aria-label="Tipo">
          <option value="">Todos los tipos</option>
          {Object.entries(TIER_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        {!f.casting && !f.series && (
          <select name="clase" defaultValue={clase} aria-label="Clase de producto">
            <option value="">Coches 1:64</option>
            <option value="monster">Monster trucks</option>
            <option value="other">Otros productos</option>
            <option value="todo">Todo el catálogo</option>
          </select>
        )}
        <select name="sort" defaultValue={f.sort ?? ''} aria-label="Orden">
          <option value="">{byModel ? 'Orden: más versiones' : 'Orden: relevancia'}</option>
          <option value="recientes">Más recientes</option>
          <option value="antiguos">Más antiguos</option>
          <option value="nombre">Por nombre</option>
        </select>
        <label className="check"><input type="checkbox" name="img" value="1" defaultChecked={f.img} /> Solo con foto</label>
        {f.series && <input type="hidden" name="series" value={f.series} />}
        {f.casting && <input type="hidden" name="casting" value={f.casting} />}
        {one(sp.vista) && <input type="hidden" name="vista" value={one(sp.vista)} />}
        {f.decade && <input type="hidden" name="decada" value={f.decade} />}
        <button className="btn">Buscar</button>
      </FilterForm>

      {browsing && (
        <section className="explore" aria-label="Explorar el catálogo">
          <div>
            <h2>Lo último</h2>
            <p className="chips">
              <Link href={`/catalogo?year=${thisYear}&sort=recientes`}>Novedades {thisYear}</Link>
              <Link href={`/catalogo?year=${thisYear + 1}`}>Anunciados {thisYear + 1}</Link>
              <Link href={`/catalogo?tier=sth&vista=versiones&sort=recientes`}>Super Treasure Hunts</Link>
              <Link href={`/catalogo?tier=th&vista=versiones&sort=recientes`}>Treasure Hunts</Link>
              <Link href={`/catalogo?tier=rlc&vista=versiones&sort=recientes`}>Red Line Club</Link>
              <Link href={`/catalogo?tier=premium&year=${thisYear}&vista=versiones`}>Premium {thisYear}</Link>
            </p>
          </div>
          <div>
            <h2>Por marca</h2>
            <p className="chips">{BRANDS.map((b) => <Link key={b} href={`/catalogo?marca=${encodeURIComponent(b)}`}>{b}</Link>)}</p>
          </div>
          <div>
            <h2>Por época</h2>
            <p className="chips">
              {DECADES.map((d) => <Link key={d} href={`/catalogo?decada=${d}`}>{d === 1960 ? 'Los originales (1968–69)' : `Años ${String(d).slice(2)}`}</Link>)}
            </p>
          </div>
          <div>
            <h2>Series de {thisYear}</h2>
            <p className="chips">
              {topSeries(thisYear, 12).map((s) => (
                <Link key={s.series} href={`/catalogo?series=${encodeURIComponent(s.series)}&year=${thisYear}`}>{s.series} <span className="count">{s.n}</span></Link>
              ))}
            </p>
          </div>
        </section>
      )}

      <div className="result-bar">
        <p className="muted" role="status">
          {res.total === 0 ? 'Sin resultados' : res.pages > 1
            ? `${num(first)}–${num(last)} de ${num(res.total)} ${unit[1]}`
            : `${num(res.total)} ${res.total === 1 ? unit[0] : unit[1]}`}
        </p>
        {ctx && f.year && (
          <p className="series-have">
            <span className={`bar${ctx.have >= ctx.total ? ' done' : ''}`}><i style={{ width: `${Math.max(2, (ctx.have / ctx.total) * 100)}%` }} /></span>
            {ctx.have >= ctx.total ? '✓ Serie completa' : `Tienes ${ctx.have} de ${ctx.total}`}
          </p>
        )}
        {!f.casting && !f.series && res.total > 0 && (
          <p className="seg" role="group" aria-label="Agrupar resultados">
            <Link href={url(1, 'vista')} className={byModel ? 'on' : ''} aria-current={byModel ? 'true' : undefined}>Por modelo</Link>
            <Link href={url(1, undefined, { vista: 'versiones' })} className={byModel ? '' : 'on'} aria-current={byModel ? undefined : 'true'}>Todas las versiones</Link>
          </p>
        )}
        {chips.length > 0 && (
          <ul className="chips" aria-label="Filtros activos">
            {chips.map(([k, label]) => (
              <li key={k}>
                <Link href={url(1, k)} aria-label={`Quitar filtro ${label}`}>{label} <span aria-hidden="true">✕</span></Link>
              </li>
            ))}
            {chips.length > 1 && <li><Link href="/catalogo" className="clear">Limpiar todo</Link></li>}
          </ul>
        )}
      </div>
      {elsewhere.length > 0 && (f.q || res.total === 0) && (
        <p className="hint">
          También hay resultados fuera de {KIND_LABEL[kind!].toLowerCase()}:{' '}
          {elsewhere.map(([k, n], i) => (
            <span key={k}>{i > 0 && ' · '}<Link href={url(1, undefined, { clase: k })}>{num(n)} en {KIND_LABEL[k].toLowerCase()}</Link></span>
          ))}
        </p>
      )}
      {!byModel && res.total > 0 && !user && (
        <p className="hint">Pulsa <strong>+</strong> para guardar un coche en tu garaje, o el corazón si es uno que quieres conseguir.</p>
      )}

      <div className="grid">
        {byModel && grouped!.models.map((m, i) => (
          <ModelCard key={m.casting} m={m} eager={i < 8} href={url(1, 'vista', { casting: m.casting, q: '', sort: '' })} />
        ))}
        {cars.map((c, i) => <CarCard key={c.id} car={c} marks={m} eager={i < 8} />)}
      </div>
      {res.total === 0 && (
        <div className="empty">
          <p><strong>No hemos encontrado ningún coche con esa búsqueda.</strong></p>
          <p>
            Prueba con menos palabras o con el nombre en inglés, que es como figura en el catálogo
            {chips.length > 1 && <>, o <Link href={url(1, chips[chips.length - 1][0])}>quita el último filtro</Link></>}.
          </p>
          <p className="chips center">
            {['Skyline', 'Bone Shaker', 'Camaro', 'Porsche 911', 'Twin Mill'].map((s) => (
              <Link key={s} href={`/catalogo?q=${encodeURIComponent(s)}`}>{s}</Link>
            ))}
          </p>
        </div>
      )}
      {res.pages > 1 && (
        <nav className="pager" aria-label="Paginación">
          {res.page > 1 ? <Link href={url(res.page - 1)} className="btn ghost">← Anterior</Link> : <span />}
          <span className="muted">Página {res.page} de {num(res.pages)}</span>
          {res.page < res.pages ? <Link href={url(res.page + 1)} className="btn ghost">Siguiente →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
