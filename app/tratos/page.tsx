import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { STEP_LABEL, dealsOf, isClosed, sysText } from '@/lib/deals';
import { i18n } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Chat') };
}

export default async function Tratos({ searchParams }: { searchParams: Promise<{ ver?: string }> }) {
  const user = await requireUser('/tratos');
  const { t, money, date } = await i18n();
  const { ver } = flat(await searchParams);
  const all = dealsOf(user.id);
  const open = all.filter((d) => !isClosed(d.status));
  const shown = ver === 'cerrados' ? all.filter((d) => isClosed(d.status)) : open;
  return (
    <>
      <div className="sec-head">
        <h1>{t('Chat')}</h1>
        <Link href="/ventas" className="link-arrow">{t('Mis anuncios')}</Link>
      </div>
      <p className="muted">{t('Cada trato es la conversación con otro coleccionista sobre un coche, con sus pasos: reservado, pagado, enviado y recibido.')}</p>
      <nav className="tabs" aria-label={t('Chat')}>
        <Link href="/tratos" className={ver !== 'cerrados' ? 'on' : ''}>{t('En curso')} <span>{open.length}</span></Link>
        <Link href="/tratos?ver=cerrados" className={ver === 'cerrados' ? 'on' : ''}>{t('Cerrados')} <span>{all.length - open.length}</span></Link>
      </nav>
      {shown.length === 0 ? (
        <div className="empty" style={{ marginTop: 18 }}>
          <p><strong>{ver === 'cerrados' ? t('Aún no has cerrado ningún trato.') : t('No tienes tratos en curso.')}</strong></p>
          <p>{t('Cuando pulses «Lo quiero» en un coche, o alguien lo pulse en uno tuyo, la conversación aparecerá aquí.')}</p>
          <p><Link href="/mercado" className="btn">{t('Ir al mercado')}</Link></p>
        </div>
      ) : (
        <ul className="deals">
          {shown.map((d) => {
            const selling = d.seller_id === user.id;
            return (
              <li key={d.id}>
                <Link href={`/tratos/${d.id}`} className={d.unread ? 'deal unread' : 'deal'}>
                  <span className="deal-img tile-img"><CarImage src={d.image_url} alt="" color={d.color} width={360} /></span>
                  <span className="deal-main">
                    <strong>{d.name} {d.year && <span className="muted">{d.year}</span>}</strong>
                    <span className="muted small">{selling ? t('Vendes a @{who}', { who: d.buyer }) : t('Compras a @{who}', { who: d.seller })} · {money(d.price)}</span>
                    <span className="deal-last small">{d.last_body ? (d.last_sys ? sysText(t, d.last_body) : d.last_body) : t('Sin mensajes')}</span>
                  </span>
                  <span className="deal-side">
                    <span className={`pill st-${d.status}`}>{t(STEP_LABEL[d.status])}</span>
                    <span className="muted small">{date(d.last_at ?? d.updated_at)}</span>
                    {d.unread > 0 && <span className="dot" aria-label={t('{n} sin leer', { n: d.unread })}>{d.unread}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
