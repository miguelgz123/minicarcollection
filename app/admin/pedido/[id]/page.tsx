import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin';
import { get, all } from '@/lib/db';
import { euros, PLANS } from '@/lib/fees.mjs';
import { paused, type Order } from '@/lib/commerce';
import { STEP_LABEL } from '@/lib/deals';
import { i18n } from '@/lib/i18n';
import { OrderState } from '@/components/commerce/OrderState';
import { PageHead } from '@/components/estilos/PageHead';

export async function generateMetadata(){
  const {t}=await i18n();
  return {title:t('Detalle de liquidación')};
}

type Line={listing_id:number;name:string;status:string;price:number;maker_ref:string|null;step_at:string|null};
type Claim={amount:number;state:string;closed:number;event_at:number};

/** Conciliación de solo lectura. No expone la sesión de pago, el chat ni la dirección de entrega. */
export default async function Review({params}:{params:Promise<{id:string}>}){
  await requireAdmin();
  const id=Number((await params).id);
  if (!Number.isSafeInteger(id) || id<1) notFound();
  const order=get<Order & {buyer:string;seller:string}>(`SELECT p.*,b.username buyer,s.username seller
    FROM payment_orders p JOIN users b ON b.id=p.buyer_id JOIN users s ON s.id=p.seller_id WHERE p.id=?`,id);
  if (!order) notFound();
  const lines=all<Line>(`SELECT d.listing_id,d.status,d.price,d.step_at,c.name,c.maker_ref FROM deals d
    JOIN cars c ON c.id=d.car_id WHERE d.order_id=? ORDER BY d.id`,id);
  const disputes=all<Claim>('SELECT amount,state,closed,event_at FROM payment_disputes WHERE order_id=? ORDER BY event_at DESC',id);
  const {t,locale,tn,dateTime}=await i18n();
  const fmt=(n:number)=>euros(n,locale);
  const paid=!!order.paid_at;
  const total=order.subtotal+order.shipping;
  const fee=order.buyer_fee+order.seller_fee;
  const retained=paid?fee-order.fee_refunded:0;
  const held=paused(id);
  const status=order.mode==='sandbox'?t('Simulación local. No se mueve dinero.'):order.mode==='test'?
    t('Stripe en modo de prueba. Utiliza solo tarjetas de prueba.'):null;
  const eventTime=(s:number)=>dateTime(new Date(s*1000).toISOString().slice(0,19).replace('T',' '));
  return <>
    <p className="crumbs"><Link href="/admin?ver=pedidos">← {t('Pedidos')}</Link></p>
    <PageHead title={t('Pedido')+' #'+id} line={dateTime(order.created_at)+' · '+t(PLANS[order.plan].name)}
      action={<OrderState order={order}/>}/>
    {status && <p className="mc-notice">{status}</p>}
    {held && <p className="mc-notice"><Link href="/admin/denuncias">{t('Hay una incidencia en revisión. El pedido está en pausa.')} →</Link></p>}
    <div className="mc-split">
      <section>
        <h2>{tn(lines.length,'{n} artículo','{n} artículos')}</h2>
        <dl className="mc-totals">
          <div><dt>{t('Vendedor')}</dt><dd><Link href={'/admin?ver=usuarios&q=%23'+order.seller_id}>@{order.seller}</Link></dd></div>
          <div><dt>{t('Comprador')}</dt><dd><Link href={'/admin?ver=usuarios&q=%23'+order.buyer_id}>@{order.buyer}</Link></dd></div>
        </dl>
        <ul className="mc-lines">
          {lines.map(l=><li key={l.listing_id}>
            <div className="mc-grow">
              <strong><Link href={'/anuncio/'+l.listing_id}>{l.name}</Link></strong>
              <small>#{l.listing_id} {l.maker_ref && ' · '+l.maker_ref}</small>
              <span>{t(STEP_LABEL[l.status])}{l.step_at && ' · '+dateTime(l.step_at)}</span>
            </div>
            <b>{fmt(Math.round(l.price*100))}</b>
          </li>)}
        </ul>
        <h2>{t('Conciliación')}</h2>
        {order.paid_at && <p>{t('Pago confirmado')} · {dateTime(order.paid_at)}</p>}
        {order.state==='pending' && <p className="mc-notice">{t('Espera al evento de Stripe y verifica el cargo antes de resolver una incidencia.')}</p>}
        {!paid && <p>{t('Este pedido no ha generado comisiones cobradas.')}</p>}
        {order.charge && <p className="mc-reference">{t('Referencia del cargo')} <code>{order.charge}</code></p>}
        {order.intent && <p className="mc-reference">{t('Referencia del pago')} <code>{order.intent}</code></p>}
        {disputes.map((d,i)=><div className="mc-notice" key={i}>
          <b>{d.closed?t('Disputa cerrada'):t('En disputa')} · {fmt(d.amount)}</b>
          <p>{d.state} · {eventTime(d.event_at)}</p>
        </div>)}
        {!!order.refunded && order.fee_refunded<fee && <p className="mc-notice">{t('Comprueba en Stripe si corresponde devolver también la comisión.')}</p>}
        {order.mode!=='sandbox' && <a href="https://dashboard.stripe.com/" target="_blank" rel="noreferrer">{t('Abrir Stripe')} →</a>}
      </section>
      <aside className="mc-summary">
        <h2>{t('Detalle de liquidación')}</h2>
        <dl className="mc-totals">
          <div><dt>{t('Precio base')}</dt><dd>{fmt(order.subtotal-order.buyer_fee)}</dd></div>
          <div><dt>{t('Comisión de compra incluida')}</dt><dd>{fmt(order.buyer_fee)}</dd></div>
          <div><dt>{t('Envío')}</dt><dd>{fmt(order.shipping)}</dd></div>
          <div className="mc-total"><dt>{t('Total del pedido')}</dt><dd>{fmt(total)}</dd></div>
          <div><dt>{t('Reembolsado')}</dt><dd>{fmt(order.refunded)}</dd></div>
          <div><dt>{t('Comisión de compra')}</dt><dd>{fmt(order.buyer_fee)}</dd></div>
          <div><dt>{t('Comisión de venta')}</dt><dd>{fmt(order.seller_fee)}</dd></div>
          <div><dt>{t('Comisión devuelta')}</dt><dd>{fmt(order.fee_refunded)}</dd></div>
          <div className="mc-total"><dt>{t('Comisiones cobradas tras devoluciones')}</dt><dd>{fmt(retained)}</dd></div>
          {paid && !order.dispute && <div><dt>{t('Neto estimado del vendedor')}</dt><dd>{fmt(total-order.refunded-retained)}</dd></div>}
        </dl>
        <p className="muted small">{t('Antes de costes de Stripe e impuestos. Ambos porcentajes se aplican al precio base sin envío.')}</p>
      </aside>
    </div>
  </>;
}
