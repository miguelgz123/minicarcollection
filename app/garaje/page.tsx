import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard, Flash, ShowTile } from '@/components/ui';
import { garageOf, marks, seriesProgress, seriesUrl, wishlistOf, type GarageItem, type SeriesProgress } from '@/lib/queries';
import { TIER_LABEL, carUrl, eur, num } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { MODEL3D_ENABLED, modelState } from '@/lib/model3d';
import { ConfirmButton, CopyLink } from '@/components/client';
import { setGaragePublic } from '@/app/actions';

export const metadata: Metadata = { title: 'Mi garaje' };

type SP = Promise<Record<string, string | undefined>>;
const TIER_ORDER = ['sth', 'rlc', 'convention', 'redline', 'th', 'premium', 'vintage', 'mainline'];

function SeriesList({ list }: { list: SeriesProgress[] }) {
  return (
    <ul className="series-list">
      {list.map((s) => {
        const done = s.have >= s.total;
        return (
          <li key={`${s.series}-${s.year}`}>
            <Link href={seriesUrl(s)}>
              <span className="s-name">{s.series} {s.year && <span className="muted">{s.year}</span>}</span>
              <span className="s-count">{done ? '✓ Completa' : `${s.have} de ${num(s.total)}`}</span>
              <span className={`bar${done ? ' done' : ''}`} role="img" aria-label={`${Math.round((s.have / s.total) * 100)} % completada`}>
                <i style={{ width: `${Math.max(2, (s.have / s.total) * 100)}%` }} />
              </span>
              <span className="s-val muted small">{done ? 'La tienes entera' : `Te faltan ${num(s.total - s.have)}`}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Garaje({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const user = await requireUser('/garaje');
  const pubPath = `/u/${encodeURIComponent(user.username)}`;
  const tab = sp.ver === 'deseos' || sp.ver === 'series' ? sp.ver : 'coleccion';
  const items = garageOf(user.id, sp.orden);
  // Modelos 3D que terminaron de generarse mientras nadie miraba: se anotan como listos.
  if (!MODEL3D_ENABLED) for (const it of items) it.model = null;
  for (const it of items) if (it.model === 'pending') { const m = modelState(it.gid); it.model = m.state === 'ready' ? m.version! : m.state === 'failed' ? 'failed' : 'pending'; }
  const wishes = wishlistOf(user.id);
  const series = seriesProgress(user.id);
  // Una serie «se sigue» cuando tienes dos o más, o la has completado (y no era de una sola pieza).
  const following = series.filter((s) => s.total >= 2 && (s.have >= 2 || s.have >= s.total));
  const loose = series.filter((s) => s.total >= 2 && !following.includes(s));
  const wishMarks = marks(user.id, wishes.map((w) => w.id));

  /** URL del garaje conservando los parámetros actuales y cambiando los de `set` ('' los quita). */
  const url = (set: Record<string, string>) => {
    const p = new URLSearchParams();
    for (const k of ['ver', 'vista', 'grupo', 'tipo', 'orden', 'q']) if (sp[k]) p.set(k, sp[k]!);
    for (const [k, v] of Object.entries(set)) v ? p.set(k, v) : p.delete(k);
    const s = p.toString();
    return s ? `/garaje?${s}` : '/garaje';
  };

  // ----- resumen de la colección -----
  const units = items.reduce((a, i) => a + i.qty, 0);
  const paidItems = items.filter((i) => i.paid != null);
  const paid = paidItems.reduce((a, i) => a + (i.paid ?? 0) * i.qty, 0);
  const models = new Set(items.map((i) => i.casting)).size;
  const selling = items.filter((i) => i.listing_id).length;

  // ----- colección: filtro, agrupación y vista -----
  const q = (sp.q ?? '').trim().toLowerCase();
  const tiers = TIER_ORDER.map((t) => [t, items.filter((i) => i.tier === t).length] as const).filter(([, n]) => n > 0);
  const shown = items.filter(
    (i) =>
      (!sp.tipo || i.tier === sp.tipo) &&
      (!q || [i.name, i.casting, i.series, i.color, i.year].some((v) => String(v ?? '').toLowerCase().includes(q))),
  );
  const wall = sp.vista !== 'detalle';
  const groupBy = sp.grupo === 'serie' || sp.grupo === 'anio' || sp.grupo === 'tipo' ? sp.grupo : '';
  const groups = new Map<string, GarageItem[]>();
  for (const it of shown) {
    const key =
      groupBy === 'serie' ? [it.series ?? 'Sin serie', it.year].filter(Boolean).join(' · ')
      : groupBy === 'anio' ? String(it.year ?? 'Sin año')
      : groupBy === 'tipo' ? TIER_LABEL[it.tier] ?? it.tier
      : '';
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }
  const ordered = [...groups.entries()].sort((a, b) =>
    groupBy === 'anio' ? b[0].localeCompare(a[0])
    : groupBy === 'tipo' ? TIER_ORDER.indexOf(a[1][0].tier) - TIER_ORDER.indexOf(b[1][0].tier)
    : b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );
  const sorts = [['recientes', 'Recientes'], ['valor', 'Valor'], ['anio', 'Año'], ['nombre', 'Nombre'], ['sube', 'Tendencia']];
  const filtered = !!(q || sp.tipo);
  let seen = 0;

  return (
    <>
      <div className="sec-head">
        <h1>El garaje de {user.username}</h1>
        <Link href="/catalogo" className="btn">+ Añadir coches</Link>
      </div>
      <Flash ok={sp.ok} />
      <form action={setGaragePublic} className="share">
        {user.public ? (
          <>
            <span><strong>Garaje público.</strong> Cualquiera con el enlace ve tu vitrina (no lo que pagaste ni tus notas):</span>
            <Link href={pubPath}>{pubPath}</Link>
            <CopyLink path={pubPath} />
            <input type="hidden" name="public" value="0" />
            <button className="btn sm ghost">Hacerlo privado</button>
          </>
        ) : (
          <>
            <span><strong>Garaje privado.</strong> Solo tú lo ves. <Link href={pubPath}>Vista previa</Link></span>
            <input type="hidden" name="public" value="1" />
            <ConfirmButton className="btn sm ghost" title="¿Hacer público tu garaje?" confirmLabel="Sí, hacerlo público"
              body={<p>Cualquiera con el enlace verá tus coches, cuántos tienes y tus anuncios. No se muestra lo que pagaste ni tus notas. Puedes volver a hacerlo privado cuando quieras.</p>}>
              Compartir mi garaje
            </ConfirmButton>
          </>
        )}
      </form>

      {items.length > 0 && (
        <section className="g-head">
          <dl className="g-stats">
            <div><dt>Coches</dt><dd><strong className="big">{num(units)}</strong></dd></div>
            <div><dt>Modelos distintos</dt><dd><strong className="big">{num(models)}</strong></dd></div>
            <div><dt>Series que sigues</dt><dd><strong className="big">{num(following.length)}</strong></dd></div>
            <div><dt>A la venta</dt><dd><strong className="big">{num(selling)}</strong></dd></div>
            <div><dt>Has pagado (lo que anotaste)</dt><dd><strong className="big">{paidItems.length ? eur(paid) : '—'}</strong></dd></div>
          </dl>
          <p className="muted small g-note">El valor de la colección se mostrará cuando haya ventas reales suficientes dentro de la web; no usamos precios estimados.</p>
        </section>
      )}

      <nav className="tabs" aria-label="Secciones del garaje">
        <Link href={url({ ver: '' })} className={tab === 'coleccion' ? 'on' : ''} aria-current={tab === 'coleccion' ? 'page' : undefined}>
          Colección <span>{num(units)}</span>
        </Link>
        <Link href={url({ ver: 'series' })} className={tab === 'series' ? 'on' : ''} aria-current={tab === 'series' ? 'page' : undefined}>
          Mis series <span>{following.length}</span>
        </Link>
        <Link href={url({ ver: 'deseos' })} className={tab === 'deseos' ? 'on' : ''} aria-current={tab === 'deseos' ? 'page' : undefined}>
          Lista de deseos <span>{wishes.length}</span>
        </Link>
      </nav>

      {tab === 'coleccion' && (items.length === 0 ? (
        <div className="empty">
          <p><strong>Tu garaje está vacío.</strong></p>
          <p>Busca tus coches en el catálogo y pulsa <strong>+</strong> en cada uno: se guardan aquí al momento.</p>
          <p><Link href="/catalogo" className="btn">Buscar mis coches</Link></p>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <form action="/garaje" className="toolbar-search" role="search">
              <input name="q" type="search" defaultValue={sp.q} placeholder="Buscar en mi garaje…" aria-label="Buscar en mi garaje" />
              {['vista', 'grupo', 'tipo', 'orden'].map((k) => sp[k] && <input key={k} type="hidden" name={k} value={sp[k]} />)}
            </form>
            <p className="seg" role="group" aria-label="Vista">
              <Link href={url({ vista: '' })} className={wall ? 'on' : ''} aria-current={wall ? 'true' : undefined}>Vitrina</Link>
              <Link href={url({ vista: 'detalle' })} className={wall ? '' : 'on'} aria-current={wall ? undefined : 'true'}>Detalle</Link>
            </p>
          </div>
          {tiers.length > 1 && (
            <p className="sortbar" role="group" aria-label="Filtrar por tipo">
              <Link href={url({ tipo: '' })} className={!sp.tipo ? 'on' : ''}>Todos</Link>
              {tiers.map(([t, n]) => (
                <Link key={t} href={url({ tipo: t })} className={sp.tipo === t ? 'on' : ''} aria-current={sp.tipo === t ? 'true' : undefined}>
                  {TIER_LABEL[t]} <span className="count">{n}</span>
                </Link>
              ))}
            </p>
          )}
          <div className="toolbar tight">
            <p className="sortbar plain">
              <span>Agrupar:</span>
              {[['', 'No'], ['serie', 'Serie'], ['anio', 'Año'], ['tipo', 'Tipo']].map(([k, label]) => (
                <Link key={k} href={url({ grupo: k })} className={groupBy === k ? 'on' : ''} aria-current={groupBy === k ? 'true' : undefined}>{label}</Link>
              ))}
            </p>
            <p className="sortbar plain">
              <span>Ordenar:</span>
              {sorts.map(([k, label]) => (
                <Link key={k} href={url({ orden: k === 'recientes' ? '' : k })} className={(sp.orden ?? 'recientes') === k ? 'on' : ''}
                  aria-current={(sp.orden ?? 'recientes') === k ? 'true' : undefined}>{label}</Link>
              ))}
            </p>
          </div>
          {filtered && (
            <p className="muted" role="status">
              {shown.length} de {items.length} coches · <Link href={url({ q: '', tipo: '' })}>ver todos</Link>
            </p>
          )}

          {ordered.map(([name, list]) => (
            <section key={name || 'todos'} className={name ? 'group' : 'group flat'}>
              {name && (
                <h2 className="group-h">
                  {name}
                  <span>{list.length} {list.length === 1 ? 'coche' : 'coches'}</span>
                </h2>
              )}
              {wall ? (
                <div className="wall">{list.map((it) => <ShowTile key={it.gid} item={it} eager={seen++ < 12} />)}</div>
              ) : (
                <div className="grid garage">
                  {list.map((it) => {
                    return (
                      <CarCard key={it.gid} car={it} href={`/garaje/${it.gid}`} eager={seen++ < 8}>
                        <div className="g-foot">
                          <div>
                            <p className="muted small">{it.qty > 1 && `×${it.qty} · `}{it.packaging} · {it.condition}</p>
                            {it.paid != null && <p className="muted small">Pagado {eur(it.paid)}</p>}
                          </div>
                          <div className="g-actions">
                            {it.listing_id ? (
                              <Link className="btn sm ghost" href={`/anuncio/${it.listing_id}`}>En venta</Link>
                            ) : (
                              <Link className="btn sm" href={`/vender?garaje=${it.gid}`}>Vender</Link>
                            )}
                            <Link className="btn sm ghost" href={`/garaje/${it.gid}`} aria-label={`Editar ${it.name}`}>Editar</Link>
                          </div>
                        </div>
                      </CarCard>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
          {shown.length === 0 && <p className="empty">Ningún coche de tu garaje coincide. <Link href={url({ q: '', tipo: '' })}>Ver todos</Link>.</p>}
        </>
      ))}

      {tab === 'series' && (following.length + loose.length === 0 ? (
        <div className="empty">
          <p><strong>Aún no hay series que seguir.</strong></p>
          <p>Cuando guardes un coche, aquí verás cuántos tienes de su serie y cuáles te faltan.</p>
        </div>
      ) : (
        <>
          <p className="muted">
            Cada serie cuenta todas sus versiones del catálogo (los cambios de color cuentan aparte). Pulsa una para ver cuáles te faltan.
          </p>
          <SeriesList list={following} />
          {following.length === 0 && <p className="empty">Todavía no tienes dos coches de una misma serie.</p>}
          {loose.length > 0 && (
            <details className="series-more">
              <summary>Series de las que solo tienes un coche ({loose.length})</summary>
              <SeriesList list={loose} />
            </details>
          )}
        </>
      ))}

      {tab === 'deseos' && (wishes.length === 0 ? (
        <div className="empty">
          <p><strong>Tu lista de deseos está vacía.</strong></p>
          <p>Pulsa el corazón de cualquier coche del catálogo para guardarlo aquí. Te diremos si alguien lo vende y a qué precio.</p>
          <p><Link href="/catalogo" className="btn">Explorar el catálogo</Link></p>
        </div>
      ) : (
        <>
          <p className="muted">
            {wishes.filter((w) => w.listing_id).length} de {wishes.length} están a la venta ahora mismo. Al añadir uno a tu garaje sale de esta lista.
          </p>
          <div className="grid">
            {wishes.map((w, i) => (
              <CarCard key={w.id} car={w} marks={wishMarks} eager={i < 8}>
                <div className="g-foot">
                  {w.listing_id ? (
                    <Link className="btn sm" href={`/anuncio/${w.listing_id}`}>A la venta desde {eur(w.min_price)}</Link>
                  ) : (
                    <Link className="btn sm ghost" href={carUrl(w.id)}>Nadie lo vende ahora</Link>
                  )}
                </div>
              </CarCard>
            ))}
          </div>
        </>
      ))}
    </>
  );
}
