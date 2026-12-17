'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n';
import { euros, PLANS, quote, type Tariff, type Plan } from '@/lib/fees.mjs';

export function PlanSavings({tariff}:{tariff:Tariff}) {
  const {t,locale}=useI18n();
  const [volume,setVolume]=useState(500);
  const plans=(Object.keys(PLANS) as Plan[]).map(key=>({
    key,fee:quote(volume*100,tariff,key).sellerFee+PLANS[key].monthly,
  }));
  const best=plans.reduce((a,b)=>a.fee<=b.fee?a:b);
  return <section className="mc-split mc-comparison">
    <div>
      <h2>{t('¿Qué plan te compensa?')}</h2>
      <label htmlFor="volume">{t('Ventas mensuales a precio base')} · <b>{euros(volume*100,locale)}</b></label>
      <input id="volume" type="range" min={0} max={5000} step={10} value={volume} onChange={e=>setVolume(Number(e.target.value))}/>
      <p className="muted small">{t('Compara la cuota mensual más la comisión del vendedor. El envío y la comisión de compra son iguales en los tres planes.')}</p>
    </div>
    <div className="mc-summary" aria-live="polite">
      <p className="mc-kicker">{t('Menor coste estimado')}</p>
      <h2>{t(PLANS[best.key].name)}</h2>
      <dl className="mc-totals">{plans.map(p=><div className={p.key===best.key?'mc-best':''} key={p.key}>
        <dt>{t(PLANS[p.key].name)}</dt><dd>{euros(p.fee,locale)}</dd>
      </div>)}</dl>
    </div>
  </section>;
}
