import Link from 'next/link';
import { flat } from '@/lib/safe';
import { Flash, MorePages } from '@/components/ui';
import { PageHead } from '@/components/estilos/PageHead';
import { listingPhoto } from '@/lib/queries';
import { CarImage } from '@/components/CarImage';
import { requireUser } from '@/lib/auth';
import { cancelListing } from '@/app/actions';
import { ConfirmButton } from '@/components/client';
import { commerceFor } from '@/lib/commerce';
import { PLANS, euros, percent } from '@/lib/fees.mjs';
import { all, get } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import { Availability } from '@/components/commerce/Availability';

export async function generateMetadata() {
  const { t } = await i18n();
  return {title:t('Mis ventas y compras'),robots:{index:false}};
}

type Item={
  id:number;name:string;year:number;price:number;photo:string|null;image_url:string|null;color:string|null;
  shipping:number;packaging:string;condition:string;created_at:string;sold_at:string|null;
  deal_id:number|null;order_id:number|null;tariff_id:number|null;removed_reason:string|null;
};

export default async function Ventas({searchParams}:{searchParams:Promise<{ok?:string;ver?:string;pag?:string;q?:string}>}){
  const user=await requireUser('/ventas');
  const {t,num,money,date,locale}=await i18n();
  const {mode,m,plan,tariff,ready}=commerceFor(user.id);
  const sp=flat(await searchParams);
  const stats=get<{total:number;fees:number;net:number;count:number}>(`SELECT COUNT(*) count,COALESCE(SUM(subtotal+shipping),0) total,
    COALESCE(SUM(buyer_fee+seller_fee-fee_refunded),0) fees,
    COALESCE(SUM(subtotal+shipping-buyer_fee-seller_fee-refunded+fee_refunded),0) net
    FROM payment_orders WHERE seller_id=? AND mode=? AND paid_at>=date('now','-29 days')`,user.id,mode==='disabled'?'live':mode)!;
  const inventory=all<{status:string;n:number}>(`SELECT status,COUNT(*) n FROM listings WHERE seller_id=? GROUP BY status`,user.id);
  const count=(status:string)=>inventory.find(i=>i.status===status)?.n??0;
  const bought=get<{n:number}>(`SELECT count(*) n FROM listings WHERE buyer_id=? AND status='sold'`,user.id)!.n;
  const tabs=[['active',t('Anuncios activos')],['reserved',t('Reservados')],['sold',t('Vendidos')],['bought',t('Compras')]];
  if (count('removed')) tabs.push(['removed',t('Retirados')]);
  const key=tabs.find(([k])=>k===sp.ver)?.[0]??'active';
  const query=(sp.q??'').trim().slice(0,80);
  const args=[user.id,key==='bought'?'sold':key,'%'+query+'%','%'+query+'%'];
  const from=` FROM listings l JOIN cars c ON c.id=l.car_id WHERE l.${key==='bought'?'buyer_id':'seller_id'}=?
    AND l.status=? AND (c.name LIKE ? OR c.toy_number LIKE ?)`;
  const matches=get<{n:number}>('SELECT count(*) n'+from,...args)!.n;
  const pages=Math.max(1,Math.ceil(matches/25));
  const page=Math.min(pages,Math.max(1,parseInt(sp.pag??'')||1));
  const items=all<Item>(`SELECT l.id,l.photo,l.price,l.condition,l.packaging,l.shipping,l.created_at,l.sold_at,l.removed_reason,
    l.tariff_id,c.name,c.year,c.color,c.image_url,
    (SELECT id FROM deals d WHERE d.listing_id=l.id AND d.status NOT IN ('cancelled','declined')
      AND (d.buyer_id=? OR d.seller_id=?) ORDER BY d.status='open',d.id DESC LIMIT 1) deal_id,
    (SELECT order_id FROM deals d WHERE d.listing_id=l.id AND d.status NOT IN ('cancelled','declined')
      AND (d.buyer_id=? OR d.seller_id=?) ORDER BY d.status='open',d.id DESC LIMIT 1) order_id`+
    from+' ORDER BY COALESCE(l.sold_at,l.created_at) DESC,l.id DESC LIMIT 25 OFFSET ?',user.id,user.id,user.id,user.id,...args,(page-1)*25);
  return <div className="mcc-commerce">
    <PageHead title={t('Mis ventas y compras')} line={<>{m?.shop_name || '@'+user.username} · <Link href="/planes">{t(PLANS[plan].name)} · {percent(tariff[plan],locale)} {t('de comisión de venta')}</Link></>}
      action={<Link href="/vender" className="btn">{t('Vender un coche')}</Link>}/>
    <Flash ok={sp.ok}/>
    <Availability mode={mode} ready={ready}/>
    <div className="mc-between">
      <h2>{t('Últimos 30 días')}</h2>
      <div className="row">
        <Link href="/pedidos?ver=ventas">{t('Mis pedidos')}</Link>
        <Link href="/tratos">{t('Chat')}</Link>
        <Link href="/cuenta#vendedor">{t('Perfil de vendedor')}</Link>
      </div>
    </div>
    <div className="mc-stats">
      <div><span>{t('Anuncios en uso')}</span><strong>{num(count('active')+count('reserved'))}</strong><small>{t('de {n} disponibles',{n:num(PLANS[plan].listings)})}</small></div>
      <div><span>{t('Ventas con envío')}</span><strong>{euros(stats.total,locale)}</strong><small>{stats.count} {t('pedidos pagados')}</small></div>
      <div><span>{t('Comisiones')}</span><strong>{euros(stats.fees,locale)}</strong><small>{t('Compra y venta')}</small></div>
      <div><span>{t('Neto estimado')}</span><strong>{euros(stats.net,locale)}</strong><small>{t('Antes de Stripe e impuestos')}</small></div>
    </div>
    {plan!=='free' && <p className="row">
      <a href="/ventas/exportar">{t('Descargar ventas en CSV')} ↓</a>
      {plan==='shop' && <a href="/ventas/exportar?tipo=inventario">{t('Descargar inventario en CSV')} ↓</a>}
    </p>}
    <nav className="mc-nav" aria-label={t('Mis ventas y compras')}>
      {tabs.map(([k,label])=><Link key={k} href={'/ventas?ver='+k} aria-current={key===k?'page':undefined}>{label} ({k==='bought'?bought:count(k)})</Link>)}
    </nav>
    <form className="mc-query">
      <input type="hidden" name="ver" value={key}/>
      <input type="search" name="q" aria-label={t('Buscar')} placeholder={t('Modelo o referencia')} defaultValue={query} maxLength={80}/>
      <button className="btn ghost">{t('Buscar')}</button>
      {query && <Link href={'/ventas?ver='+key}>{t('Limpiar')}</Link>}
    </form>
    {!items.length && <div className="empty"><p>{t('No hay resultados para estos filtros.')}</p>
      {key==='active' && <Link href="/vender">{t('Publicar anuncio')} →</Link>}</div>}
    <ul className="mc-lines mc-stock">
      {items.map(l=><li key={l.id}>
        <Link href={'/anuncio/'+l.id} className="mc-thumb" aria-label={l.name}>
          {l.photo && key!=='removed'?<img alt="" loading="lazy" src={listingPhoto(l.id,l.photo)}/>:
            <CarImage src={l.image_url} alt="" color={l.color} width={240}/>}
        </Link>
        <div className="mc-grow">
          <strong><Link href={'/anuncio/'+l.id}>{l.name}</Link> · {money(l.price)}</strong>
          <span>{[l.year,t(l.condition),t(l.packaging)].filter(Boolean).join(' · ')}</span>
          <span className="muted small">#{l.id} · {date(l.sold_at??l.created_at)} · {t('Envío')} {money(l.shipping/100)}</span>
          {key==='removed' && <span>{l.removed_reason}</span>}
          {!l.tariff_id && key==='active' && mode!=='sandbox' && <span>{t('Edita el anuncio para aceptar las tarifas y habilitar el cobro.')}</span>}
          {l.deal_id && <Link href={'/tratos/'+l.deal_id}>{t('Ver conversación')} →</Link>}
        </div>
        {l.order_id && <Link className="btn sm ghost" href={'/pedido/'+l.order_id}>{t('Ver pedido')}</Link>}
        {key==='active' && <div className="row">
          {!l.deal_id && <Link className="btn sm ghost" href={'/vender?editar='+l.id}>{t('Editar')}</Link>}
          <form action={cancelListing}><input type="hidden" name="id" value={l.id}/>
            <ConfirmButton className="btn sm ghost" danger title={t('¿Retirar el anuncio de {name}?',{name:l.name})} confirmLabel={t('Sí, retirar')}
              body={<p>{t('Dejará de verse en el mercado. El coche sigue en tu garaje.')}</p>}>{t('Retirar')}</ConfirmButton></form>
        </div>}
      </li>)}
    </ul>
    <MorePages page={page} pages={pages} href={p=>'/ventas?ver='+key+'&q='+encodeURIComponent(query)+'&pag='+p}/>
  </div>;
}
