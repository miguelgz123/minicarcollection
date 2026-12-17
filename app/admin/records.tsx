import Link from 'next/link';
import { all, get } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import { isAdmin } from '@/lib/moderation';
import { activePlan, PLANS, euros } from '@/lib/fees.mjs';
import { paymentMode } from '@/lib/orders.mjs';
import type { Merchant,Order } from '@/lib/commerce';
import { ConfirmButton } from '@/components/client';
import { PageHead } from '@/components/estilos/PageHead';
import { OrderState } from '@/components/commerce/OrderState';
import { MorePages } from '@/components/ui';
import { manageMember, removeOffer } from './actions';

type MemberRow=Merchant & {id:number;username:string;created_at:string;suspended:number;verified:number;offers:number;seller_type:string};
type OfferRow={id:number;name:string;username:string;status:string;price:number;shipping:number;created_at:string};
type PaymentRow=Order & {buyer:string;seller:string;items:number};
type LogRow={id:number;username:string;action:string;target:string;note:string;created_at:string};

async function Decision({member,id,suspended=false}:{member:boolean;id:number;suspended?:boolean}){
  const {t}=await i18n();
  const label=member?(suspended?t('Reactivar cuenta'):t('Suspender cuenta')):t('Retirar anuncio');
  return <details className="mc-decision"><summary>{label}</summary>
    <form action={member?manageMember:removeOffer} className="form-col">
      <input type="hidden" name="id" value={id}/>
      {member && <input type="hidden" name="action" value={suspended?'restore':'suspend'}/>}
      <label>{t('Motivo')}<textarea name="note" rows={2} minLength={5} maxLength={500} required/></label>
      <ConfirmButton className="btn sm" danger={!suspended} title={label+' #'+id+'?'} confirmLabel={label}
        body={<p>{suspended?t('Los anuncios retirados no vuelven a publicarse automáticamente.'):member?
          t('Se cerrarán las sesiones y se retirarán los anuncios activos.'):t('El anuncio dejará de estar disponible y se cerrarán las consultas abiertas.')}</p>}>{label}</ConfirmButton>
    </form>
  </details>;
}

type View={title:string;columns:string[];from:string;select:string;match:string;filters:Record<string,[string,string]>};
export async function AdminRecords({tab,q,state,pag}:{tab:string;q:string;state:string;pag?:string}){
  const {t,tn,num,locale,dateTime,date,money}=await i18n();
  const mode=paymentMode();
  const ledger=mode==='disabled'?'live':mode;
  const subscription=ledger==='sandbox'?"m.billing_status='sandbox' AND m.billing_mode IS NULL":
    ledger==='test'?"m.billing_status='active' AND m.billing_mode='test'":"m.billing_status='active' AND m.billing_mode='live'";
  const labels:Record<string,string>={active:t('Activo'),reserved:t('Reservado'),sold:t('Vendido'),removed:t('Retirado'),cancelled:t('Cancelado')};
  const views:Record<string,View>={
    usuarios:{title:t('Usuarios'),columns:[t('Perfil'),t('Alta'),t('Tipo'),t('Plan'),t('Anuncios'),t('Estado'),t('Acciones')],
      select:`u.id,u.username,u.created_at,u.suspended,u.seller_type,m.plan,m.plan_until,m.billing_status,m.billing_mode,m.account_mode,m.enabled,u.email IS NOT NULL verified,
        (SELECT COUNT(*) FROM listings l WHERE l.seller_id=u.id AND l.status='active') offers`,
      from:'users u LEFT JOIN merchants m ON m.user_id=u.id',match:`u.deleted_at IS NULL AND (u.username LIKE ? OR u.id=? OR m.shop_name LIKE ?)`,
      filters:{ventas:[t('Vendedores activos'),"EXISTS(SELECT 1 FROM listings l WHERE l.seller_id=u.id AND l.status='active')"],
        tiendas:[t('Tiendas'),"u.seller_type='tienda'"],suspendidos:[t('Suspendidos'),'u.suspended=1'],planes:[t('Con suscripción'),'m.plan_until>unixepoch() AND '+subscription]}},
    anuncios:{title:t('Anuncios'),columns:[t('Coche'),t('Vendedor'),t('Precio'),t('Envío'),t('Estado'),t('Acciones')],
      select:'l.id,l.price,l.shipping,l.status,l.created_at,u.username,c.name',
      from:'listings l JOIN users u ON l.seller_id=u.id JOIN cars c ON l.car_id=c.id',
      match:'(u.username LIKE ? OR l.id=? OR c.name LIKE ?)',
      filters:Object.fromEntries(Object.entries(labels).map(([key,value])=>[key,[value,"l.status='"+key+"'"]]))},
    pedidos:{title:t('Pedidos'),columns:[t('Pedido'),t('Comprador'),t('Vendedor'),t('Total'),t('Comisiones'),t('Estado')],
      select:'p.*,s.username seller,b.username buyer,(SELECT COUNT(*) FROM deals WHERE order_id=p.id) items',
      from:'payment_orders p JOIN users s ON s.id=p.seller_id JOIN users b ON b.id=p.buyer_id',
      match:'(s.username LIKE ? OR p.id=? OR b.username LIKE ?)',
      filters:{ready:[t('Por pagar'),"p.state='ready'"],pending:[t('Pagos iniciados'),"p.state='pending'"],paid:[t('Pagados'),"p.state='paid'"],
        issues:[t('Disputas y devoluciones'),'p.dispute IS NOT NULL OR p.refunded>0'],live:[t('Reales'),"p.mode='live'"]}},
    registro:{title:t('Registro de administración'),columns:[t('Fecha'),t('Administrador'),t('Acción'),t('Referencia'),t('Motivo')],
      select:'a.*,u.username',from:'admin_log a JOIN users u ON a.actor=u.id',match:'(u.username LIKE ? OR a.id=? OR a.target LIKE ?)',filters:{}},
  };
  const v=views[tab];
  const valid=Object.hasOwn(v.filters,state)?state:'';
  const needle=q.trim().slice(0,80).replace(/^@/,'');
  const params=['%'+needle+'%',Number(needle.replace(/^#/,''))||-1,'%'+needle+'%'];
  const sql=' FROM '+v.from+' WHERE '+v.match+(valid?' AND ('+v.filters[valid][1]+')':'');
  const n=get<{n:number}>('SELECT count(*) n'+sql,...params)!.n;
  const pages=Math.max(1,Math.ceil(n/25));
  const page=Math.min(pages,Math.max(1,parseInt(pag??'')||1));
  const rows=<T,>()=>all<T>('SELECT '+v.select+sql+' ORDER BY 1 DESC LIMIT 25 OFFSET ?',...params,(page-1)*25);
  const link=(username:string)=><Link href={'/u/'+username}>@{username}</Link>;
  const trial=ledger==='sandbox';
  const actions:Record<string,string>={
    'cover.save':t('Foto de portada guardada'),'cover.remove':t('Copia de portada retirada'),
    'member.suspend':t('Suspender cuenta'),'member.restore':t('Reactivar cuenta'),'listing.remove':t('Retirar anuncio'),
    'tariff.create':t('Actualizar tarifas'),'report.dismiss':t('Denuncia desestimada'),'report.remove':t('Anuncio retirado'),
    'report.clean':t('Perfil limpiado'),'report.removepost':t('Contenido retirado'),'report.removecar':t('Ficha retirada'),
    'report.suspend':t('Cuenta suspendida'),'report.close':t('Trato cerrado'),'suggestion.done':t('Sugerencia resuelta'),
  };
  return <>
    <PageHead title={v.title} line={tn(n,'{n} resultado','{n} resultados')}/>
    <form className="mc-query">
      <input type="hidden" name="ver" value={tab}/>
      <input aria-label={t('Buscar')} type="search" name="q" maxLength={80} defaultValue={needle} placeholder={tab==='anuncios'?t('Modelo, vendedor o ID'):t('Usuario o ID')}/>
      {Object.keys(v.filters).length>0 && <select aria-label={t('Filtrar')} name="estado" defaultValue={valid}>
        <option value="">{t('Todos')}</option>
        {Object.entries(v.filters).map(([key,[label]])=><option key={key} value={key}>{label}</option>)}
      </select>}
      <button className="btn">{t('Buscar')}</button>
      {(needle || valid) && <Link href={'/admin?ver='+tab}>{t('Limpiar')}</Link>}
    </form>
    {!n ? <p className="empty">{t('No hay resultados para estos filtros.')}</p> :
    <div className="table-wrap"><table className="table mc-records">
      <thead><tr>{v.columns.map(name=><th key={name}>{name}</th>)}</tr></thead>
      <tbody>
        {tab==='usuarios' && rows<MemberRow>().map(u=><tr key={u.id}>
          <td>{u.suspended?'@'+u.username:link(u.username)}<small>#{u.id} · {u.verified?t('Correo confirmado'):t('Sin confirmar')}</small></td>
          <td>{date(u.created_at)}</td>
          <td>{isAdmin(u)?t('Administrador'):u.seller_type==='tienda'?t('Tienda'):t('Particular')}</td>
          <td>{t(PLANS[u.billing_mode && u.billing_mode!==ledger?'free':activePlan(u,trial)].name)}{u.enabled===1 && u.account_mode===ledger && <small>{t('Cobros activos')}</small>}</td>
          <td>{num(u.offers)}</td>
          <td>{u.suspended?t('Suspendido'):t('Activo')}</td>
          <td>{!isAdmin(u) && <Decision member id={u.id} suspended={!!u.suspended}/>}</td>
        </tr>)}
        {tab==='anuncios' && rows<OfferRow>().map(l=><tr key={l.id}>
          <td><Link href={'/anuncio/'+l.id}>{l.name}</Link><small>#{l.id} · {date(l.created_at)}</small></td>
          <td>{link(l.username)}</td><td>{money(l.price)}</td><td>{money(l.shipping/100)}</td><td>{labels[l.status]}</td>
          <td>{l.status==='active' && <Decision member={false} id={l.id}/>}</td>
        </tr>)}
        {tab==='pedidos' && rows<PaymentRow>().map(p=><tr key={p.id}>
          <td><Link href={'/admin/pedido/'+p.id}>#{p.id} · {p.mode==='live'?t('Real'):t('Prueba')} →</Link><small>{dateTime(p.created_at)} · {tn(p.items,'{n} artículo','{n} artículos')}</small></td>
          <td>{link(p.buyer)}</td><td>{link(p.seller)}</td>
          <td>{euros(p.subtotal+p.shipping,locale)}{p.refunded>0 && <small>−{euros(p.refunded,locale)}</small>}</td>
          <td>{p.paid_at?euros(p.buyer_fee+p.seller_fee-p.fee_refunded,locale):'—'}<small>{t(PLANS[p.plan].name)}</small></td>
          <td><OrderState order={p}/></td>
        </tr>)}
        {tab==='registro' && rows<LogRow>().map(l=><tr key={l.id}>
          <td>#{l.id} · {dateTime(l.created_at)}</td><td>@{l.username}</td><td>{actions[l.action]??l.action}</td><td>{l.target}</td><td>{l.note||'—'}</td>
        </tr>)}
      </tbody>
    </table></div>}
    <MorePages page={page} pages={pages} href={p=>'/admin?ver='+tab+'&q='+encodeURIComponent(needle)+'&estado='+valid+'&pag='+p}/>
  </>;
}
