import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard, Flash, MorePages, ShowTile } from '@/components/ui';
import { garageOf, marks, seriesProgress, seriesUrl, wishCount, wishlistOf, type GarageItem, type SeriesProgress } from '@/lib/queries';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { requireUser } from '@/lib/auth';
import { MODEL3D_ENABLED, modelState } from '@/lib/model3d';
import { ConfirmButton, CopyLink, FilterForm } from '@/components/client';
import { TIER_ORDER, Vitrina, best } from '@/components/Vitrina';
import { setGaragePublic } from '@/app/actions';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { PrecioLinea } from '@/components/PrecioRef';
import { precioPropioDe } from '@/lib/precios';
import type { Precio } from '@/lib/precios-core.mjs';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Mi garaje') };
}

type SP = Promise<Record<string, string | undefined>>;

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
  // Precio de referencia de cada coche: SOLO la fuente propia (SQL), sin llamar a nadie. Nada de eBay en el garaje,
  // ni con el interruptor encendido: sus datos solo van en la ficha del coche (contrato §8.1.2 y §9.3; decisión del
  // gestor del 10 de diciembre). El valor de la colección suma solo la fuente propia.
  const refMemo = new Map<string, { propio: Precio }>();
  const refOf = (it: GarageItem) => {
    const k = `${it.id}|${it.packaging}`;
    let r = refMemo.get(k);
    if (!r) refMemo.set(k, (r = { propio: precioPropioDe(it, { packaging: it.packaging }) }));
    return r;
  };
  const withRef = items.filter((i) => refOf(i).propio.origen === 'propio');
  const refValue = withRef.reduce((a, i) => a + (refOf(i).propio.mediana ?? 0) * i.qty, 0);
  const refExample = withRef.some((i) => refOf(i).propio.datosDeEjemplo);
  if (sp.orden === 'valor') items.sort((a, b) => (refOf(b).propio.mediana ?? -1) - (refOf(a).propio.mediana ?? -1));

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
  const sorts = [['recientes', t('Recientes')], ['valor', t('Valor')], ['anio', t('Año')], ['nombre', t('Nombre')]];
  const filtered = !!(q || sp.tipo);
  let seen = 0;

  return (
    <>
      <Flash ok={sp.ok} />
      <Vitrina label={t('Tus piezas más codiciadas')} cars={best(items).map((i) => ({ ...i, href: `/garaje/${i.gid}` }))}>
        <h1>{t('El garaje de {name}', { name: user.username })}</h1>
        {items.length > 0 && (
          <dl className="va-figs">
            <div className="main"><dt>{t('Coches')}</dt><dd>{num(units)}</dd></div>
            <div><dt>{t('Modelos distintos')}</dt><dd>{num(models)}</dd></div>
            <div><dt>{t('A la venta')}</dt><dd>{num(selling)}</dd></div>
            <div><dt>{t('Has pagado (lo que anotaste)')}</dt><dd>{paidItems.length ? money(paid) : '—'}</dd></div>
            <div className="va-ref">
              <dt>{t('Valor de referencia')}</dt>
              <dd>{withRef.length ? money(refValue) : t('Sin datos suficientes')}</dd>
              <dd className="va-ref-d">
                {t('{n} de {total} coches con datos', { n: num(withRef.length), total: num(items.length) })} · {refExample ? t('En Mini Car Collection · datos de ejemplo') : t('En Mini Car Collection')}
              </dd>
            </div>
          </dl>
        )}
        <p className="va-btns">
          <Link href="/descubrir" className="btn">{t('+ Añadir coches')}</Link>
          <Link href="/garaje/nuevo" className="btn ghost">{t('Añadir a mano')}</Link>
          <Link href="/vender" className="btn ghost">{t('Vender')}</Link>
        </p>
      </Vitrina>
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
          <p><Link href="/descubrir" className="btn">{t('Buscar mis coches')}</Link></p>
          <p className="small">{t('¿Es de una marca sin catálogo o no lo encuentras?')} <Link href="/garaje/nuevo">{t('Añádelo a mano')}</Link>.</p>
        </div>
      ) : (
        <>
          <div className="ga-bar">
            <FilterForm action="/garaje" className="ga-form">
              <input name="q" type="search" defaultValue={sp.q} placeholder={t('Buscar en mi garaje…')} aria-label={t('Buscar en mi garaje')} />
              <select key={`t${sp.tipo}`} name="tipo" defaultValue={sp.tipo ?? ''} aria-label={t('Filtrar por tipo')}>
                <option value="">{t('Todos los tipos')}</option>
                {tiers.map(([k, n]) => <option key={k} value={k}>{t(TIER_LABEL[k])} ({n})</option>)}
              </select>
              <select key={`g${groupBy}`} name="grupo" defaultValue={groupBy} aria-label={t('Agrupar')}>
                {[['', t('Sin agrupar')], ['serie', t('Agrupar: {by}', { by: t('Serie').toLowerCase() })], ['anio', t('Agrupar: {by}', { by: t('Año').toLowerCase() })], ['tipo', t('Agrupar: {by}', { by: t('Tipo').toLowerCase() })]].map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
              <select key={`o${sp.orden}`} name="orden" defaultValue={sp.orden ?? 'recientes'} aria-label={t('Orden')}>
                {sorts.map(([k, label]) => <option key={k} value={k}>{t('Orden: {by}', { by: label.toLowerCase() })}</option>)}
              </select>
              {sp.vista && <input type="hidden" name="vista" value={sp.vista} />}
            </FilterForm>
            <p className="seg" role="group" aria-label={t('Vista')}>
              <Link href={url({ vista: '' })} className={wall ? 'on' : ''} aria-current={wall ? 'true' : undefined}>{t('Vitrina')}</Link>
              <Link href={url({ vista: 'detalle' })} className={wall ? '' : 'on'} aria-current={wall ? undefined : 'true'}>{t('Detalle')}</Link>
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
                            <PrecioLinea p={refOf(it).propio} />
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
          <p className="ga-foot"><span className="muted small">{t('El valor de referencia suma la mediana de los anuncios de Mini Car Collection de cada coche con al menos 5 vendedores distintos, en su formato. No usamos precios estimados ni de eBay.')}</span> <a href="/garaje/exportar" download>{t('Exportar (CSV)')}</a></p>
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
          <p><Link href="/descubrir" className="btn">{t('Explorar el catálogo')}</Link></p>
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
