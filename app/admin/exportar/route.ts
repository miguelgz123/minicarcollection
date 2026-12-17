import { requireAdmin } from '@/lib/admin';
import type { Order } from '@/lib/commerce';
import { downloadCsv } from '@/lib/csv';
import { all } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import { paymentMode } from '@/lib/orders.mjs';

/** Cierre mensual por fecha de pago. Solo importes y referencias internas, sin datos de contacto. */
export async function GET(request:Request) {
  await requireAdmin();
  const {t,locale}=await i18n();
  const month=new URL(request.url).searchParams.get('mes')??new Date().toISOString().slice(0,7);
  if(!/^(?:20\d\d)-(0[1-9]|1[012])$/.test(month)) return new Response(null,{status:400});
  const mode=paymentMode();
  const ledger=mode==='disabled'?'live':mode;
  const rows=all<Order & {lost:number}>(`SELECT p.id,p.buyer_id,p.seller_id,p.mode,p.plan,p.paid_at,
    p.buyer_fee,p.seller_fee,p.subtotal,p.shipping,p.refunded,p.fee_refunded,p.state,p.dispute,
    COALESCE((SELECT SUM(amount) FROM payment_disputes d WHERE d.order_id=p.id AND d.state='lost'),0) lost
    FROM payment_orders p WHERE p.mode=? AND p.paid_at>=? AND p.paid_at<date(?,'+1 month') ORDER BY p.paid_at,p.id`,
    ledger,month+'-01',month+'-01');
  return downloadCsv('comisiones-eur-'+ledger+'-'+month,locale,[t('Pedido'),t('Fecha')+' UTC',t('Entorno'),t('Estado'),
    t('ID de vendedor'),t('ID de comprador'),t('Plan'),t('Precio base'),t('Envío'),t('Total'),t('Comisión de compra'),
    t('Comisión de venta'),t('Reembolsado'),t('Comisión devuelta'),t('Comisiones después de devoluciones'),
    t('En disputa'),t('Disputas perdidas')],rows.map(o=>[
    o.id,o.paid_at,o.mode,o.state,o.seller_id,o.buyer_id,o.plan,(o.subtotal-o.buyer_fee)/100,o.shipping/100,
    (o.subtotal+o.shipping)/100,o.buyer_fee/100,o.seller_fee/100,o.refunded/100,o.fee_refunded/100,
    (o.buyer_fee+o.seller_fee-o.fee_refunded)/100,o.dispute,o.lost/100,
  ]));
}
