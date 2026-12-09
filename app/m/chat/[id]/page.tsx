import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sendMessage } from '@/app/actions';
import { CarImage } from '@/components/CarImage';
import { MvDemo, MvLogin, MvTop } from '@/components/movil/partes';
import { currentUser } from '@/lib/auth';
import { STEP_LABEL, chatOpen, getDeal, messagesOf, sysText } from '@/lib/deals';
import { listingPhoto } from '@/lib/queries';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Trato' };

export default async function MvTrato({ params }: { params: Promise<{ id: string }> }) {
  const { t, money, dateTime } = await i18n();
  const { id } = await params;
  const user = await currentUser();
  if (!user) return (<><MvTop title={t('Trato')} back="/m/chat" /><MvLogin next={`/m/chat/${Number(id) || ''}`} why={t('Entra para ver esta conversación.')} /></>);
  const d = getDeal(Number(id), user.id);
  if (!d) notFound();
  const msgs = messagesOf(d.id);
  const other = d.seller_id === user.id ? d.buyer : d.seller;
  const open = chatOpen(d);
  return (
    <>
      <MvTop title={`@${other}`} back="/m/chat" sub={t(STEP_LABEL[d.status] ?? d.status)} />
      <Link className="mv-deal-car" href={`/tratos/${d.id}`}>
        <span className="mv-pic"><CarImage src={d.photo ? listingPhoto(d.listing_id, d.photo) : d.image_url} alt="" color={d.color} width={200} /></span>
        <div><strong>{d.name}</strong><small>{money(d.price)} · {t(d.condition)} · {t(d.packaging)}</small></div>
        <span className="mv-btn ghost sm">{t('Pasos')}</span>
      </Link>
      <MvDemo>{t('En el prototipo, al enviar un mensaje se abre el trato en la web.')}</MvDemo>
      <ol className="mv-msgs" aria-live="polite">
        {msgs.map((m) => (
          <li key={m.id} className={m.sender_id == null ? 'sys' : m.sender_id === user.id ? 'me' : ''}>
            <p>{m.sender_id == null ? sysText(t, m.body) : m.body}</p>
            {m.sender_id != null && <small>{dateTime(m.created_at)}</small>}
          </li>
        ))}
      </ol>
      {open ? (
        <form className="mv-compose" action={sendMessage}>
          <input type="hidden" name="deal" value={d.id} />
          <input name="body" required maxLength={2000} placeholder={t('Escribe un mensaje')} aria-label={t('Mensaje')} autoComplete="off" />
          <button className="mv-btn sm" type="submit">{t('Enviar')}</button>
        </form>
      ) : <p className="mv-p" style={{ textAlign: 'center' }}>{t('Este trato está cerrado: ya no se pueden enviar mensajes.')}</p>}
    </>
  );
}
