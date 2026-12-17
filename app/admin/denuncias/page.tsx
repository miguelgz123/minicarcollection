import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SubmitButton } from '@/components/client';
import { requireUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { KIND_NAME, isAdmin, reportsList } from '@/lib/moderation';
import { resolveReport, unsuspend } from '@/app/account-actions';

export const metadata: Metadata = { title: 'Moderación', robots: { index: false } };

const DECISION: Record<string, string> = { close: 'Trato cerrado', clean: 'Perfil limpiado', dismiss: 'Desestimada', remove: 'Anuncio retirado', removepost: 'Contenido retirado', removecar: 'Ficha retirada', suspend: 'Cuenta suspendida' };

export default async function Denuncias({ searchParams }: { searchParams: Promise<{ ver?: string; ok?: string; error?: string }> }) {
  const user = await requireUser('/admin/denuncias');
  if (!isAdmin(user)) notFound();
  const sp = flat(await searchParams);
  const { t, dateTime } = await i18n();
  const closed = sp.ver === 'cerradas';
  const open = reportsList('open');
  const list = closed ? reportsList('closed') : open;
  return (
    <>
      <h1>{t('Moderación')}</h1>
      <nav className="tabs" aria-label={t('Denuncias')}>
        <Link href="/admin/denuncias" className={closed ? '' : 'on'}>{t('Pendientes')} <span>{open.length}</span></Link>
        <Link href="/admin/denuncias?ver=cerradas" className={closed ? 'on' : ''}>{t('Resueltas')}</Link>
        <Link href="/admin/sugerencias">{t('Avisos del catálogo')}</Link>
      </nav>
      {sp.ok && <p className="flash ok" role="status">{t('Decisión guardada.')}</p>}
      {sp.error==='protegido' && <p className="flash err" role="alert">{t('Hay un pago, una suscripción, una disputa o una cuenta protegida. Revisa la operación antes de actuar.')}</p>}
      {sp.error==='motivo' && <p className="flash err" role="alert">{t('Para retirar un anuncio, una publicación o una ficha, o suspender una cuenta, hay que escribir el motivo: es lo que verá el usuario afectado.')}</p>}
      {list.length === 0 ? <p className="empty" style={{ marginTop: 18 }}>{closed ? t('Aún no hay denuncias resueltas.') : t('No hay denuncias pendientes.')}</p> : (
        <ul className="reports">
          {list.map((r) => (
            <li key={r.id} className="panel">
              <p className="row between">
                <strong>#{r.id} · {t(KIND_NAME[r.kind])} · {t(r.reason)}</strong>
                <span className="muted small">{dateTime(r.created_at)}</span>
              </p>
              <p className="muted small">
                {t('Denuncia')}: {r.reporter ? <Link href={`/u/${encodeURIComponent(r.reporter)}`}>@{r.reporter}</Link> : t('anónimo')}{r.contact && ` (${r.contact})`}
                {' · '}{t('Sobre')}: {r.about ? <Link href={`/u/${encodeURIComponent(r.about)}`}>@{r.about}</Link> : '—'}{r.about_suspended ? ` (${t('suspendido')})` : ''}
                {r.listing_id && <>{' · '}<Link href={`/anuncio/${r.listing_id}`}>{r.car ?? t('Anuncio')} #{r.listing_id}</Link> ({r.listing_status})</>}
              </p>
              {(r.kind === 'post' || r.kind === 'comment') && (
                <p className="muted small">
                  {r.content === null ? t('El contenido ya no existe.') : <>{t('Contenido denunciado')}: «{r.content}»</>}
                  {r.post_id && <>{' · '}<Link href={r.kind === 'comment' ? `/novedades/${r.post_id}#c${r.target_id}` : `/novedades/${r.post_id}`}>{t('Ver')}</Link></>}
                </p>
              )}
              {r.kind === 'car' && (
                <p className="muted small">
                  {r.ficha_id === null ? t('La ficha ya no existe o ya no es de este usuario.') : <>{t('Ficha denunciada')}: «{r.content}»{' · '}<Link href={`/coche/${encodeURIComponent(r.ficha_id)}`}>{t('Ver')}</Link></>}
                </p>
              )}
              <p className="report-text">{r.details}</p>
              {r.status === 'open' ? (
                <form action={resolveReport} className="form-col">
                  <input type="hidden" name="id" value={r.id} />
                  <label>{t('Motivo de la decisión (lo verá el usuario afectado)')}<input name="note" maxLength={500} /></label>
                  <div className="row">
                    <button name="action" value="dismiss" className="btn ghost">{t('Desestimar')}</button>
                    {r.listing_id && ['active', 'reserved', 'sold'].includes(r.listing_status ?? '') && <button name="action" value="remove" className="btn">{t('Retirar el anuncio')}</button>}
                    {r.kind === 'deal' && <button name="action" value="close" className="btn">{t('Cerrar el trato')}</button>}
                    {r.kind === 'post' && r.content !== null && <button name="action" value="removepost" className="btn">{t('Retirar la publicación')}</button>}
                    {r.kind === 'comment' && r.content !== null && <button name="action" value="removepost" className="btn">{t('Retirar el comentario')}</button>}
                    {r.kind === 'car' && r.ficha_id !== null && <button name="action" value="removecar" className="btn" title={t('Si nadie más la usa, la ficha desaparece; si está en otros garajes o en anuncios, queda vacía como «Ficha retirada» y sale del buscador.')}>{t('Retirar la ficha')}</button>}
                    {r.about && <button name="action" value="clean" className="btn" title={t('Borra su texto y su ciudad, pone en privado su garaje y sus listas, quita los comentarios de sus valoraciones y borra lo que publicó en la comunidad.')}>{t('Limpiar el perfil')}</button>}
                    {r.about && !r.about_suspended && <button name="action" value="suspend" className="btn danger">{t('Suspender la cuenta')}</button>}
                  </div>
                </form>
              ) : (
                <div className="row between">
                  <p style={{ margin: 0 }}><span className="pill">{t(DECISION[r.action ?? 'dismiss'])}</span> {r.resolution && <span className="muted">«{r.resolution}»</span>} <span className="muted small">{r.resolved_at && dateTime(r.resolved_at)}</span></p>
                  {r.action === 'suspend' && r.about_suspended ? (
                    <form action={unsuspend}><input type="hidden" name="user" value={r.about_user_id ?? ''} /><SubmitButton className="btn sm ghost">{t('Levantar la suspensión')}</SubmitButton></form>
                  ) : null}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
