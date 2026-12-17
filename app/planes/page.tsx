import { Flash } from '@/components/ui';
import Link from 'next/link';
import { billingPortal, subscribe, tryPlan, reviewPlan } from '@/app/payments';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { commerceFor } from '@/lib/commerce';
import { PLANS, percent, euros, quote, type Plan } from '@/lib/fees.mjs';
import { AutoRefresh, SubmitButton } from '@/components/client';
import { PageHead } from '@/components/estilos/PageHead';
import { PlanSavings } from '@/components/commerce/PlanSavings';
import { Availability } from '@/components/commerce/Availability';

export async function generateMetadata(){
  const {t}=await i18n();
  return {title:t('Planes y comisiones')};
}

export default async function Planes({searchParams}:{searchParams:Promise<{ok?:string;error?:string}>}){
  const user=await currentUser();
  const {t,num,locale}=await i18n();
  const {ok,error}=flat(await searchParams);
  const {m,plan,tariff,mode}=commerceFor(user?.id??-1);
  const processing=ok==='processing' && !m?.subscription && !!m?.signup_id;
  const demo=mode==='sandbox';
  const stripe=['test','live'].includes(mode);
  const outstanding=stripe && m?.billing_mode===mode && !m.subscription && !!m.signup_id;
  const locked=outstanding || m?.subscription || processing || mode==='disabled' || (demo && !!m?.customer);
  const q=quote(10000,tariff,'free');
  return <div className="mcc-commerce">
    <PageHead title={t('Planes y comisiones')}
      line={t('Empieza gratis. Elige tu plan según lo que vendas cada mes.')}
      action={<Link href={user?'/ventas':'/registro?next=/planes'} className="btn ghost">{user?t('Mis ventas'):t('Crear cuenta')}</Link>}/>
    <Availability mode={mode} ready />
    {processing && <><AutoRefresh seconds={10}/><p className="mc-notice" role="status">{t('Estamos esperando la confirmación de la suscripción.')}</p></>}
    <Flash error={error}/>
    {outstanding && <div className="mc-notice">
      <p>{t('Tu solicitud de {plan} está pendiente.',{plan:t(PLANS[m.signup_plan??'free'].name)})}</p>
      <div className="row">
        {!processing && <form action={subscribe}>
          <input type="hidden" name="plan" value={m.signup_plan??''}/>
          <SubmitButton>{t('Continuar en Stripe')}</SubmitButton>
        </form>}
        <form action={reviewPlan}><SubmitButton className="btn ghost">{t('Comprobar suscripción')}</SubmitButton></form>
        {!processing && <form action={reviewPlan}>
          <input type="hidden" name="cancel" value="1"/>
          <SubmitButton className="btn ghost">{t('Cerrar solicitud sin pagar')}</SubmitButton>
        </form>}
      </div>
    </div>}
    {ok==='expired' && <p className="flash ok" role="status">{t('Solicitud cerrada. Puedes elegir otro plan.')}</p>}
    {ok==='sandbox' && <p className="flash ok" role="status">{t('Plan de prueba actualizado.')}</p>}
    <div className="mc-plans">
      {(Object.keys(PLANS) as Plan[]).map(key=>{
        const product=PLANS[key];
        const current=user && plan===key;
        return <section key={key} className={'mc-plan'+(current?' current':'')}>
          <div className="mc-between"><h2>{t(product.name)}</h2>{current && <span className="mc-kicker">{t('Tu plan')}</span>}</div>
          <p className="mc-month"><strong>{num(product.monthly/100)} €</strong> / {t('mes')}</p>
          <p>{key==='free'?t('Para coleccionar y vender duplicados.'):key==='premium'?t('Para vendedores habituales.'):t('Para catálogos de gran volumen.')}</p>
          <ul className="mc-features">
            <li><b>{percent(tariff[key],locale)}</b> {t('de comisión de venta')}</li>
            <li><b>{num(product.listings)}</b> {t('anuncios activos')}</li>
            <li>{t('Garaje, alertas e historial de precios')}</li>
            {key!=='free' && <li>{t('Exportación de ventas y comisiones en CSV')}</li>}
            {key==='shop' && <li>{t('Exportación de inventario en CSV')}</li>}
          </ul>
          {!user ? <Link href="/registro?next=/planes" className={'btn'+(key!=='free'?' ghost':'')}>{t('Crear cuenta')}</Link>
            : current ? <Link href="/cuenta#vendedor" className="btn ghost">{t('Perfil de vendedor')}</Link>
            : !locked && (key!=='free' || demo) && <form action={demo?tryPlan:subscribe}>
              <input type="hidden" name="plan" value={key}/>
              <SubmitButton pendingText={t('Abriendo…')}>{demo?t('Probar {plan}',{plan:t(product.name)}):t('Elegir {plan}',{plan:t(product.name)})}</SubmitButton>
            </form>}
        </section>;
      })}
    </div>
    {m?.customer && stripe && m.billing_mode===mode && <div className="row">
      <form action={billingPortal} className="row">
      <SubmitButton className="btn ghost">{t('Facturas y cancelación en Stripe')}</SubmitButton>
      {m.plan_until && <span>{t('Periodo actual hasta el {date}',{date:new Date(m.plan_until*1000).toLocaleDateString(locale)})}</span>}
      </form>
      {m.subscription && <form action={reviewPlan}><SubmitButton className="btn ghost">{t('Comprobar suscripción')}</SubmitButton></form>}
    </div>}
    <p className="muted small">{t('Los planes de pago se renuevan cada mes hasta que los canceles. Al finalizar el periodo vuelves al plan Gratis. La condición de vendedor profesional se declara en Mi cuenta.')}</p>
    <PlanSavings tariff={tariff} />
    <section className="mc-split mc-example">
      <div>
        <p className="mc-kicker">{t('Ejemplo con el plan Gratis')}</p>
        <h2>{t('Un precio visible desde el inicio')}</h2>
        <p>{t('La comisión de compra del {rate} ya está en el precio público. El vendedor recibe el pago directo en Stripe, con las dos comisiones descontadas.',{rate:percent(tariff.buyer,locale)})}</p>
        <p className="muted">{t('El envío se suma aparte. La tarifa de cada anuncio queda fijada al publicarlo o editarlo. Se aplica la columna del plan activo al reservar.')}</p>
      </div>
      <div className="mc-summary">
        <dl className="mc-totals">
          <div><dt>{t('Precio base')}</dt><dd>{euros(q.base,locale)}</dd></div>
          <div><dt>{t('Comisión de compra')}</dt><dd>{euros(q.buyerFee,locale)}</dd></div>
          <div><dt>{t('Paga el comprador')}</dt><dd>{euros(q.price,locale)}</dd></div>
          <div><dt>{t('Comisión de venta')}</dt><dd>{euros(q.sellerFee,locale)}</dd></div>
          <div><dt>{t('Total de comisiones')}</dt><dd>{euros(q.fee,locale)}</dd></div>
          <div className="mc-total"><dt>{t('Neto del vendedor')}</dt><dd>{euros(q.net,locale)}</dd></div>
        </dl>
        <p className="small muted">{t('Antes de costes de Stripe e impuestos. Ambos porcentajes se aplican al precio base sin envío.')}</p>
      </div>
    </section>
  </div>;
}
