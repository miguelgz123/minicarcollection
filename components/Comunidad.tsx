import Link from 'next/link';
import '@/app/novedades/comunidad.css';
import { CarImage } from '@/components/CarImage';
import { ConfirmButton, PhotoField, SubmitButton } from '@/components/client';
import { i18n } from '@/lib/i18n';
import { COMMENT_MAX, POST_MAX, postPhoto, type Post, type PostComment } from '@/lib/posts';
import { addComment, createPost, deleteComment, deletePost, toggleLike } from '@/app/post-actions';

// Piezas de la comunidad: pestañas del feed, formulario de publicar, tarjeta de publicación y comentarios.
// Todo el texto de los usuarios se pinta como texto (React lo escapa); nada se interpreta como HTML.

export type FeedTab = 'todo' | 'siguiendo' | 'lanzamientos';
export const FEED_TABS: FeedTab[] = ['todo', 'siguiendo', 'lanzamientos'];
const TAB_LABEL: Record<FeedTab, string> = { todo: 'Todo', siguiendo: 'Siguiendo', lanzamientos: 'Lanzamientos' };
export const tabHref = (tab: FeedTab, extra = '') => (tab === 'todo' && !extra ? '/novedades' : `/novedades?ver=${tab}${extra}`);
const loginHref = (next: string) => `/login?next=${encodeURIComponent(next)}`;

export async function FeedTabs({ on }: { on: FeedTab }) {
  const { t } = await i18n();
  return (
    <nav className="tabs cm-tabs" aria-label={t('Novedades')}>
      {FEED_TABS.map((x) => (
        <Link key={x} href={tabHref(x)} className={x === on ? 'on' : ''} aria-current={x === on ? 'page' : undefined}>{t(TAB_LABEL[x])}</Link>
      ))}
    </nav>
  );
}

// Avisos que llegan en la dirección: solo códigos conocidos, nunca texto libre.
const OK: Record<string, string> = { post: 'Publicado. Ya lo puede ver todo el mundo en Novedades.', borrada: 'Publicación borrada.', comentario_borrado: 'Comentario borrado.' };
const ERR: Record<string, string> = {
  vacio: 'Escribe algo antes de enviar.',
  largo: 'El texto es demasiado largo.',
  foto: 'No se pudo guardar la foto. Prueba con otra.',
  coche: 'No encontramos ese coche. Elige uno de tu garaje o pega el enlace de su ficha del catálogo.',
  limite: 'Has publicado mucho en poco tiempo. Vuelve a intentarlo más tarde.',
  bloqueo: 'No puedes comentar en esta publicación.',
  bloqueo_gusta: 'No puedes dar «me gusta» a esta publicación.',
  lleno: 'Esta publicación ya tiene el máximo de comentarios.',
  limite_comentarios: 'Has comentado mucho en poco tiempo. Vuelve a intentarlo más tarde.',
  '1': 'No se pudo completar la operación.',
};
export async function CommunityFlash({ ok, error }: { ok?: string; error?: string }) {
  const { t } = await i18n();
  if (error) return <p className="flash err" role="alert">{t(Object.hasOwn(ERR, error) ? ERR[error] : ERR['1'])}</p>;
  if (ok && Object.hasOwn(OK, ok)) return <p className="flash ok" role="status">{t(OK[ok])}</p>;
  return null;
}

/** Formulario para publicar. Solo se enseña con sesión. */
export async function PostForm({ garage }: { garage: { gid: number; name: string; year: number | null }[] }) {
  const { t } = await i18n();
  return (
    <form action={createPost} className="panel form-col cm-form">
      <label>
        {t('Publicar en la comunidad')}
        <textarea name="body" rows={3} maxLength={POST_MAX} required placeholder={t('Enseña una pieza, cuenta una búsqueda o pregunta algo a otros coleccionistas.')} />
      </label>
      <span className="small muted">{t('Hasta {n} caracteres. Lo que publiques lo puede ver cualquiera.', { n: POST_MAX })}</span>
      <details className="cm-extra">
        <summary>{t('Añadir una foto o un coche (opcional)')}</summary>
        <PhotoField
          alt={t('Foto para tu publicación')}
          title={t('Sube una foto para tu publicación')}
          help={t('Una foto tuya. Se reduce antes de enviarla y se le quitan los datos de la cámara y la ubicación.')}
        />
        {garage.length > 0 && (
          <label>
            {t('Un coche de tu garaje')}
            <select name="garage" defaultValue="">
              <option value="">{t('Ninguno')}</option>
              {garage.map((g) => <option key={g.gid} value={g.gid}>{g.name}{g.year ? ` (${g.year})` : ''}</option>)}
            </select>
          </label>
        )}
        <label>
          {garage.length > 0 ? t('O el enlace de un coche del catálogo') : t('Enlace de un coche del catálogo')}
          <input name="car" maxLength={300} inputMode="url" placeholder={t('Pega aquí el enlace de su ficha')} />
        </label>
      </details>
      <div className="row"><SubmitButton pendingText={t('Publicando…')}>{t('Publicar')}</SubmitButton></div>
    </form>
  );
}

/** Invitación a entrar, para quien no tiene sesión. */
export async function LoginInvite({ next, text }: { next: string; text: string }) {
  const { t } = await i18n();
  return (
    <p className="panel cm-invite">
      <span>{text}</span> <Link href={loginHref(next)} className="btn sm">{t('Entrar')}</Link> <Link href={`/registro?next=${encodeURIComponent(next)}`} className="btn sm ghost">{t('Crear cuenta')}</Link>
    </p>
  );
}

/**
 * Una publicación. `back` es la página en la que se muestra (para volver a ella tras un «me gusta» o un borrado).
 * `detail` la pinta como cabecera de su propia página.
 */
export async function PostCard({ p, viewerId, back, detail }: { p: Post; viewerId?: number; back: string; detail?: boolean }) {
  const { t, tn, dateTime } = await i18n();
  const mine = viewerId === p.user_id;
  const self = `/novedades/${p.id}`;
  const here = detail ? back : `${back}#p${p.id}`;
  return (
    <article className={`cm-post${detail ? ' cm-detail' : ''}`} id={`p${p.id}`}>
      <header className="cm-meta">
        <span className="cm-av" aria-hidden="true">{p.author.slice(0, 1).toUpperCase()}</span>
        <Link href={`/u/${encodeURIComponent(p.author)}`} className="cm-author">@{p.author}</Link>
        {detail ? <span className="muted small">{dateTime(p.created_at)}</span> : <Link href={self} className="muted small">{dateTime(p.created_at)}</Link>}
      </header>
      <p className="cm-text">{p.body}</p>
      {p.photo && (
        <a href={postPhoto(p.id, p.photo)} className="cm-photo" target="_blank" rel="noopener">
          <img src={postPhoto(p.id, p.photo)} alt={t('Foto de la publicación de @{name}', { name: p.author })} loading="lazy" />
        </a>
      )}
      {p.car_id && p.car_name && (
        <Link href={`/coche/${encodeURIComponent(p.car_id)}`} className="cm-car">
          <span className="cm-car-img"><CarImage src={p.car_image} alt="" color={p.car_color} width={160} /></span>
          <span>
            <strong>{p.car_name}</strong>
            <span className="muted small">{[p.car_year, p.car_series].filter(Boolean).join(' · ')}{p.from_garage ? ` · ${t('de su garaje')}` : ''}</span>
          </span>
        </Link>
      )}
      <footer className="cm-actions">
        {viewerId ? (
          <form action={toggleLike}>
            <input type="hidden" name="post" value={p.id} />
            <input type="hidden" name="back" value={here} />
            <button className={`cm-like${p.liked ? ' on' : ''}`} aria-pressed={!!p.liked} title={p.liked ? t('Quitar el «me gusta»') : t('Me gusta')}>
              <span aria-hidden="true">{p.liked ? '♥' : '♡'}</span> {tn(p.likes, '1 me gusta', '{n} me gusta')}
            </button>
          </form>
        ) : (
          <Link href={loginHref(here)} className="cm-like" title={t('Entra para dar «me gusta»')}><span aria-hidden="true">♡</span> {tn(p.likes, '1 me gusta', '{n} me gusta')}</Link>
        )}
        {detail
          ? <span className="muted small">{tn(p.comments, '{n} comentario', '{n} comentarios')}</span>
          : <Link href={`${self}#comentarios`} className="small">{p.comments ? tn(p.comments, '{n} comentario', '{n} comentarios') : t('Comentar')}</Link>}
        <span className="cm-grow" />
        {mine ? (
          <form action={deletePost}>
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="back" value={back} />
            <ConfirmButton className="link" title={t('¿Borrar esta publicación?')} body={<p>{t('Se borran también su foto, sus comentarios y sus «me gusta». No se puede deshacer.')}</p>} confirmLabel={t('Borrar')} danger>
              {t('Borrar')}
            </ConfirmButton>
          </form>
        ) : (
          <Link href={`/denunciar?tipo=post&id=${p.id}`} className="muted small" rel="nofollow">{t('Denunciar')}</Link>
        )}
      </footer>
    </article>
  );
}

/** Comentarios de una publicación, con el formulario para comentar. */
export async function Comments({ post, comments, viewerId, blocked }: { post: Post; comments: PostComment[]; viewerId?: number; blocked: boolean }) {
  const { t, tn, dateTime } = await i18n();
  const self = `/novedades/${post.id}`;
  return (
    <section className="cm-comments" id="comentarios">
      <h2>{comments.length ? tn(comments.length, '{n} comentario', '{n} comentarios') : t('Comentarios')}</h2>
      {comments.length === 0 && <p className="muted">{t('Todavía no hay comentarios.')}</p>}
      {comments.length > 0 && (
        <ul className="cm-clist">
          {comments.map((c) => (
            <li key={c.id} id={`c${c.id}`}>
              <p className="cm-meta">
                <Link href={`/u/${encodeURIComponent(c.author)}`} className="cm-author">@{c.author}</Link>
                <span className="muted small">{dateTime(c.created_at)}</span>
                <span className="cm-grow" />
                {viewerId === c.user_id ? (
                  <form action={deleteComment}>
                    <input type="hidden" name="id" value={c.id} />
                    <input type="hidden" name="back" value={self} />
                    <ConfirmButton className="link" title={t('¿Borrar este comentario?')} body={<p>{t('No se puede deshacer.')}</p>} confirmLabel={t('Borrar')} danger>
                      {t('Borrar')}
                    </ConfirmButton>
                  </form>
                ) : (
                  <Link href={`/denunciar?tipo=comment&id=${c.id}`} className="muted small" rel="nofollow">{t('Denunciar')}</Link>
                )}
              </p>
              <p className="cm-text">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      {!viewerId ? (
        <LoginInvite next={`${self}#comentarios`} text={t('Entra para comentar.')} />
      ) : blocked ? (
        <p className="muted">{t('No puedes comentar en esta publicación.')}</p>
      ) : (
        <form action={addComment} className="form-col cm-form">
          <input type="hidden" name="post" value={post.id} />
          <label>{t('Tu comentario')}<textarea name="body" rows={2} maxLength={COMMENT_MAX} required /></label>
          <div className="row">
            <SubmitButton pendingText={t('Enviando…')}>{t('Comentar')}</SubmitButton>
            <span className="small muted">{t('Hasta {n} caracteres.', { n: COMMENT_MAX })}</span>
          </div>
        </form>
      )}
    </section>
  );
}
