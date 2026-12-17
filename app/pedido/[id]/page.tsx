import { Flash } from '@/components/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { all, get } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { euros, PLANS } from '@/lib/fees.mjs';
import { countryName } from '@/lib/countries';
import { STEP_LABEL } from '@/lib/deals';
import { listingPhoto } from '@/lib/queries';
import { paymentMode } from '@/lib/orders.mjs';
import { paused, type Order } from '@/lib/commerce';
import { startPayment } from '@/app/payments';
import { dealStep, shipOrder } from '@/app/actions';
import { OrderState } from '@/components/commerce/OrderState';
import { PageHead } from '@/components/estilos/PageHead';
import { AutoRefresh, ConfirmButton, SubmitButton } from '@/components/client';
import { CarImage } from '@/components/CarImage';

export async function generateMetadata(){
  const {t}=await i18n();
  return {title:t('Pedido'),robots:{index:false}};
}

type Line = {
  id:number;listing_id:number;name:string;status:string;price:number;
  photo:string|null;image_url:string|null;color:string|null;tracking:string|null;
  condition:string;packaging:string;
};

export default async function Pedido({params,searchParams}:{
  params:Promise<{id:string}>;searchParams:Promise<{ok?:string;error?:string}>
}){
  const id=Number((await params).id);
  if (!Number.isSafeInteger(id) || id<1) notFound();
  const user=await requireUser('/pedido/'+id);
  const p=get<Order & {buyer:string;seller:string}>(`SELECT p.*,b.username buyer,s.username seller
    FROM payment_orders p JOIN users b ON p.buyer_id=b.id JOIN users s ON p.seller_id=s.id
    WHERE p.id=? AND (p.buyer_id=? OR p.seller_id=?)`,id,user.id,user.id);
  if (!p) notFound();
  const lines=all<Line>(`SELECT d.id,d.listing_id,d.status,d.price,d.tracking,l.photo,l.condition,l.packaging,
    c.name,c.color,c.image_url FROM deals d JOIN cars c ON d.car_id=c.id
    JOIN listings l ON d.listing_id=l.id WHERE d.order_id=? ORDER BY d.id`,id);
  const {ok,error}=flat(await searchParams);
  const {t,locale,dateTime,tn,currency,money}=await i18n();
  const seller=user.id===p.seller_id;
  const other=seller?p.buyer:p.seller;
  const fmt=(n:number)=>euros(n,locale);
  const total=p.subtotal+p.shipping;
  const held=paused(id) || !!p.dispute;
  const combined=seller && !held && p.state==='paid' && !p.refunded && lines.length>1 && lines.every(l=>l.status==='paid');
  const due=['ready','pending'].includes(p.state);
  const canPay=!seller && due && !held && paymentMode()===p.mode;
  const pending=p.state==='pending';
  const review=ok==='processing' && pending;
  const net=total-p.refunded-p.buyer_fee-p.seller_fee+p.fee_refunded;
  const link='/pedidos'+(seller?'?ver=ventas':'');
  return <div className="mcc-commerce">
    {pending && <AutoRefresh seconds={12} />}
    <p className="crumbs"><Link href={link}>← {t('Mis pedidos')}</Link></p>
    <PageHead title={<>{t('Pedido')} #{p.id}</>} line={<>{seller?t('Comprador'):t('Vendedor')} <Link href={'/u/'+other}>@{other}</Link> · {dateTime(p.created_at)}</>}
      action={<OrderState order={p} />} />
    <Flash error={error}/>
    {seller && ok==='shipped' && lines.every(l=>l.status==='shipped') &&
      <p className="flash ok" role="status">{t('Seguimiento guardado para todo el pedido.')}</p>}
    {p.mode!=='live' && <p className="mc-notice">{p.mode==='sandbox'?t('Simulación local. No se mueve dinero.'):t('Stripe en modo de prueba. Utiliza solo tarjetas de prueba.')}</p>}
    {review && <p className="mc-notice" role="status">{t('Esperando confirmación de Stripe. No repitas el pago.')}</p>}
    {ok==='open' && pending && <p className="mc-notice" role="status">{t('La sesión de pago sigue abierta en Stripe.')}</p>}
    {held && <p className="flash err" role="alert">{t('Hay una incidencia en revisión. El pedido está en pausa.')}</p>}
    <div className="mc-split">
      <section>
        <h2>{tn(lines.length,'{n} artículo','{n} artículos')}</h2>
        <ul className="mc-lines">
          {lines.map(l=><li key={l.id}>
            <Link href={'/anuncio/'+l.listing_id} className="mc-thumb" aria-label={l.name}>
              {l.photo?<img alt="" src={listingPhoto(l.listing_id,l.photo)}/>:<CarImage src={l.image_url} alt="" color={l.color} width={240}/>}
            </Link>
            <div className="mc-grow">
              <strong>{l.name}</strong>
              <span className="muted small">{t(l.condition)} · {t(l.packaging)}</span>
              <span>{t(STEP_LABEL[l.status])}{l.tracking && <> · {t('Seguimiento')} <b>{l.tracking}</b></>}</span>
              <Link href={'/tratos/'+l.id}>{seller && l.status==='paid'?t('Registrar envío'):!seller && l.status==='shipped'?t('Confirmar recepción'):t('Ver conversación')} →</Link>
            </div>
            <b>{fmt(Math.round(l.price*100))}</b>
          </li>)}
        </ul>
        <h2>{t('Envío')}</h2>
        <p>{p.country?t('Solo {country}',{country:countryName(p.country,locale)}):t('Internacional')} · {fmt(p.shipping)}</p>
        {!seller && due && <p className="muted">{t('Indica la dirección en la página de pago. El vendedor tendrá acceso a ella para preparar el envío.')}</p>}
        {seller && p.mode!=='sandbox' && p.paid_at && <p>{t('Consulta la dirección en tu cuenta de Stripe.')} <a href="https://dashboard.stripe.com/payments" rel="noopener noreferrer" target="_blank">{t('Abrir Stripe')} ↗</a></p>}
        {combined && <form action={shipOrder} className="form-col mc-packing">
          <input type="hidden" name="order" value={id}/>
          <ConfirmButton title={t('¿Has enviado todo en un paquete?')} confirmLabel={t('Registrar envío conjunto')}
            body={<div className="form-col">
              <p>{t('Se compartirá el mismo seguimiento para los {n} artículos.',{n:lines.length})}</p>
              <label>{t('Transportista y seguimiento')}<input name="tracking" minLength={3} maxLength={100} required /></label>
            </div>}>
            {t('Registrar envío conjunto')}
          </ConfirmButton>
          <small>{t('Si envías las piezas por separado, registra cada envío en su conversación.')}</small>
        </form>}
        {lines[0] && <Link className="report-link" href={'/denunciar?tipo=deal&id='+lines[0].id}>{t('Comunicar un problema')}</Link>}
      </section>
      <aside className="mc-summary">
        <h2>{t('Resumen en euros')}</h2>
        <dl className="mc-totals">
          <div><dt>{t('Precio base')}</dt><dd>{fmt(p.subtotal-p.buyer_fee)}</dd></div>
          <div><dt>{t('Comisión de compra incluida')}</dt><dd>{fmt(p.buyer_fee)}</dd></div>
          <div><dt>{t('Envío')}</dt><dd>{fmt(p.shipping)}</dd></div>
          <div className="mc-total"><dt>{t('Total')}</dt><dd>{fmt(total)}</dd></div>
          {currency!=='EUR' && <div><dt>{t('Conversión orientativa')}</dt><dd>{money(total/100)}</dd></div>}
          {p.refunded>0 && <div><dt>{t('Reembolsado')}</dt><dd>−{fmt(p.refunded)}</dd></div>}
          {seller && <>
            <div><dt>{t('Comisión de compra')}</dt><dd>−{fmt(p.buyer_fee)}</dd></div>
            <div><dt>{t('Comisión de venta')} · {t(PLANS[p.plan].name)}</dt><dd>−{fmt(p.seller_fee)}</dd></div>
            {p.fee_refunded>0 && <div><dt>{t('Comisión devuelta')}</dt><dd>{fmt(p.fee_refunded)}</dd></div>}
            <div className="mc-total"><dt>{t('Neto estimado')}</dt><dd>{fmt(net)}</dd></div>
          </>}
        </dl>
        {seller && <p className="muted small">{t('Antes de costes de Stripe e impuestos. Ambos porcentajes se aplican al precio base sin envío.')}</p>}
        {p.paid_at && <p>{t('Pago confirmado')} · {dateTime(p.paid_at)}</p>}
        {canPay && !review && <form action={startPayment}>
          <input type="hidden" name="order" value={p.id} />
          <SubmitButton pendingText={t('Abriendo…')}>{p.mode==='sandbox'?t('Simular pago'):pending?t('Continuar en Stripe'):t('Pagar {amount} con Stripe',{amount:fmt(total)})}</SubmitButton>
        </form>}
        {pending && p.session_id && paymentMode()===p.mode && <form action={startPayment}>
          <input type="hidden" name="order" value={p.id}/><input type="hidden" name="sync" value="1"/>
          <SubmitButton className="btn ghost">{t('Comprobar pago')}</SubmitButton>
        </form>}
        {pending && !seller && p.session_id && paymentMode()===p.mode && !review && <form action={startPayment}>
          <input type="hidden" name="order" value={p.id}/><input type="hidden" name="expire" value="1" />
          <SubmitButton className="btn ghost">{t('Cerrar sesión de pago')}</SubmitButton>
        </form>}
        {due && !seller && <p className="small">{t('Paga solo desde el pedido. Stripe confirma el pago directamente en la cuenta del vendedor.')}</p>}
        {due && seller && <p className="small">{t('Espera a que el pedido figure como pagado antes de enviar.')}</p>}
        {p.state==='ready' && !held && lines[0] && <form action={dealStep}>
          <input type="hidden" name="deal" value={lines[0].id}/><input type="hidden" name="step" value="cancel"/>
          <ConfirmButton className="link" danger title={t('¿Cancelar el pedido?')} confirmLabel={t('Sí, cancelar')}
            body={<p>{t('Se liberarán todas las piezas de este pedido con el mismo vendedor.')}</p>}>{t('Cancelar reserva')}</ConfirmButton>
        </form>}
        {p.state==='paid' && <p className="muted small">{t('Para una devolución, escribe en el chat. El vendedor tramita los reembolsos desde Stripe.')}</p>}
      </aside>
    </div>
  </div>;
}
