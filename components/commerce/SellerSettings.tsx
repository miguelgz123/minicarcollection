import Link from 'next/link';
import { i18n } from '@/lib/i18n';
import { get } from '@/lib/db';
import { regionsFor, countryName } from '@/lib/countries';
import { commerceFor } from '@/lib/commerce';
import { PLANS, percent } from '@/lib/fees.mjs';
import { connectAccount, saveAvatar, saveSeller } from '@/app/payments';
import { PhotoField, SubmitButton } from '@/components/client';
import { Availability } from './Availability';

type Person = { id:number; username:string };
export function UserAvatar({user}:{user:Person}) {
  const image=get<{version:string}>('SELECT version FROM avatars WHERE user_id=?',user.id);
  return <span className="avatar" aria-hidden="true">{image ?
    <img src={'/avatar/'+user.id+'?v='+image.version} alt="" className="mc-avatar"/> :
    user.username[0]?.toUpperCase()}</span>;
}

export async function ProfilePhoto({user,saved}:{user:Person;saved:boolean}){
  const {t}=await i18n();
  return <>
    <div className="mc-portrait"><UserAvatar user={user} /><strong>@{user.username}</strong></div>
    {saved && <p role="status">{t('Guardado.')}</p>}
    <details>
      <summary>{t('Cambiar mi foto de perfil')}</summary>
      <form action={saveAvatar} className="form-col">
        <PhotoField name="avatar" title={t('Subir imagen')} alt={t('Foto de perfil')} help={t('Esta foto se mostrará en tu perfil público.')}/>
        <label className="check"><input type="checkbox" name="remove" value="1"/>{t('Usar solo mi inicial')}</label>
        <div><SubmitButton className="btn ghost">{t('Guardar foto')}</SubmitButton></div>
      </form>
    </details>
  </>;
}

export async function SellerSettings({user,payment,verified}:{user:Person;payment?:string;verified:boolean}) {
  const {t,locale}=await i18n();
  const {m,tariff,plan,mode,ready}=commerceFor(user.id);
  const regions=regionsFor(locale);
  const country=m?.country??'';
  return <section className="panel" id="vendedor">
    <div className="mc-between"><h2>{t('Perfil de vendedor')}</h2><Link href="/ventas">{t('Mis ventas')} →</Link></div>
    <p className="muted">{t('Tus compradores verán el nombre, el país de origen y el plazo de preparación.')}</p>
    {payment==='saved' && <p className="flash ok" role="status">{t('Guardado.')}</p>}
    <form action={saveSeller} className="form-col">
      <label>{t('Nombre comercial (opcional)')}<input name="shop_name" maxLength={60} defaultValue={m?.shop_name??''}/></label>
      <div className="mc-fields">
        <label>{t('País de origen')}{m?.account ? <>
          <input type="hidden" name="country" value={country} /><input readOnly value={countryName(country,locale)}/>
        </> : <select name="country" required defaultValue={country}>
          <option value="">{t('Elige un país')}</option>
          {regions.map(r=><option key={r.code} value={r.code}>{r.name}</option>)}
        </select>}</label>
        <label>{t('Preparación en días')}<input type="number" name="dispatch" min="1" max="30" required defaultValue={m?.dispatch_days??3}/></label>
      </div>
      <div><SubmitButton className="btn ghost" pendingText={t('Guardando…')}>{t('Guardar perfil de vendedor')}</SubmitButton></div>
    </form>
    <h3>{t('Cuenta de cobro')}</h3>
    <p>{t('El comprador paga directamente en tu cuenta de Stripe. Las dos comisiones se deducen de la venta.')}</p>
    <p><Link href="/planes">{t(PLANS[plan].name)} · {t('Comisión de venta')} {percent(tariff[plan],locale)} · {t('Comisión de compra')} {percent(tariff.buyer,locale)} →</Link></p>
    {(mode==='disabled' || mode==='sandbox') && <Availability mode={mode} ready={ready} />}
    {['test','live'].includes(mode) && <>
      {mode==='test' && <p className="mc-notice">{t('Stripe en modo de prueba. Utiliza solo tarjetas de prueba.')}</p>}
      {ready && <p className="flash ok">{t('Tu cuenta de cobro está activa.')}</p>}
      {!verified ? <Link href="#avisos">{t('Confirma tu correo para conectar Stripe.')}</Link> :
        !country ? <p>{t('Guarda primero tu país y vuelve a intentarlo.')}</p> :
        <form action={connectAccount} className="row">
          <SubmitButton pendingText={t('Abriendo…')}>{m?.account?t('Comprobar cuenta de Stripe'):t('Conectar Stripe')}</SubmitButton>
          {m?.account && <a href="https://dashboard.stripe.com/" rel="noopener noreferrer" target="_blank">{t('Abrir Stripe')} ↗</a>}
        </form>}
      {!ready && <p className="muted small">{t('La activación depende del país y de la verificación de Stripe. Al volver, comprueba el estado de tu cuenta.')}</p>}
    </>}
  </section>;
}
