import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { STEP_LABEL, dealsOf, isClosed, sysText } from '@/lib/deals';
import { i18n } from '@/lib/i18n';

/** Conversaciones del usuario. `current` es la que está abierta al lado. */
export async function ChatList({ userId, closed, current }: { userId: number; closed: boolean; current?: number }) {
  const { t, money, date } = await i18n();
  const all = dealsOf(userId);
  const open = all.filter((d) => !isClosed(d.status));
  const shown = closed ? all.filter((d) => isClosed(d.status)) : open;
  return (
    <div className="ch-list">
      <nav className="tabs" aria-label={t('Chat')}>
        <Link href="/tratos" className={closed ? '' : 'on'}>{t('En curso')} <span>{open.length}</span></Link>
        <Link href="/tratos?ver=cerrados" className={closed ? 'on' : ''}>{t('Cerrados')} <span>{all.length - open.length}</span></Link>
      </nav>
      {shown.length === 0 && (
        <div className="ch-none">
          <p><strong>{closed ? t('Aún no has cerrado ningún trato.') : t('No tienes tratos en curso.')}</strong></p>
          <p>{t('Cuando pulses «Quiero comprarlo» en un coche, o alguien lo pulse en uno tuyo, la conversación aparecerá aquí.')}</p>
          <p><Link href="/mercado" className="btn">{t('Ir al mercado')}</Link></p>
        </div>
      )}
      <ul>
        {shown.map((d) => {
          const selling = d.seller_id === userId;
          return (
            <li key={d.id}>
              <Link href={`/tratos/${d.id}`} className={d.unread && d.id !== current ? 'ch-it unread' : 'ch-it'} aria-current={d.id === current ? 'page' : undefined}>
                <span className="mk-th"><CarImage src={d.image_url} alt="" color={d.color} width={240} /></span>
                <span className="ch-what">
                  <span className="ch-top"><strong>@{selling ? d.buyer : d.seller}</strong><small>{date(d.last_at ?? d.updated_at)}</small></span>
                  <span>{selling ? t('Vendes') : t('Compras')} · {d.name} · {money(d.price)}</span>
                  <span className="ch-last">{d.last_body ? (d.last_sys ? sysText(t, d.last_body) : d.last_body) : t('Sin mensajes')}</span>
                </span>
                <span className={`ch-st st-${d.status}`}>{t(STEP_LABEL[d.status])}</span>
                {d.unread > 0 && d.id !== current && <span className="dot" aria-label={t('{n} sin leer', { n: d.unread })}>{d.unread}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
