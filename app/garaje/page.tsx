import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard, Flash, MorePages, ShowTile } from '@/components/ui';
import { garageOf, marks, seriesProgress, seriesUrl, wishCount, wishlistOf, type GarageItem, type SeriesProgress } from '@/lib/queries';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { MODEL3D_ENABLED, modelState } from '@/lib/model3d';
import { ConfirmButton, CopyLink } from '@/components/client';
import { setGaragePublic } from '@/app/actions';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mi garaje') };
}

type SP = Promise<Record<string, string | undefined>>;
const TIER_ORDER = ['sth', 'rlc', 'convention', 'redline', 'th', 'premium', 'vintage', 'mainline'];

async function SeriesList({ list }: { list: SeriesProgress[] }) {
  const { t, num } = await i18n();
  return (
    <ul className="series-list">
      {list.map((s) => {
        const done = s.have >= s.total;
        return (
          <li key={`${s.series}-${s.year}`}>
            <Link href={seriesUrl(s)}>
              <span className="s-name">{s.series} {s.year && <span className="muted">{s.year}</span>}</span>
              <span className="s-count">{done ? t('✓ Completa') : t('{n} de {total}', { n: s.have, total: num(s.total) })}</span>
              <span className={`bar${done ? ' done' : ''}`} role="img" aria-label={t('{n} % completada', { n: Math.round((s.have / s.total) * 100) })}>
                <i style={{ width: `${Math.max(2, (s.have / s.total) * 100)}%` }} />
              </span>
              <span className="s-val muted small">{done ? t('La tienes entera') : t('Te faltan {n}', { n: num(s.total - s.have) })}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default async function Garaje({ searchParams }: { searchParams: SP }) {
  const sp = flat(await searchParams);
  const user = await requireUser('/garaje');
  const { t, tn, money, num } = await i18n();
  const pubPath = `/u/${encodeURIComponent(user.username)}`;
  const tab = sp.ver === 'deseos' || sp.ver === 'series' ? sp.ver : 'coleccion';
  const items = garageOf(user.id, sp.orden);
  // Modelos 3D que terminaron de generarse mientras nadie miraba: se anotan como listos.
  if (!MODEL3D_ENABLED) for (const it of items) it.model = null;
  for (const it of items) if (it.model === 'pending') { const m = modelState(it.gid); it.model = m.state === 'ready' ? m.version! : m.state === 'failed' ? 'failed' : 'pending'; }
  const PER = 240;
  const pageOf = (n: number) => { const pages = Math.max(1, Math.ceil(n / PER)); return { pages, page: Math.min(pages, Math.max(1, parseInt(sp.pag ?? '', 10) || 1)) }; };
  // Los deseos solo se cargan en su pestaña; en las demás basta con contarlos.
  const allWishes = tab === 'deseos' ? wishlistOf(user.id) : [];
  const wishPage = pageOf(allWishes.length);
  const wishes = allWishes.slice((wishPage.page - 1) * PER, wishPage.page * PER);
  const nWishes = wishCount(user.id);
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
  const tiers = TIER_ORDER.map((k) => [k, items.filter((i) => i.tier === k).length] as const).filter(([, n]) => n > 0);
  const shown = items.filter(
    (i) =>
      (!sp.tipo || i.tier === sp.tipo) &&
      (!q || [i.name, i.casting, i.series, i.color, i.year].some((v) => String(v ?? '').toLowerCase().includes(q))),
  );
  const wall = sp.vista !== 'detalle';
  const groupBy = sp.grupo === 'serie' || sp.grupo === 'anio' || sp.grupo === 'tipo' ? sp.grupo : '';
  const groups = new Map<string, GarageItem[]>();
  const { page, pages } = pageOf(shown.length);
  for (const it of shown.slice((page - 1) * PER, page * PER)) {
    const key =
      groupBy === 'serie' ? [it.series ?? t('Sin serie'), it.year].filter(Boolean).join(' · ')
      : groupBy === 'anio' ? String(it.year ?? t('Sin año'))
      : groupBy === 'tipo' ? t(TIER_LABEL[it.tier] ?? it.tier)
      : '';
    groups.set(key, [...(groups.get(key) ?? []), it]);
  }
  const ordered = [...groups.entries()].sort((a, b) =>
    groupBy === 'anio' ? b[0].localeCompare(a[0])
    : groupBy === 'tipo' ? TIER_ORDER.indexOf(a[1][0].tier) - TIER_ORDER.indexOf(b[1][0].tier)
    : b[1].length - a[1].length || a[0].localeCompare(b[0]),
  );
  const sorts = [['recientes', t('Recientes')], ['valor', t('Valor')], ['anio', t('Año')], ['nombre', t('Nombre')], ['sube', t('Tendencia')]];
  const filtered = !!(q || sp.tipo);
  let seen = 0;

  return (
    <>
      <div className="sec-head">
        <h1>{t('El garaje de {name}', { name: user.username })}</h1>
        <span className="row">
          {items.length > 0 && <a href="/garaje/exportar" className="btn ghost" download>{t('Exportar (CSV)')}</a>}
          <Link href="/catalogo" className="btn">{t('+ Añadir coches')}</Link>
        </span>
      </div>
      <Flash ok={sp.ok} />
      <form action={setGaragePublic} className="share">
        {user.public ? (
          <>
            <span><strong>{t('Garaje público.')}</strong> {t('Cualquiera con el enlace ve tu vitrina (no lo que pagaste ni tus notas):')}</span>
            <Link href={pubPath}>{pubPath}</Link>
            <CopyLink path={pubPath} />
            <input type="hidden" name="public" value="0" />
            <button className="btn sm ghost">{t('Hacerlo privado')}</button>
          </>
        ) : (
          <>
            <span><strong>{t('Garaje privado.')}</strong> {t('Solo tú lo ves.')} <Link href={pubPath}>{t('Vista previa')}</Link></span>
            <input type="hidden" name="public" value="1" />
            <ConfirmButton className="btn sm ghost" title={t('¿Hacer público tu garaje?')} confirmLabel={t('Sí, hacerlo público')}
              body={<p>{t('Cualquiera con el enlace verá tus coches, cuántos tienes y tus anuncios. No se muestra lo que pagaste ni tus notas. Puedes volver a hacerlo privado cuando quieras.')}</p>}>
              {t('Compartir mi garaje')}
            </ConfirmButton>
          </>
        )}
      </form>

      {items.length > 0 && (
        <section className="g-head">
          <dl className="g-stats">
            <div><dt>{t('Coches')}</dt><dd><strong className="big">{num(units)}</strong></dd></div>
            <div><dt>{t('Modelos distintos')}</dt><dd><strong className="big">{num(models)}</strong></dd></div>
            <div><dt>{t('Series que sigues')}</dt><dd><strong className="big">{num(following.length)}</strong></dd></div>
            <div><dt>{t('A la venta')}</dt><dd><strong className="big">{num(selling)}</strong></dd></div>
            <div><dt>{t('Has pagado (lo que anotaste)')}</dt><dd><strong className="big">{paidItems.length ? money(paid) : '—'}</strong></dd></div>
          </dl>
          <p className="muted small g-note">{t('El valor de la colección se mostrará cuando haya ventas reales suficientes dentro de la web; no usamos precios estimados.')}</p>
        </section>
      )}

      <nav className="tabs" aria-label={t('Secciones del garaje')}>
        <Link href={url({ ver: '' })} className={tab === 'coleccion' ? 'on' : ''} aria-current={tab === 'coleccion' ? 'page' : undefined}>
          {t('Colección')} <span>{num(units)}</span>
        </Link>
        <Link href={url({ ver: 'series' })} className={tab === 'series' ? 'on' : ''} aria-current={tab === 'series' ? 'page' : undefined}>
          {t('Mis series')} <span>{following.length}</span>
        </Link>
        <Link href={url({ ver: 'deseos' })} className={tab === 'deseos' ? 'on' : ''} aria-current={tab === 'deseos' ? 'page' : undefined}>
          {t('Lista de deseos')} <span>{nWishes}</span>
        </Link>
        <Link href="/listas">{t('Mis listas')}</Link>
      </nav>

      {tab === 'coleccion' && (items.length === 0 ? (
        <div className="empty">
          <p><strong>{t('Tu garaje está vacío.')}</strong></p>
          <p>{t('Busca tus coches en el catálogo y pulsa')} <strong>+</strong> {t('en cada uno: se guardan aquí al momento.')}</p>
          <p><Link href="/catalogo" className="btn">{t('Buscar mis coches')}</Link></p>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <form action="/garaje" className="toolbar-search" role="search">
              <input name="q" type="search" defaultValue={sp.q} placeholder={t('Buscar en mi garaje…')} aria-label={t('Buscar en mi garaje')} />
              {['vista', 'grupo', 'tipo', 'orden'].map((k) => sp[k] && <input key={k} type="hidden" name={k} value={sp[k]} />)}
            </form>
            <p className="seg" role="group" aria-label={t('Vista')}>
              <Link href={url({ vista: '' })} className={wall ? 'on' : ''} aria-current={wall ? 'true' : undefined}>{t('Vitrina')}</Link>
              <Link href={url({ vista: 'detalle' })} className={wall ? '' : 'on'} aria-current={wall ? undefined : 'true'}>{t('Detalle')}</Link>
            </p>
          </div>
          {tiers.length > 1 && (
            <p className="sortbar" role="group" aria-label={t('Filtrar por tipo')}>
              <Link href={url({ tipo: '' })} className={!sp.tipo ? 'on' : ''}>{t('Todos')}</Link>
              {tiers.map(([k, n]) => (
                <Link key={k} href={url({ tipo: k })} className={sp.tipo === k ? 'on' : ''} aria-current={sp.tipo === k ? 'true' : undefined}>
                  {t(TIER_LABEL[k])} <span className="count">{n}</span>
                </Link>
              ))}
            </p>
          )}
          <div className="toolbar tight">
            <p className="sortbar plain">
              <span>{t('Agrupar:')}</span>
              {[['', t('No')], ['serie', t('Serie')], ['anio', t('Año')], ['tipo', t('Tipo')]].map(([k, label]) => (
                <Link key={k} href={url({ grupo: k })} className={groupBy === k ? 'on' : ''} aria-current={groupBy === k ? 'true' : undefined}>{label}</Link>
              ))}
            </p>
            <p className="sortbar plain">
              <span>{t('Ordenar:')}</span>
              {sorts.map(([k, label]) => (
                <Link key={k} href={url({ orden: k === 'recientes' ? '' : k })} className={(sp.orden ?? 'recientes') === k ? 'on' : ''}
                  aria-current={(sp.orden ?? 'recientes') === k ? 'true' : undefined}>{label}</Link>
              ))}
            </p>
          </div>
          {filtered && (
            <p className="muted" role="status">
              {t('{n} de {total} coches', { n: shown.length, total: items.length })} · <Link href={url({ q: '', tipo: '' })}>{t('ver todos')}</Link>
            </p>
          )}

          {ordered.map(([name, list]) => (
            <section key={name || 'todos'} className={name ? 'group' : 'group flat'}>
              {name && (
                <h2 className="group-h">
                  {name}
                  <span>{tn(list.length, '{n} coche', '{n} coches')}</span>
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
                            <p className="muted small">{it.qty > 1 && `×${it.qty} · `}{t(it.packaging)} · {t(it.condition)}</p>
                            {it.paid != null && <p className="muted small">{t('Pagado {price}', { price: money(it.paid) })}</p>}
                          </div>
                          <div className="g-actions">
                            {it.listing_id ? (
                              <Link className="btn sm ghost" href={`/anuncio/${it.listing_id}`}>{t('En venta')}</Link>
                            ) : (
                              <Link className="btn sm" href={`/vender?garaje=${it.gid}`}>{t('Vender')}</Link>
                            )}
                            <Link className="btn sm ghost" href={`/garaje/${it.gid}`} aria-label={t('Editar {name}', { name: it.name })}>{t('Editar')}</Link>
                          </div>
                        </div>
                      </CarCard>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
          <MorePages page={page} pages={pages} href={(n) => url({ pag: String(n) })} />
          {shown.length === 0 && <p className="empty">{t('Ningún coche de tu garaje coincide.')} <Link href={url({ q: '', tipo: '' })}>{t('Ver todos')}</Link>.</p>}
        </>
      ))}

      {tab === 'series' && (following.length + loose.length === 0 ? (
        <div className="empty">
          <p><strong>{t('Aún no hay series que seguir.')}</strong></p>
          <p>{t('Cuando guardes un coche, aquí verás cuántos tienes de su serie y cuáles te faltan.')}</p>
        </div>
      ) : (
        <>
          <p className="muted">
            {t('Cada serie cuenta todas sus versiones del catálogo (los cambios de color cuentan aparte). Pulsa una para ver cuáles te faltan.')}
          </p>
          <SeriesList list={following} />
          {following.length === 0 && <p className="empty">{t('Todavía no tienes dos coches de una misma serie.')}</p>}
          {loose.length > 0 && (
            <details className="series-more">
              <summary>{t('Series de las que solo tienes un coche ({n})', { n: loose.length })}</summary>
              <SeriesList list={loose} />
            </details>
          )}
        </>
      ))}

      {tab === 'deseos' && (wishes.length === 0 ? (
        <div className="empty">
          <p><strong>{t('Tu lista de deseos está vacía.')}</strong></p>
          <p>{t('Pulsa el corazón de cualquier coche del catálogo para guardarlo aquí. Te diremos si alguien lo vende y a qué precio.')}</p>
          <p><Link href="/catalogo" className="btn">{t('Explorar el catálogo')}</Link></p>
        </div>
      ) : (
        <>
          <p className="muted">
            {t('{n} de {total} están a la venta ahora mismo. Al añadir uno a tu garaje sale de esta lista.', { n: allWishes.filter((w) => w.listing_id).length, total: allWishes.length })}
          </p>
          <div className="grid">
            {wishes.map((w, i) => (
              <CarCard key={w.id} car={w} marks={wishMarks} eager={i < 8}>
                <div className="g-foot">
                  {w.listing_id ? (
                    <Link className="btn sm" href={`/anuncio/${w.listing_id}`}>{t('A la venta desde {price}', { price: money(w.min_price) })}</Link>
                  ) : (
                    <Link className="btn sm ghost" href={carUrl(w.id)}>{t('Nadie lo vende ahora')}</Link>
                  )}
                </div>
              </CarCard>
            ))}
          </div>
          <MorePages page={wishPage.page} pages={wishPage.pages} href={(n) => url({ pag: String(n) })} />
        </>
      ))}
    </>
  );
}
