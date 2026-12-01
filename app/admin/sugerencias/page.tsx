import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { isAdmin } from '@/lib/moderation';
import { flat } from '@/lib/safe';
import { suggestionsList } from '@/lib/social';
import { resolveSuggestion } from '@/app/social-actions';

export const metadata: Metadata = { title: 'Avisos del catálogo', robots: { index: false } };

export default async function Sugerencias({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser('/admin/sugerencias');
  if (!isAdmin(user)) notFound();
  const sp = flat(await searchParams);
  const { t, dateTime } = await i18n();
  const closed = sp.ver === 'cerrados';
  const open = suggestionsList('open');
  const list = closed ? suggestionsList('closed') : open;
  return (
    <>
      <h1>{t('Avisos del catálogo')}</h1>
      <nav className="tabs" aria-label={t('Avisos del catálogo')}>
        <Link href="/admin/sugerencias" className={closed ? '' : 'on'}>{t('Pendientes')} <span>{open.length}</span></Link>
        <Link href="/admin/sugerencias?ver=cerrados" className={closed ? 'on' : ''}>{t('Resueltas')}</Link>
        <Link href="/admin/denuncias">{t('Denuncias')}</Link>
      </nav>
      {list.length === 0 ? <p className="empty" style={{ marginTop: 18 }}>{t('No hay avisos.')}</p> : (
        <ul className="reports">
          {list.map((s) => (
            <li key={s.id} className="panel">
              <p className="row between">
                <strong>#{s.id} · {t(s.kind)}</strong>
                <span className="muted small">{dateTime(s.created_at)}</span>
              </p>
              <p className="muted small">
                {s.author ? <Link href={`/u/${encodeURIComponent(s.author)}`}>@{s.author}</Link> : t('anónimo')}
                {s.car_id && <>{' · '}<Link href={carUrl(s.car_id)}>{[s.car, s.year].filter(Boolean).join(' ') || s.car_id}</Link></>}
                {s.url && <>{' · '}<a href={s.url} target="_blank" rel="noreferrer nofollow">{t('enlace')}</a></>}
              </p>
              <p className="report-text">{s.details}</p>
              {s.status === 'open' ? (
                <form action={resolveSuggestion} className="row">
                  <input type="hidden" name="id" value={s.id} />
                  <button name="status" value="done" className="btn">{t('Corregido')}</button>
                  <button name="status" value="dismissed" className="btn ghost">{t('Descartar')}</button>
                </form>
              ) : <p style={{ margin: 0 }}><span className="pill">{s.status === 'done' ? t('Corregido') : t('Descartado')}</span></p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
