import { requireUser } from '@/lib/auth';
import { commerceFor, type Order } from '@/lib/commerce';
import { all } from '@/lib/db';
import { downloadCsv } from '@/lib/csv';
import { i18n } from '@/lib/i18n';

export async function GET(request:Request) {
  const user=await requireUser('/ventas');
  const {t,locale}=await i18n();
  const {plan,mode}=commerceFor(user.id);
  const stock=new URL(request.url).searchParams.get('tipo')==='inventario';
  if (plan==='free'||(stock && plan!=='shop')) return new Response(null,{status:403});
  if (stock) {
    const rows=all<{id:number;name:string;year:number;brand:string;toy_number:string;price:number;shipping:number;status:string;packaging:string;condition:string;card_condition:string}>(`
      SELECT l.*,c.brand,c.name,c.year,c.toy_number FROM listings l JOIN cars c ON c.id=l.car_id
      WHERE l.seller_id=? AND l.status IN ('active','reserved') ORDER BY l.id DESC`,user.id);
    return downloadCsv('inventario',locale,['ID',t('Marca'),t('Modelo'),t('Año'),t('Referencia'),t('Estado'),t('Formato'),t('Estado del cartón'),t('Precio (€)'),t('Envío (€)'),t('Disponibilidad')],
      rows.map(l=>[l.id,l.brand,l.name,l.year,l.toy_number,t(l.condition),t(l.packaging),l.card_condition?t(l.card_condition):'',
        l.price,l.shipping/100,l.status==='active'?t('Activo'):t('Reservado')]));
  }
  const rows=all<Order>(`SELECT * FROM payment_orders WHERE seller_id=? AND mode=? AND paid_at IS NOT NULL ORDER BY paid_at DESC`,user.id,mode==='disabled'?'live':mode);
  return downloadCsv('ventas-eur',locale,['ID',t('Fecha')+' UTC',t('Entorno'),t('Estado'),t('Precio base'),t('Envío'),
    t('Comisión de compra'),t('Comisión de venta'),t('Total'),t('Reembolsado'),t('Comisión devuelta'),t('Neto estimado')],
    rows.map(p=>[p.id,p.paid_at,p.mode,p.state,(p.subtotal-p.buyer_fee)/100,p.shipping/100,
      p.buyer_fee/100,p.seller_fee/100,(p.subtotal+p.shipping)/100,p.refunded/100,p.fee_refunded/100,
      (p.subtotal+p.shipping-p.buyer_fee-p.seller_fee-p.refunded+p.fee_refunded)/100]));
}
