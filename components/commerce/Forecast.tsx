'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n';
import { PLANS, quote, euros, type Tariff } from '@/lib/fees.mjs';

export function Forecast({tariff}:{tariff:Tariff}){
  const {t,num,locale}=useI18n();
  const [state,set]=useState({orders:1000,base:30,pro:20,shop:10,premiumCount:60,shops:12,fixed:1200,variable:0.35,goal:1000000});
  const {orders,base,pro,shop,premiumCount,shops,fixed,variable,goal}=state;
  const fmt=(n:number)=>euros(Math.round(n),locale);
  const free=100-pro-shop;
  const avg=(quote(Math.round(base*100),tariff,'free').fee*free+
    quote(Math.round(base*100),tariff,'premium').fee*pro+quote(Math.round(base*100),tariff,'shop').fee*shop)/100;
  const sales=orders*avg;
  const subscriptions=premiumCount*PLANS.premium.monthly+shops*PLANS.shop.monthly;
  const expenses=100*(fixed+variable*orders);
  const net=sales+subscriptions-expenses;
  const required=(target:number)=>{
    const remaining=target*100/12+fixed*100-subscriptions;
    const contribution=avg-variable*100;
    return remaining<=0?'0':contribution<=0?'—':num(Math.ceil(remaining/contribution));
  };
  const input=(key:keyof typeof state,label:string,max=10000000,step=1)=>
    <label>{label}<input type="number" value={state[key]} min="0" max={max} step={step}
      onChange={e=>set({...state,[key]: Math.round(Math.max(0, Math.min(max,Number(e.target.value)||0))/step)*step})} /></label>;
  return <section className="mc-split mc-forecast" id="simulador">
    <div>
      <p className="mc-kicker">{t('Escenario editable')}</p>
      <h2>{t('Simulador de ingresos')}</h2>
      <p className="muted">{t('Cifras mensuales de ejemplo. Cambiar estos valores solo afecta a la simulación.')}</p>
      <div className="mc-fields">
        {input('orders',t('Ventas al mes'))}
        {input('base',t('Precio base medio (€)'),999999,0.01)}
        {input('pro',t('Ventas Premium (%)'),100-shop)}
        {input('shop',t('Ventas Tienda (%)'),100-pro)}
        {input('premiumCount',t('Suscriptores Premium'))}
        {input('shops',t('Suscriptores Tienda'))}
        {input('fixed',t('Costes fijos (€)'))}
        {input('variable',t('Coste por venta (€)'),99999,0.01)}
        {input('goal',t('Objetivo anual (€)'),1000000000)}
      </div>
    </div>
    <div className="mc-summary">
      <p className="mc-kicker">{t('Estimación mensual')}</p>
      <dl className="mc-totals" aria-live="polite">
        <div><dt>{t('Volumen a precio base')}</dt><dd>{fmt(orders*base*100)}</dd></div>
        <div><dt>{t('Comisiones')}</dt><dd>{fmt(sales)}</dd></div>
        <div><dt>{t('Suscripciones')}</dt><dd>{fmt(subscriptions)}</dd></div>
        <div><dt>{t('Ingresos brutos')}</dt><dd>{fmt(sales+subscriptions)}</dd></div>
        <div><dt>{t('Costes previstos')}</dt><dd>−{fmt(expenses)}</dd></div>
        <div className="mc-total"><dt>{t('Resultado mensual')}</dt><dd>{fmt(net)}</dd></div>
        <div><dt>{t('Resultado anual')}</dt><dd>{fmt(12*net)}</dd></div>
        <div><dt>{t('Ventas al mes para cubrir costes')}</dt><dd>{required(0)}</dd></div>
        <div><dt>{t('Ventas al mes para el objetivo')}</dt><dd>{required(goal)}</dd></div>
      </dl>
      <p className="small muted">{t('El cálculo mantiene constantes el precio medio, las cuotas y la mezcla de planes. Incluye en tus costes el soporte, los reembolsos, el marketing y el procesamiento. No descuenta impuestos.')}</p>
      {avg<=variable*100 && <p className="mc-notice">{t('El coste por venta agota el margen. Aumentar el volumen no mejora el resultado.')}</p>}
    </div>
  </section>;
}
