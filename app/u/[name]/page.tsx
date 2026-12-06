import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarCard, Flash, MorePages, ShowTile, Stars } from '@/components/ui';
import { SubmitButton } from '@/components/client';
import { get } from '@/lib/db';
import { dealStats, ratingsFor, scores } from '@/lib/deals';
import { garageOf, listings } from '@/lib/queries';
import { SITE } from '@/lib/site';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { decode, flat } from '@/lib/safe';
import { followerCount, isBlocked, isFollowing, listsOf } from '@/lib/social';
import { toggleBlock, toggleFollow } from '@/app/social-actions';
import { CarImage } from '@/components/CarImage';
import { currentUser } from '@/lib/auth';
import { updateProfile } from '@/app/actions';

type Owner = { id: number; username: string; location: string | null; bio: string | null; public: number; created_at: string };
const TIER_ORDER = ['sth', 'rlc', 'convention', 'redline', 'th', 'premium', 'vintage', 'mainline'];
const find = (name: string) =>
  get<Owner>('SELECT id, username, location, bio, public, created_at FROM users WHERE username = ? AND deleted_at IS NULL AND suspended = 0', decode(name).toLowerCase());

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  const o = find((await params).name);
  const { t } = await i18n();
  return { title: o ? `@${o.username}` : t('Usuario no encontrado') };
}

// Perfil: quién es, su reputación y lo que vende se ven siempre; la colección, solo si su garaje es público.
export default async function Perfil({ params, searchParams }: {
  params: Promise<{ name: string }>; searchParams: Promise<{ tipo?: string; ok?: string; pag?: string }>;
}) {
  const owner = find((await params).name);
  if (!owner) notFound();
  const viewer = await currentUser();
  const { t, money, num, date } = await i18n();
  const mine = viewer?.id === owner.id;
  const { tipo, ok, pag } = flat(await searchParams);

  const showGarage = !!owner.public || mine;
  const items = showGarage ? garageOf(owner.id, 'valor') : [];
  const units = items.reduce((a, i) => a + i.qty, 0);
  const tiers = TIER_ORDER.map((k) => [k, items.filter((i) => i.tier === k).length] as const).filter(([, n]) => n > 0);
  const shown = tipo ? items.filter((i) => i.tier === tipo) : items;
  const PER = 120;
  const pages = Math.max(1, Math.ceil(shown.length / PER));
  const page = Math.min(pages, Math.max(1, parseInt(pag ?? '', 10) || 1));
  const selling = listings({ where: `l.status = 'active' AND l.seller_id = ?`, params: [owner.id], limit: 100 });
  const score = scores([owner.id])[owner.id];
  const reviews = ratingsFor(owner.id);
  const done = dealStats(owner.id);
  const base = `/u/${encodeURIComponent(owner.username)}`;
  const followers = followerCount(owner.id);
  const following = isFollowing(viewer?.id, owner.id);
  const pubLists = listsOf(owner.id, !mine);

  return (
    <>
      <Flash ok={ok} />
      <section className="pub-head profile">
        <div>
          <p className="eyebrow">{t('Coleccionista')}</p>
          <h1>@{owner.username}</h1>
          <p className="muted">
            {owner.location && <>{owner.location} · </>}{t('en {site} desde {year}', { site: SITE.name, year: new Date(owner.created_at.replace(' ', 'T') + 'Z').getFullYear() })}
          </p>
          <p><Stars score={score} /></p>
          {owner.bio && <p className="bio">{owner.bio}</p>}
          {!mine && (
            <form action={toggleFollow}>
              <input type="hidden" name="user" value={owner.id} />
              <SubmitButton className={following ? 'btn ghost' : 'btn'}>{following ? t('✓ Siguiendo') : t('Seguir')}</SubmitButton>
            </form>
          )}
          {!mine && <p><Link href={`/denunciar?tipo=user&id=${owner.id}`} className="report-link">{t('Denunciar a este usuario')}</Link></p>}
          {viewer && !mine && (
            <form action={toggleBlock}>
              <input type="hidden" name="user" value={owner.id} />
              <button className="link report-link" title={t('No podrá abrir tratos contigo.')}>{isBlocked(viewer.id, owner.id) ? t('Desbloquear a este usuario') : t('Bloquear a este usuario')}</button>
            </form>
          )}
        </div>
        <ul className="stats">
          <li><strong>{num(done.sold)}</strong> {done.sold === 1 ? t('venta') : t('ventas')}</li>
          <li><strong>{num(done.bought)}</strong> {done.bought === 1 ? t('compra') : t('compras')}</li>
          <li><strong>{num(selling.length)}</strong> {t('a la venta')}</li>
          <li><strong>{num(followers)}</strong> {followers === 1 ? t('seguidor') : t('seguidores')}</li>
          {showGarage && <li><strong>{num(units)}</strong> {units === 1 ? t('coche') : t('coches')}</li>}
        </ul>
      </section>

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

      <section>
        <div className="sec-head"><h2>{t('A la venta')}</h2></div>
        {selling.length === 0 ? <p className="empty">{mine ? <>{t('No tienes nada a la venta.')} <Link href="/vender">{t('Publica un coche')}</Link>.</> : t('Ahora mismo no vende nada.')}</p> : (
          <div className="grid">
            {selling.map((l, i) => (
              <CarCard key={l.id} car={{ ...l, id: l.car_id }} href={`/anuncio/${l.id}`} eager={i < 6}>
                <strong>{money(l.price)}</strong>
                <span className="muted small">{t(l.packaging)} · {t(l.condition)}</span>
              </CarCard>
            ))}
          </div>
        )}
      </section>

      {pubLists.length > 0 && (
        <section>
          <div className="sec-head"><h2>{mine ? t('Mis listas') : t('Listas')}</h2>{mine && <Link href="/listas" className="link-arrow">{t('Gestionar')}</Link>}</div>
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
        </section>
      )}

      <section>
        <div className="sec-head"><h2>{t('Valoraciones')} {reviews.length > 0 && <span className="count">{score?.n ?? reviews.length}</span>}</h2></div>
        {reviews.length === 0 ? <p className="empty">{t('Todavía no tiene valoraciones. Se dejan al terminar un trato.')}</p> : (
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
        )}
      </section>

      <section>
        <div className="sec-head"><h2>{t('La colección')}</h2></div>
        {!showGarage ? (
          <p className="empty">{t('@{who} mantiene su garaje en privado.', { who: owner.username })}</p>
        ) : items.length === 0 ? (
          <p className="empty">{t('Este garaje todavía está vacío.')}</p>
        ) : (
          <>
            {mine && !owner.public && <p className="muted small">{t('Tu garaje es privado: esta parte solo la ves tú.')}</p>}
            {tiers.length > 1 && (
              <p className="sortbar" role="group" aria-label={t('Filtrar por tipo')}>
                <Link href={base} className={!tipo ? 'on' : ''}>{t('Todos')}</Link>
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
        )}
      </section>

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
