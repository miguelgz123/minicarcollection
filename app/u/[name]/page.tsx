import { availableListing } from '@/lib/orders.mjs';
import { UserAvatar } from '@/components/commerce/SellerSettings';
import { merchant } from '@/lib/commerce';
import { countryName } from '@/lib/countries';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ShopCard } from '@/components/ShopCard';
import { TIER_ORDER, Vitrina, best } from '@/components/Vitrina';
import { Flash, MorePages, ShowTile, Stars } from '@/components/ui';
import { SubmitButton } from '@/components/client';
import { get } from '@/lib/db';
import { dealStats, ratingsFor, scores } from '@/lib/deals';
import { garageOf, listingPhoto, listings, marks } from '@/lib/queries';
import { SITE } from '@/lib/site';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { decode, flat } from '@/lib/safe';
import { followerCount, isBlocked, isFollowing, listsOf } from '@/lib/social';
import { toggleBlock, toggleFollow } from '@/app/social-actions';
import { CarImage } from '@/components/CarImage';
import { currentUser } from '@/lib/auth';
import { updateProfile } from '@/app/actions';
import { postsOf } from '@/lib/posts';
import { PostCard } from '@/components/Comunidad';

type Owner = { seller_type:string; id: number; username: string; location: string | null; bio: string | null; public: number; created_at: string };
const find = (name: string) =>
  get<Owner>('SELECT seller_type, id, username, location, bio, public, created_at FROM users WHERE username = ? AND deleted_at IS NULL AND suspended = 0', decode(name).toLowerCase());

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const o = find((await params).name);
  const { t } = await i18n();
  return { title: o ? `@${o.username}` : t('Usuario no encontrado') };
}

// Perfil: quién es, su reputación y lo que vende se ven siempre; la colección, solo si su garaje es público.
export default async function Perfil({ params, searchParams }: {
  params: Promise<{ name: string }>; searchParams: Promise<{ tipo?: string; ok?: string; pag?: string; ver?: string; ppag?: string }>;
}) {
  const owner = find((await params).name);
  if (!owner) notFound();
  const viewer = await currentUser();
  const shop = merchant(owner.id);
  const { t, num, date,locale } = await i18n();
  const mine = viewer?.id === owner.id;
  const { tipo, ok, pag, ver, ppag, spag } = flat(await searchParams);

  const showGarage = !!owner.public || mine;
  const items = showGarage ? garageOf(owner.id, 'valor') : [];
  const units = items.reduce((a, i) => a + i.qty, 0);
  const tiers = TIER_ORDER.map((k) => [k, items.filter((i) => i.tier === k).length] as const).filter(([, n]) => n > 0);
  const shown = tipo ? items.filter((i) => i.tier === tipo) : items;
  const PER = 120;
  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const page = Math.min(pages, Math.max(1, parseInt(pag ?? '', 10) || 1));
  const totalAds = get<{n:number}>(`SELECT COUNT(*) n FROM listings l WHERE ${availableListing()} AND l.seller_id=?`,owner.id)!.n;
  const salePages = Math.max(1, Math.ceil(totalAds / 48));
  const salePage = Math.min(salePages, Math.max(1, parseInt(spag ?? '', 10) || 1));
  const selling = listings({ where: `${availableListing()} AND l.seller_id = ?`, params: [owner.id], limit: 48, offset: (salePage-1)*48 });
  const score = scores([owner.id])[owner.id];
  const reviews = ratingsFor(owner.id);
  const done = dealStats(owner.id);
  const base = `/u/${encodeURIComponent(owner.username)}`;
  const followers = followerCount(owner.id);
  const following = isFollowing(viewer?.id, owner.id);
  const pubLists = listsOf(owner.id, !mine);
  const m = marks(viewer?.id, selling.map((l) => l.car_id));
  // Lo que ha publicado en la comunidad (Novedades), paginado aparte con ?ppag=.
  const posted = postsOf(owner.id, viewer?.id, parseInt(ppag ?? '', 10) || 1);
  const tabs = [
    { id: 'venta', name: t('A la venta'), n: totalAds }, { id: 'coleccion', name: t('La colección'), n: showGarage ? units : null },
    ...(posted.total || mine ? [{ id: 'publicaciones', name: t('Publicaciones'), n: posted.total }] : []),
    { id: 'valoraciones', name: t('Valoraciones'), n: score?.n ?? 0 }, ...(pubLists.length ? [{ id: 'listas', name: mine ? t('Mis listas') : t('Listas'), n: pubLists.length }] : []),
  ];
  // Sin nada elegido, se abre por lo que vende; si no vende, por su colección.
  const tab = tipo || pag ? 'coleccion' : ppag ? 'publicaciones' : tabs.find((x) => x.id === ver)?.id ?? (selling.length ? 'venta' : 'coleccion');
  // En la vitrina, lo mejor de su colección; si es privada, lo mejor de lo que vende.
  const top = items.length ? best(items).map((i) => ({ ...i, href: carUrl(i.id) })) : best(selling.map((l) => ({ ...l, id: l.car_id, href: `/anuncio/${l.id}` })));

  return (
    <>
      <Flash ok={ok} />
      <Vitrina label={t('Sus piezas más codiciadas')} cars={top}>
        <UserAvatar user={owner}/>
        <h1>@{owner.username}</h1>
        {shop?.shop_name && <p><strong>{shop.shop_name}</strong></p>}
        {(selling.length>0 || shop?.country) && <p>{owner.seller_type==='tienda'?t('Tienda (profesional)'):t('Particular')}
          {shop?.country && <> · {countryName(shop.country,locale)} · {t('Preparación')} {t('Hasta {n} días',{n:shop.dispatch_days})}</>}</p>}
        <p>{owner.location && <>{owner.location} · </>}{t('en {site} desde {year}', { site: SITE.name, year: new Date(owner.created_at.replace(' ', 'T') + 'Z').getFullYear() })}</p>
        <p><Stars score={score} /></p>
        {owner.bio && <p className="bio">{owner.bio}</p>}
        <dl className="va-figs">
          <div><dt>{done.sold === 1 ? t('venta') : t('ventas')}</dt><dd>{num(done.sold)}</dd></div>
          <div><dt>{done.bought === 1 ? t('compra') : t('compras')}</dt><dd>{num(done.bought)}</dd></div>
          <div><dt>{followers === 1 ? t('seguidor') : t('seguidores')}</dt><dd>{num(followers)}</dd></div>
        </dl>
        {!mine && (
          <form action={toggleFollow} className="va-btns">
            <input type="hidden" name="user" value={owner.id} />
            <SubmitButton className={following ? 'btn ghost' : 'btn'}>{following ? t('✓ Siguiendo') : t('Seguir')}</SubmitButton>
          </form>
        )}
      </Vitrina>

      {mine && (
        <details className="panel profile-edit">
          <summary>{t('Editar mi perfil')}</summary>
          <form action={updateProfile} className="form-col">
            <label>{t('Ubicación')}<input name="location" maxLength={60} defaultValue={owner.location ?? ''} placeholder={t('Ciudad, país')} /></label>
            <label>{t('Sobre mí')}<textarea name="bio" rows={3} maxLength={300} defaultValue={owner.bio ?? ''} placeholder={t('Qué coleccionas, qué buscas, cómo envías…')} /></label>
            <div className="row">
              <SubmitButton pendingText={t('Guardando…')}>{t('Guardar perfil')}</SubmitButton>
              <span className="muted small">
                {owner.public ? t('Tu garaje es público.') : t('Tu garaje es privado.')} <Link href="/garaje">{t('Cambiarlo en Mi garaje')}</Link> · <Link href="/cuenta">{t('Mi cuenta')}</Link>
              </span>
            </div>
          </form>
        </details>
      )}

      <nav className="tabs" aria-label={t('Secciones del perfil')}>
        {tabs.map((x) => <Link key={x.id} href={`${base}?ver=${x.id}`} scroll={false} className={tab === x.id ? 'on' : ''} aria-current={tab === x.id ? 'page' : undefined}>{x.name} {x.n != null && <span>{num(x.n)}</span>}</Link>)}
      </nav>

      <section className="pe-body">
        {tab === 'venta' && (selling.length === 0 ? <p className="empty">{mine ? <>{t('No tienes nada a la venta.')} <Link href="/vender">{t('Publica un coche')}</Link>.</> : t('Ahora mismo no vende nada.')}</p> : (
          <><div className="pe-cards">
            {selling.map((l, i) => (
              <ShopCard key={l.id} c={{ ...l, id: l.car_id, low: l.price, sellers: 1, last: null }} exact wished={!!m.wished[l.car_id]} eager={i < 5}
                href={`/anuncio/${l.id}`} photo={l.photo ? listingPhoto(l.id, l.photo) : undefined} foot={`${t(l.condition)} · ${t(l.packaging)}`} />
            ))}
          </div>
          <MorePages page={salePage} pages={salePages} href={n=>`${base}?ver=venta&spag=${n}`} /></>
        ))}
        {tab === 'listas' && (
          <>
            {mine && <p><Link href="/listas" className="link-arrow">{t('Gestionar')}</Link></p>}
            <div className="series-grid">
              {pubLists.map((l) => (
                <Link key={l.id} href={`/lista/${l.id}`} className="series-card">
                  <span className="tile-img"><CarImage src={l.cover} alt="" color={l.cover_color} width={360} /></span>
                  <span>
                    <strong>{l.name}</strong>
                    <span className="muted small">{l.n === 1 ? t('{n} coche', { n: 1 }) : t('{n} coches', { n: l.n })}{mine && ` · ${l.public ? t('Pública') : t('Privada')}`}</span>
                  </span>
                </Link>
              ))}
            </div>
          </>
        )}
        {tab === 'publicaciones' && (posted.total === 0 ? (
          <p className="empty">{mine ? <>{t('Todavía no has publicado nada.')} <Link href="/novedades">{t('Publicar en Novedades')}</Link></> : t('Todavía no ha publicado nada.')}</p>
        ) : (
          <>
            <ul className="cm-list">
              {posted.posts.map((p) => <li key={p.id}><PostCard p={p} viewerId={viewer?.id} back={`${base}?ver=publicaciones${posted.page > 1 ? `&ppag=${posted.page}` : ''}`} /></li>)}
            </ul>
            <MorePages page={posted.page} pages={posted.pages} href={(n) => `${base}?ver=publicaciones&ppag=${n}`} />
          </>
        ))}
        {tab === 'valoraciones' && (reviews.length === 0 ? <p className="empty">{t('Todavía no tiene valoraciones. Se dejan al terminar un trato.')}</p> : (
          <ul className="reviews">
            {reviews.map((r) => (
              <li key={r.id}>
                <Stars score={{ avg: r.stars, n: 1 }} bare />
                {r.comment && <p>«{r.comment}»</p>}
                <span className="muted small">
                  <Link href={`/u/${encodeURIComponent(r.author)}`}>@{r.author}</Link> · {t('como {role}', { role: t(r.role) })}{r.car && ` · ${r.car}`} · {date(r.created_at)}
                </span>
              </li>
            ))}
          </ul>
        ))}
        {tab === 'coleccion' && (!showGarage ? (
          <p className="empty">{t('@{who} mantiene su garaje en privado.', { who: owner.username })}</p>
        ) : items.length === 0 ? (
          <p className="empty">{t('Este garaje todavía está vacío.')}</p>
        ) : (
          <>
            {mine && !owner.public && <p className="muted small">{t('Tu garaje es privado: esta parte solo la ves tú.')}</p>}
            {tiers.length > 1 && (
              <p className="sortbar" role="group" aria-label={t('Filtrar por tipo')}>
                <Link href={`${base}?ver=coleccion`} className={!tipo ? 'on' : ''}>{t('Todos')}</Link>
                {tiers.map(([k, n]) => (
                  <Link key={k} href={`${base}?tipo=${k}`} className={tipo === k ? 'on' : ''} aria-current={tipo === k ? 'true' : undefined}>
                    {t(TIER_LABEL[k])} <span className="count">{n}</span>
                  </Link>
                ))}
              </p>
            )}
            <div className="wall">
              {shown.slice((page - 1) * PER, page * PER).map((it, i) => <ShowTile key={it.gid} item={{ ...it, listing_id: null, model: null }} href={carUrl(it.id)} eager={i < 12} />)}
            </div>
            <MorePages page={page} pages={pages} href={(n) => `${base}?${new URLSearchParams({ ...(tipo ? { tipo } : {}), pag: String(n) })}`} />
          </>
        ))}
      </section>

      {!mine && (
        <div className="pe-report">
          <Link href={`/denunciar?tipo=user&id=${owner.id}`} className="report-link">{t('Denunciar a este usuario')}</Link>
          {viewer && (
            <form action={toggleBlock}>
              <input type="hidden" name="user" value={owner.id} />
              <button className="link report-link" title={t('No podrá abrir tratos contigo.')}>{isBlocked(viewer.id, owner.id) ? t('Desbloquear a este usuario') : t('Bloquear a este usuario')}</button>
            </form>
          )}
        </div>
      )}

      {!viewer && (
        <section className="hero compact">
          <h2>{t('¿Tú también coleccionas?')}</h2>
          <p>{t('Guarda tus coches, enseña tu vitrina y compra o vende a otros coleccionistas.')}</p>
          <p className="row"><Link href="/registro" className="btn">{t('Crear mi garaje gratis')}</Link></p>
        </section>
      )}
    </>
  );
}
