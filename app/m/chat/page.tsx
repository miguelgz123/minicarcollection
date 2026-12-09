import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { MvLogin, MvTop } from '@/components/movil/partes';
import { currentUser } from '@/lib/auth';
import { STEP_LABEL, dealsOf, sysText } from '@/lib/deals';
import { listingPhoto } from '@/lib/queries';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Tratos' };

export default async function MvChat() {
  const { t, money, date } = await i18n();
  const user = await currentUser();
  if (!user) return (<><MvTop title={t('Tratos')} /><MvLogin next="/m/chat" why={t('Entra para ver tus conversaciones con compradores y vendedores.')} /></>);
  const deals = dealsOf(user.id);
  return (
    <>
      <MvTop title={t('Tratos')} sub={t('Compras y ventas, con su conversación')} />
      {deals.length === 0 ? (
        <section className="mv-empty">
          <p>{t('Aún no tienes tratos. Cuando pidas un coche o alguien quiera uno tuyo, la conversación aparecerá aquí.')}</p>
          <Link className="mv-btn block" href="/m/mercado">{t('Ir al mercado')}</Link>
        </section>
      ) : (
        <ul className="mv-deals">
          {deals.map((d) => {
            const other = d.seller_id === user.id ? d.buyer : d.seller;
            const last = d.last_sys ? sysText(t, d.last_body) : d.last_body;
            return (
              <li key={d.id}>
                <Link href={`/m/chat/${d.id}`}>
                  <span className="mv-pic"><CarImage src={d.photo ? listingPhoto(d.listing_id, d.photo) : d.image_url} alt="" color={d.color} width={160} /></span>
                  <span className="mv-what">
                    <strong>{d.name}</strong>
                    <small>@{other} · {d.seller_id === user.id ? t('Vendes') : t('Compras')} · {money(d.price)}</small>
                    <small>{last ?? ''}</small>
                  </span>
                  <span className="mv-side">
                    <span className="mv-step">{t(STEP_LABEL[d.status] ?? d.status)}</span>
                    {d.unread > 0 ? <b aria-label={t('{n} sin leer', { n: d.unread })}>{d.unread}</b> : <span>{date(d.last_at ?? d.updated_at)}</span>}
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
