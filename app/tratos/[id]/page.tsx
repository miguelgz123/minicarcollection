import { orderFor, paused } from '@/lib/commerce';
import { paymentMode } from '@/lib/orders.mjs';
import { euros } from '@/lib/fees.mjs';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { ChatList } from '@/components/ChatList';
import { AutoRefresh, ConfirmButton, StarsInput, SubmitButton } from '@/components/client';
import { Stars } from '@/components/ui';
import { get, run } from '@/lib/db';
import { STEPS, STEP_LABEL, chatOpen, getDeal, isClosed, messagesOf, myRating, scores, sysText } from '@/lib/deals';
import { listingPhoto } from '@/lib/queries';
import { DEADLINE_DAYS, NOSHIP_DAYS, RATE_DAYS } from '@/lib/dealcore.mjs';
import { carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';
import { requireUser } from '@/lib/auth';
import { dealStep, rateDeal, sendMessage } from '@/app/actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Trato') };
}

export default async function Trato({ params,searchParams }: { params: Promise<{ id: string }>; searchParams:Promise<{error?:string}> }) {
  const id = Number((await params).id);
  const user = await requireUser(`/tratos/${id}`);
  const { t, money, date, dateTime,locale } = await i18n();
  const d = getDeal(id, user.id);
  if (!d) notFound();
  const selling = d.seller_id === user.id;
  const order = orderFor(d.id);
  const sandbox = paymentMode()==='sandbox' && (!order || order.mode==='sandbox');
  const hold = !!order && (order.state==='pending' || !!order.dispute || paused(order.id));
  const orderError = (await searchParams).error;
  // Abrir la conversación la marca como leída.
  run(`UPDATE deals SET ${selling ? 'seller_seen' : 'buyer_seen'} = datetime('now') WHERE id = ?`, d.id);
  const msgs = messagesOf(d.id);
  const other = selling ? d.buyer : d.seller;
  const otherId = selling ? d.buyer_id : d.seller_id;
  const score = scores([otherId])[otherId];
  const rated = myRating(d.id, user.id);
  const at = STEPS.indexOf(d.status as (typeof STEPS)[number]);
  const closed = isClosed(d.status);

  // Qué le toca hacer a cada uno en cada paso.
  const next: { step: string; label: string; help: string } | null =
    hold ? null : d.status === 'open' && selling ? { step: 'accept', label: t('Aceptar y reservar'), help: t('El coche deja de verse a la venta mientras cerráis el trato.') }
    : d.status === 'accepted' && !selling && sandbox ? {step:'paid', label:t('Simular pago'),help:t('Se simula el pago de todo el pedido. No se mueve dinero.')}
    : d.status === 'paid' && selling ? { step: 'shipped', label: t('Lo he enviado'), help: t('Comprueba que has recibido el pago antes de enviar.') }
    : d.status === 'shipped' && !selling ? { step: 'received', label: t('Lo he recibido'), help: t('Al confirmarlo, el coche pasa a tu garaje y podéis valoraros.') }
    : null;
  const waiting =
    d.status === 'open' ? t('Esperando a que @{who} acepte.', { who: d.seller })
    : d.status === 'accepted' ? t('Esperando a que @{who} pague.', { who: d.buyer })
    : d.status === 'paid' ? t('Esperando a que @{who} lo envíe.', { who: d.seller })
    : d.status === 'shipped' ? t('Esperando a que @{who} confirme que lo ha recibido.', { who: d.buyer })
    : null;
  // Plazos: cuentan desde el último paso. Si este usuario ha denunciado el trato, están en pausa.
  const since = d.step_at ?? d.updated_at;
  const plus = (days: number) => new Date(Date.parse(`${since.replace(' ', 'T')}Z`) + days * 864e5).toISOString().slice(0, 19).replace('T', ' ');
  const past = (days: number) => plus(days) < new Date().toISOString().slice(0, 19).replace('T', ' ');
  const reported = !closed && !!get(`SELECT 1 FROM reports WHERE kind = 'deal' AND target_id = ? AND reporter_id = ? AND status = 'open'`, d.id, user.id);
  const limit = closed ? '' : date(plus(DEADLINE_DAYS[d.status as keyof typeof DEADLINE_DAYS]));
  const deadline = closed ? null
    : reported ? t('Has denunciado este trato: los plazos están en pausa hasta que lo revisemos.')
    : d.status === 'open' ? t('Si el vendedor no responde antes del {date}, el trato se cancela solo.', { date: limit })
    : d.status === 'accepted' ? t('Si el pago no se marca antes del {date}, el trato se cancela y el coche vuelve a estar a la venta.', { date: limit })
    : d.status === 'paid' ? t('Si el envío no se marca antes del {date}, el trato se cierra y lo revisa un moderador.', { date: limit })
    : t('Si el comprador no dice nada antes del {date}, el trato se dará por recibido. Si el coche no llega, hay que denunciarlo antes.', { date: limit });
  const canCancel = !hold && (['open', 'accepted'].includes(d.status) || (d.status === 'paid' && selling && sandbox));

  return (
    <div className="ch">
      <AutoRefresh seconds={closed ? 0 : 12} />
      <div className="ch-side">
        <header className="ch-head"><h2>{t('Chat')}</h2><Link href="/ventas">{t('Mis anuncios')}</Link></header>
        <ChatList userId={user.id} closed={closed} current={d.id} />
      </div>

      <aside className="ch-deal" aria-label={t('Trato')}>
        <p className="ch-back"><Link href="/tratos">← {t('Chat')}</Link></p>
        <header className="ch-car">
          <Link href={`/anuncio/${d.listing_id}`} className="ch-photo">
            {d.photo ? <img src={listingPhoto(d.listing_id, d.photo)} alt={t('Foto del vendedor: {name}', { name: d.name })} /> : <CarImage src={d.image_url} alt={d.name} color={d.color} width={520} eager />}
          </Link>
          <div>
            <h1><Link href={carUrl(d.car_id)}>{d.name}</Link></h1>
            <p className="muted small">{[d.year, t(d.condition), t(d.packaging)].filter(Boolean).join(' · ')}</p>
            <strong className="ch-price">{money(d.price)}</strong>
          </div>
        </header>
        {d.status === 'cancelled' || d.status === 'declined' ? (
          <p className="flash err" role="status">{t('Trato {status}.', { status: t(STEP_LABEL[d.status]).toLowerCase() })}</p>
        ) : (
          <ol className="steps" aria-label={t('Pasos del trato')}>
            {STEPS.map((s, i) => (
              <li key={s} className={i < at ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
                <span>{i + 1}</span>{t(STEP_LABEL[s])}
              </li>
            ))}
          </ol>
        )}
        {orderError==='payment' && <p className="flash err">{t('Revisa la cuenta de cobro y la tarifa del anuncio antes de aceptar.')}</p>}
        {order && <div className="mc-order-link">
          <span>{t('Pedido')} #{order.id} · {euros(order.subtotal+order.shipping,locale)}</span>
          <Link className="btn sm" href={'/pedido/'+order.id}>{!selling && !sandbox && d.status==='accepted' ? t('Revisar y pagar') : t('Ver pedido')}</Link>
        </div>}
        {d.tracking && <p className="small">{t('Seguimiento')} · <strong>{d.tracking}</strong></p>}
        {!closed && (
          <section className="ch-next">
            {next ? (
              <form action={dealStep} className="ch-do">
                <input type="hidden" name="deal" value={d.id} />
                <input type="hidden" name="step" value={next.step} />
                {next.step==='shipped' && <label>{t('Transportista y seguimiento')}<input name="tracking" maxLength={100} minLength={3} required={!sandbox} /></label>}
                <ConfirmButton title={t('¿Marcar «{label}»?', { label: next.label })} confirmLabel={next.label} body={<p>{next.help} {t('Este paso queda registrado y la otra persona lo verá.')}</p>}>
                  {next.label}
                </ConfirmButton>
                <span className="muted small">{next.help}</span>
              </form>
            ) : (
              <p className="muted" style={{ margin: 0 }}>{hold ? t('Consulta el estado del pedido antes de continuar.') : waiting}</p>
            )}
            {!hold && <p className="small">{deadline}</p>}
            <p className="muted small">
              {sandbox ? t('Simulación local. No se mueve dinero.') : t('Paga solo desde el pedido. Stripe confirma el pago directamente en la cuenta del vendedor.')}
            </p>
            <div className="trato-alt">
              {d.status === 'open' && selling && (
                <form action={dealStep}>
                  <input type="hidden" name="deal" value={d.id} /><input type="hidden" name="step" value="decline" />
                  <button className="link">{t('Rechazar')}</button>
                </form>
              )}
              {canCancel && !(d.status === 'open' && selling) && (
                <form action={dealStep}>
                  <input type="hidden" name="deal" value={d.id} /><input type="hidden" name="step" value="cancel" />
                  <ConfirmButton className="link" danger title={t('¿Cancelar este trato?')} confirmLabel={t('Sí, cancelar')}
                    body={<p>{d.status === 'open' ? t('Se cerrará la conversación.') : d.status === 'paid' ? t('Devuelve antes el dinero. El anuncio se retira y un moderador comprobará la devolución.') : t('Se liberarán todas las piezas de este pedido con el mismo vendedor.')}</p>}>
                    {t('Cancelar el trato')}
                  </ConfirmButton>
                </form>
              )}
            </div>
            {!hold && d.status === 'paid' && !selling && past(NOSHIP_DAYS) && (
              <form action={dealStep}>
                <input type="hidden" name="deal" value={d.id} /><input type="hidden" name="step" value="noship" />
                <ConfirmButton className="link" danger title={t('¿Cerrar el trato porque no lo envía?')} confirmLabel={t('Sí, cerrar y avisar')}
                  body={<p>{t('El anuncio se retira y un moderador revisará lo ocurrido. La web no puede devolverte el dinero: reclámalo también por el medio con el que pagaste.')}</p>}>
                  {t('No me lo ha enviado')}
                </ConfirmButton>
              </form>
            )}
          </section>
        )}
        {d.status === 'received' && (
          <section className="ch-rate">
            {rated ? (
              <p style={{ margin: 0 }}>{t('Tu valoración a @{who}:', { who: other })} <Stars score={{ avg: rated.stars, n: 1 }} bare /> {rated.comment && <span className="muted">«{rated.comment}»</span>}</p>
            ) : past(RATE_DAYS) ? (
              <p className="muted" style={{ margin: 0 }}>{t('El plazo para valorar este trato ya ha terminado.')}</p>
            ) : (
              <form action={rateDeal} className="form-col">
                <input type="hidden" name="deal" value={d.id} />
                <h2>{t('Valora a @{who}', { who: other })}</h2>
                <StarsInput name="stars" />
                <label>{t('Comentario (opcional)')}<input name="comment" maxLength={500} placeholder={t('Trato rápido, bien embalado…')} /></label>
                <div><SubmitButton pendingText={t('Enviando…')}>{t('Enviar valoración')}</SubmitButton></div>
              </form>
            )}
          </section>
        )}
        <p className="ch-help"><Link href={`/denunciar?tipo=deal&id=${d.id}`} className="report-link">{t('¿Algo va mal? Denunciar este trato')}</Link></p>
      </aside>

      <section className="ch-talk" aria-label={t('Conversación')}>
        <header className="ch-who">
          <span className="avatar" aria-hidden="true">{other[0]?.toUpperCase()}</span>
          <div><strong><Link href={`/u/${encodeURIComponent(other)}`}>@{other}</Link></strong><span className="muted small">{selling ? t('Comprador') : t('Vendedor')}</span></div>
          <Stars score={score} />
        </header>
        {/* Al revés en CSS para que se abra por el último mensaje. */}
        <div className="ch-scroll" tabIndex={0} role="log" aria-label={t('Mensajes')}>
          <ol className="chat-list">
            {msgs.map((m) => (
              m.sender_id == null
                ? <li key={m.id} className="sys"><span>{sysText(t, m.body)}</span><time>{dateTime(m.created_at)}</time></li>
                : (
                  <li key={m.id} className={m.sender_id === user.id ? 'me' : 'them'}>
                    <p>{m.body}</p>
                    <time>{m.sender_id === user.id ? t('Tú') : `@${m.sender}`} · {dateTime(m.created_at)}</time>
                  </li>
                )
            ))}
          </ol>
        </div>
        {!chatOpen(d) ? null : (
          <form action={sendMessage} className="chat-form">
            <input type="hidden" name="deal" value={d.id} />
            <textarea name="body" rows={2} maxLength={2000} required placeholder={t('Escribe a @{who}…', { who: other })} aria-label={t('Mensaje')} />
            <SubmitButton pendingText={t('Enviando…')}>{t('Enviar')}</SubmitButton>
          </form>
        )}
      </section>
    </div>
  );
}
