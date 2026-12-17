'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useI18n } from '@/components/i18n';
import { CARD_GRADES, PLANS, euros, parseCents, percent, splitGross, type Plan, type Tariff } from '@/lib/fees.mjs';
import { countryName } from '@/lib/countries';
import { PACKAGINGS } from '@/lib/format';

type Props = {
  tariff: Tariff; plan: Plan; country?: string|null; price: string;
  shipping?: string; local?: boolean;
};

export function ListingPackaging({initial='Suelto',grade,mobile=false,scanned=false}:{
  initial?:string;grade?:string|null;mobile?:boolean;scanned?:boolean;
}){
  const {t}=useI18n();
  const [pack,setPack]=useState(initial);
  const [card,setCard]=useState(grade && CARD_GRADES.slice(1).includes(grade)?grade:'');
  const loose=pack==='Suelto';
  return <div className={mobile?'form-col':'mc-fields'}>
    {mobile?<fieldset>
      <legend>{t('Formato')} {scanned && <span className="mv-auto">{t('De tu escaneo')}</span>}</legend>
      <div className="mv-choice">
        {PACKAGINGS.map(p=><label key={p}><input type="radio" name="packaging" value={p} checked={p===pack}
          onChange={()=>setPack(p)} /><span>{t(p)}</span></label>)}
      </div>
    </fieldset>:<label>{t('Formato')}<select name="packaging" value={pack} onChange={e=>setPack(e.target.value)}>
      {PACKAGINGS.map(p=><option key={p} value={p}>{t(p)}</option>)}
    </select></label>}
    <label>{t('Estado del cartón')}
      <select name="card_condition" disabled={loose} required={!loose} value={loose?CARD_GRADES[0]:card} onChange={e=>setCard(e.target.value)}>
        {loose?<option value={CARD_GRADES[0]}>{t(CARD_GRADES[0])}</option>:<>
          <option value="" disabled>{t('Elige el estado del cartón')}</option>
          {CARD_GRADES.slice(1).map(c=><option key={c} value={c}>{t(c)}</option>)}
        </>}
      </select>
    </label>
  </div>;
}

/** Solo orientativo. El servidor recalcula todo al publicar y al reservar. */
export function ListingPrice({tariff, plan, country, price, shipping = '0', local = !!country}: Props) {
  const { t, locale } = useI18n();
  const [value,setValue] = useState(locale === 'es' ? price.replace('.', ',') : price);
  const [post,setPost] = useState(locale === 'es' ? shipping.replace('.', ',') : shipping);
  const gross = parseCents(value);
  const cost = parseCents(post);
  const valid = gross !== null && gross >= 100 && cost !== null && cost <= 100000 && cost + gross <= 99999999;
  const q = splitGross(gross ?? 0,tariff,plan);
  const fmt = (c: number) => euros(c,locale);
  return (
    <div className="mc-price form-col">
      <input type="hidden" name="tariff" value={tariff.id} />
      <input type="hidden" name="plan" value={plan} />
      <div className="mc-fields">
        <label>{t('Precio público (€)')}<input name="price" inputMode="decimal" required value={value}
          onChange={e=>setValue(e.target.value)} placeholder={locale==='es'?'0,00':'0.00'} /></label>
        <label>{t('Envío (€)')}<input name="shipping" inputMode="decimal" required value={post}
          onChange={e=>setPost(e.target.value)} /></label>
        <label>{t('Destino')}<select name="domestic" defaultValue={local && country ? country : ''}>
          {country && <option value={country}>{t('Solo {country}', {country:countryName(country,locale)})}</option>}
          <option value="">{t('Internacional')}</option>
        </select></label>
      </div>
      <span className="muted small">{t('En cada pedido se aplica una sola vez el envío más alto de tus anuncios. Sin comisión sobre el envío.')}</span>
      <div className="mc-calc">
        <div className="mc-between"><b>{t('Tu venta')}</b><Link href="/planes">{t(PLANS[plan].name)} ↗</Link></div>
        <dl className="mc-totals" aria-live="polite">
          <div><dt>{t('Paga el comprador con envío')}</dt><dd>{valid ? fmt(q.price + cost!) : '—'}</dd></div>
          <div><dt>{t('Comisión de compra incluida')} · {percent(tariff.buyer,locale)}</dt><dd>{valid ? '−'+fmt(q.buyerFee) : '—'}</dd></div>
          <div><dt>{t('Comisión de venta')} · {percent(tariff[plan],locale)}</dt><dd>{valid ? '−'+fmt(q.sellerFee) : '—'}</dd></div>
          <div className="mc-total"><dt>{t('Recibes con envío')}</dt><dd>{valid ? fmt(q.net + cost!) : '—'}</dd></div>
        </dl>
        {value && !valid && <p role="alert">{t('El precio mínimo es 1 €. Revisa el precio y el envío.')}</p>}
        <span className="small muted">{t('Antes de costes de Stripe e impuestos. Ambos porcentajes se aplican al precio base sin envío.')}</span>
      </div>
      <label className="check"><input name="fees" type="checkbox" required value="1" />
        <span>{t('Acepto que se descuenten las dos comisiones de mi cobro. Se aplicará la tarifa de mi plan al reservar.')} <Link href="/planes">{t('Ver tarifas')}</Link></span>
      </label>
    </div>
  );
}
