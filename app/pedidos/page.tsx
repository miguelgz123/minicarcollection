import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { all, get } from '@/lib/db';
import { flat } from '@/lib/safe';
import { euros } from '@/lib/fees.mjs';
import type { Order } from '@/lib/commerce';
import { OrderState } from '@/components/commerce/OrderState';
import { PageHead } from '@/components/estilos/PageHead';
import { MorePages } from '@/components/ui';

export async function generateMetadata(){
  const {t}=await i18n();
  return {title:t('Mis pedidos'),robots:{index:false}};
}
export default async function Pedidos({searchParams}:{searchParams:Promise<{ver?:string;pag?:string;estado?:string}>}) {
  const user=await requireUser('/pedidos');
  const sp=flat(await searchParams);
  const selling=sp.ver==='ventas';
  const {t,tn,date,locale}=await i18n();
  const filters=[
    ['',t('Todos'),''],
    ['pendientes',t('Por pagar')," AND p.state IN ('ready','pending')"],
    ['pagados',t('Pagados')," AND p.state='paid'"],
    ['preparar',t('Por enviar')," AND p.state='paid' AND EXISTS (SELECT 1 FROM deals WHERE order_id=p.id AND status='paid')"],
    ['enviados',t('En camino')," AND p.state='paid' AND EXISTS (SELECT 1 FROM deals WHERE order_id=p.id AND status='shipped')"],
    ['entregados',t('Entregados')," AND p.state='paid' AND NOT EXISTS (SELECT 1 FROM deals WHERE order_id=p.id AND status<>'received')"],
    ['devueltos',t('Con reembolso')," AND p.refunded>0"],
  ];
  const [selected,,filter]=filters.find(([key])=>key===sp.estado)??filters[0];
  const where='p.'+(selling?'seller_id':'buyer_id')+'=?'+filter;
  const count=get<{n:number}>('SELECT count(*) n FROM payment_orders p WHERE '+where,user.id)!.n;
  const pages=Math.max(1,Math.ceil(count/25));
  const page=Math.min(pages,Math.max(1,parseInt(sp.pag??'')||1));
  const orders=all<Order & {username:string;items:number;name:string;waiting:number;sent:number;received:number}>(`SELECT p.*,u.username,
    (SELECT COUNT(*) FROM deals WHERE order_id=p.id) items,
    (SELECT COUNT(*) FROM deals WHERE order_id=p.id AND status='paid') waiting,
    (SELECT COUNT(*) FROM deals WHERE order_id=p.id AND status='shipped') sent,
    (SELECT COUNT(*) FROM deals WHERE order_id=p.id AND status='received') received,
    (SELECT c.name FROM deals d JOIN cars c ON c.id=d.car_id WHERE d.order_id=p.id ORDER BY d.id LIMIT 1) name
    FROM payment_orders p JOIN users u ON u.id=p.${selling?'buyer_id':'seller_id'}
    WHERE ${where} ORDER BY p.id DESC LIMIT 25 OFFSET ?`,user.id,(page-1)*25);
  const path='/pedidos?ver='+(selling?'ventas':'compras');
  return <div className="mcc-commerce">
    <PageHead title={t('Mis pedidos')} line={t('Compras y ventas agrupadas por vendedor.')} action={<Link className="btn ghost" href="/ventas">{t('Mis anuncios')}</Link>}>
      <nav className="mc-nav">
        <Link aria-current={!selling?'page':undefined} href="/pedidos">{t('Compras')}</Link>
        <Link aria-current={selling?'page':undefined} href="/pedidos?ver=ventas">{t('Ventas')}</Link>
      </nav>
    </PageHead>
    <div className="row">
      {filters.map(([key,title])=>
        <Link className={selected===key?'mc-on':'muted'} aria-current={selected===key?'page':undefined} href={path+'&estado='+key} key={key}>{title}</Link>)}
    </div>
    {!orders.length && <div className="empty"><p>{t('No hay pedidos que mostrar.')}</p><Link className="btn" href={selling?'/vender':'/mercado'}>{selling?t('Publicar anuncio'):t('Ir al mercado')}</Link></div>}
    <div className="mc-history">{orders.map(p=><Link className="mc-history-row" key={p.id} href={'/pedido/'+p.id}>
      <span>#{p.id}<small className="muted">{date(p.created_at)}</small></span>
      <span><b>{p.name}</b><small>@{p.username} · {tn(p.items,'{n} artículo','{n} artículos')}{p.mode!=='live' && ' · '+t('Prueba')}</small></span>
      <span><OrderState order={p}/>{p.state==='paid' && <small className="muted">
        {p.waiting?t('Por enviar')+' · '+p.waiting:p.sent?t('En camino')+' · '+p.sent:p.received===p.items?t('Entregado'):''}
      </small>}</span><strong>{euros(p.subtotal+p.shipping-p.refunded,locale)} →</strong>
    </Link>)}</div>
    <MorePages page={page} pages={pages} href={n=>path+'&estado='+selected+'&pag='+n}/>
  </div>;
}
