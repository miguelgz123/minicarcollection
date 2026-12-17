'use server';

import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { origin, stripe, beginCheckout, expireCheckout, syncOrder, syncPlan } from '@/lib/billing';
import { updateAccount } from '@/lib/billing-events.mjs';
import { paymentMode, paidOrder } from '@/lib/orders.mjs';
import { db, get, run, tx } from '@/lib/db';
import { check, BusinessError, merchant, paused } from '@/lib/commerce';
import { PLANS } from '@/lib/fees.mjs';
import { allow } from '@/lib/safe';
import { region } from '@/lib/countries';
import { readPhoto } from '@/lib/photo.mjs';
import { randomUUID } from 'node:crypto';

const field=(fd:FormData,key:string)=>String(fd.get(key)??'').trim();
const fail=(back:string,reason:string):never=>redirect(back+'?error='+encodeURIComponent(reason));
async function launch(back: string, operation: () => Promise<string>) {
  let url:string;
  try {
    url=await operation();
  } catch (e) {
    return fail(back,e instanceof BusinessError?e.message:'Stripe no ha podido completar la solicitud. Comprueba el estado antes de reintentar.');
  }
  redirect(url);
}

export async function saveAvatar(fd:FormData) {
  const u=await requireUser('/cuenta');
  if (field(fd,'remove')==='1') run('DELETE FROM avatars WHERE user_id=?',u.id);
  else {
    const file=fd.get('avatar');
    const image=file instanceof Blob && file.size ? await readPhoto(file) : null;
    if (!image) return fail('/cuenta','No se ha podido leer la foto.');
    db.prepare('INSERT OR REPLACE INTO avatars(user_id,image,version) VALUES(?,?,?)').run(u.id,image,randomUUID());
  }
  redirect('/cuenta?payment=avatar#perfil');
}

export async function saveSeller(fd:FormData) {
  const u=await requireUser('/cuenta');
  const country=field(fd,'country');
  const days=Number(field(fd,'dispatch'));
  const name=field(fd,'shop_name').slice(0,60)||null;
  if (!region(country) || !Number.isInteger(days) || days<1 || days>30) fail('/cuenta','Revisa el país y el plazo de preparación.');
  tx(()=>{
    if (merchant(u.id)?.account && country!==merchant(u.id)?.country) fail('/cuenta','El país de la cuenta de cobro no se puede cambiar.');
    run(`INSERT INTO merchants(user_id,country,shop_name,dispatch_days) VALUES(?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET country=excluded.country,shop_name=excluded.shop_name,dispatch_days=excluded.dispatch_days`,
      u.id,country,name,days);
  });
  redirect('/cuenta?payment=saved#vendedor');
}

export async function connectAccount() {
  const u=await requireUser('/cuenta');
  return launch('/cuenta',async()=>{
    const m=merchant(u.id);
    check(get('SELECT 1 FROM users WHERE id=? AND email IS NOT NULL',u.id),'Confirma tu correo para conectar Stripe.');
    check(m?.country && allow('onboard:'+u.id,10,3600),'Guarda primero tu país y vuelve a intentarlo.');
    const api=stripe();
    const mode=paymentMode();
    check(!m.account || m.account_mode===mode,'Revisa el entorno de tu cuenta de cobro.');
    let account=m.account;
    if (!account) {
      const connected=await api.accounts.create({type:'standard',country:m.country},
        {idempotencyKey:['mcc-seller',u.id,m.country,m.account_sync].join('-')});
      account=connected.id;
      run('UPDATE merchants SET account=?, account_mode=? WHERE user_id=? AND account IS NULL AND country=? AND account_sync=?',account,mode,u.id,m.country,m.account_sync);
      check(merchant(u.id)?.account===account,'Revisa el país y la cuenta.');
    }
    const current=await api.accounts.retrieve(account);
    updateAccount(db,current,undefined,mode);
    const updated=merchant(u.id);
    check(updated?.account===account && updated.country===current.country,'Revisa el país y la cuenta.');
    if (updated.enabled) return '/cuenta?payment=connected#vendedor';
    const link=await api.accountLinks.create({account,type:'account_onboarding',
      refresh_url:origin()+'/cuenta?payment=retry#vendedor',return_url:origin()+'/cuenta?payment=onboard#vendedor'});
    return link.url;
  });
}
export async function startPayment(fd:FormData) {
  const id=Number(field(fd,'order'));
  const path='/pedido/'+id;
  const u=await requireUser(path);
  return launch(path,async()=>{
    check(allow('payment:'+u.id,40,3600),'Demasiados intentos. Espera un rato y vuelve a probar.');
    if(field(fd,'sync')==='1') return path+'?ok='+await syncOrder(id,u.id);
    if (field(fd,'expire')==='1') {
      await expireCheckout(id,u.id);
      return path;
    }
    if (paymentMode()==='sandbox') {
      tx(()=>{
        check(get("SELECT 1 FROM payment_orders WHERE id=? AND buyer_id=? AND mode='sandbox'",id,u.id)
          && !paused(id) && paidOrder(db,id,null),'Simulación no disponible.');
      });
      return path;
    }
    return beginCheckout(id,u.id);
  });
}

export async function subscribe(fd:FormData) {
  const u=await requireUser('/planes');
  const plan=field(fd,'plan');
  return launch('/planes',async()=>{
    const m=merchant(u.id);
    check(allow('subscribe:'+u.id,20,3600),'Demasiados intentos. Espera un rato y vuelve a probar.');
    check(!m?.subscription && (plan==='premium' || plan==='shop'),'Revisa tu suscripción en Mi cuenta.');
    const api=stripe();
    const mode=paymentMode();
    check(!m?.customer || m.billing_mode===mode,'Revisa el entorno de tu suscripción.');
    let customer=m?.customer;
    if (!customer) {
      const email=get<{email:string|null}>('SELECT email FROM users WHERE id=?',u.id)?.email;
      const result=await api.customers.create({metadata:{member:String(u.id)},...(email?{email}:{})},
        {idempotencyKey:'mcc-member-'+u.id});
      customer=result.id;
      run(`INSERT INTO merchants(user_id,customer,billing_mode) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE
        SET customer=excluded.customer,billing_mode=excluded.billing_mode WHERE customer IS NULL`,u.id,customer,mode);
    }
    const claim=tx(()=>{
      const previous=merchant(u.id);
      check(previous && previous.customer===customer && !previous.subscription,'Ya tienes una suscripción.');
      if (previous.signup_at && (previous.signup_id || previous.signup_at>Date.now()/1000-86400)) {
        check(previous.signup_plan===plan,'Tienes otro plan pendiente en Stripe. Termina ese proceso o espera a que caduque.');
        return {key:previous.signup_token??String(previous.signup_at),url:previous.signup_url,at:previous.signup_at};
      }
      const key=randomUUID();
      const at=Math.floor(Date.now()/1000);
      run('UPDATE merchants SET signup_plan=?,signup_at=?,signup_url=NULL,signup_id=NULL,signup_token=? WHERE user_id=?',plan,at,key,u.id);
      return {key,url:null,at};
    });
    if (claim.url) return claim.url;
    let session;
    try {
      session=await api.checkout.sessions.create({
      mode:'subscription',customer,allowed_payment_method_types:['card'],
      line_items:[{quantity:1,price_data:{currency:'eur',unit_amount:PLANS[plan].monthly,
        recurring:{interval:'month'},product_data:{name:'Mini Car Collection · '+PLANS[plan].name}}}],
      subscription_data:{metadata:{member:String(u.id),plan}},
      success_url:origin()+'/planes?ok=processing',cancel_url:origin()+'/planes',
      },{idempotencyKey:'mcc-plan-'+u.id+'-'+claim.key});
    } catch (e) {
      // Un rechazo de parámetros es definitivo. Ante un fallo de red se vuelve a usar la misma clave.
      if(e instanceof Error && 'type' in e && e.type==='StripeInvalidRequestError')
        run('UPDATE merchants SET signup_plan=NULL,signup_token=NULL,signup_at=NULL WHERE user_id=? AND signup_token=? AND signup_id IS NULL',u.id,claim.key);
      throw e;
    }
    check(session.url,'No se ha podido abrir la suscripción.');
    check(run(`UPDATE merchants SET signup_url=?,signup_id=? WHERE user_id=? AND signup_at=? AND
      COALESCE(signup_token,CAST(signup_at AS TEXT))=? AND subscription IS NULL`,session.url,session.id,u.id,claim.at,claim.key).changes,
      'Revisa tu suscripción en Mi cuenta.');
    return session.url;
  });
}
export async function reviewPlan(fd:FormData) {
  const u=await requireUser('/planes');
  return launch('/planes',async()=>{
    check(allow('reviewPlan:'+u.id,20,3600),'Demasiados intentos. Espera un rato y vuelve a probar.');
    const result=await syncPlan(u.id,field(fd,'cancel')==='1');
    return '/planes?ok='+result;
  });
}
export async function billingPortal() {
  const u=await requireUser('/planes');
  return launch('/planes',async()=>{
    const m=merchant(u.id);
    const customer=m?.billing_mode===paymentMode() && m.customer;
    check(customer,'No tienes una suscripción en Stripe.');
    return (await stripe().billingPortal.sessions.create({customer,return_url:origin()+'/planes'})).url;
  });
}

// Solo desarrollo local sin conexión a Stripe. La simulación no modifica una suscripción del proveedor.
export async function tryPlan(fd:FormData) {
  const u=await requireUser('/planes');
  const plan=field(fd,'plan');
  if (paymentMode()!=='sandbox' || !Object.hasOwn(PLANS,plan) || merchant(u.id)?.customer) redirect('/planes');
  run(`INSERT INTO merchants(user_id,plan,plan_until,billing_status) VALUES(?,?,?,'sandbox')
    ON CONFLICT(user_id) DO UPDATE SET plan=excluded.plan,plan_until=excluded.plan_until,billing_status='sandbox'`,
    u.id,plan,plan==='free'?null:Math.floor(Date.now()/1000)+30*86400);
  redirect('/planes?ok=sandbox');
}
