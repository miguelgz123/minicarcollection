'use server';

import { randomUUID } from 'node:crypto';
import { fitsBlister } from '@/lib/blister.mjs';
import { TRIO } from '@/lib/site';
import { readPhoto, sniff } from '@/lib/photo.mjs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { all, db, get, run, tx } from '@/lib/db';
import { audit } from '@/lib/commerce';
import { parseCents } from '@/lib/fees.mjs';
import { rates } from '@/lib/orders.mjs';
import { declineOpen } from '@/lib/dealcore.mjs';
import { hasBillingCommitment, paymentInProgress, protectedMember, requireAdmin } from '@/lib/admin';

const field=(f:FormData,key:string)=>String(f.get(key)??'').trim();
const fail=(tab:string,reason:string):never=>redirect('/admin?ver='+tab+'&error='+encodeURIComponent(reason));

export async function setTariff(fd:FormData){
  const admin=await requireAdmin();
  const values=['buyer','free','premium','shop'].map(k=>parseCents(field(fd,k))??-1);
  const [buyer,free,premium,shop]=values;
  const note=field(fd,'note').slice(0,500);
  if (note.length<5 || values.some(v=>v<0 || v>2000) || free<premium || premium<shop ||
    buyer+free>3000 || buyer+shop<1 || field(fd,'confirm')!=='1')
    fail('tarifas','Revisa los porcentajes, el motivo y la confirmación.');
  tx(()=>{
    const previous=rates(db);
    if (previous.id!==Number(field(fd,'version'))) fail('tarifas','Otro administrador ha actualizado las tarifas. Revisa la versión actual.');
    if (previous.buyer===buyer && previous.free===free && previous.premium===premium && previous.shop===shop)
      fail('tarifas','No has cambiado ningún porcentaje.');
    const result=run('INSERT INTO tariffs (buyer,free,premium,shop) VALUES (?,?,?,?)',...values);
    audit(admin.id,'tariff.create','#'+result.lastInsertRowid,note);
  });
  revalidatePath('/planes');
  redirect('/admin?ver=tarifas&ok=1');
}

export async function manageMember(fd:FormData){
  const admin=await requireAdmin();
  const id=Number(field(fd,'id'));
  const action=field(fd,'action');
  const reason=field(fd,'note').slice(0,500);
  if (reason.length<5 || !['suspend','restore'].includes(action)) fail('usuarios','Indica el motivo de la decisión.');
  tx(()=>{
    if (id===admin.id || protectedMember(id)) fail('usuarios','Esta cuenta está protegida.');
    const suspend=action==='suspend';
    if (suspend && hasBillingCommitment(id))
      fail('usuarios','Revisa y resuelve la suscripción en Stripe antes de suspender esta cuenta.');
    if (suspend && (paymentInProgress('member',id) || get(`SELECT 1 FROM deals WHERE (seller_id=? OR buyer_id=?)
      AND status IN ('accepted','paid','shipped')`,id,id))) fail('usuarios','Revisa los tratos en curso en Moderación antes de suspender.');
    const result=run('UPDATE users SET suspended=?,suspended_reason=? WHERE id=? AND suspended=?',suspend?1:0,suspend?reason:null,id,suspend?0:1);
    if (!result.changes) fail('usuarios','La cuenta ya ha cambiado de estado.');
    if (suspend) {
      run('DELETE FROM sessions WHERE user_id=?',id);
      for (const row of all<{id:number}>("SELECT id FROM listings WHERE seller_id=? AND status='active'",id))
        declineOpen(db,row.id,'modclosed');
      run("UPDATE listings SET status='removed',removed_reason=? WHERE seller_id=? AND status='active'",reason,id);
      run(`INSERT INTO messages(deal_id,sender_id,body) SELECT id,NULL,'#modclosed|' FROM deals WHERE buyer_id=? AND status='open'`,id);
      run("UPDATE deals SET status='cancelled',updated_at=CURRENT_TIMESTAMP WHERE buyer_id=? AND status='open'",id);
    }
    audit(admin.id,'member.'+action,'#'+id,reason);
  });
  revalidatePath('/mercado');
  redirect('/admin?ver=usuarios&ok=1');
}

export async function removeOffer(fd:FormData){
  const admin=await requireAdmin();
  const id=Number(field(fd,'id'));
  const note=field(fd,'note').slice(0,500);
  if (note.length<5) fail('anuncios','Indica el motivo de la decisión.');
  tx(()=>{
    if (paymentInProgress('listing',id) || !run(`UPDATE listings SET status='removed',removed_reason=?
          WHERE id=? AND status='active'`,note,id).changes) fail('anuncios','Solo puedes retirar anuncios activos sin una reserva.');
    declineOpen(db,id,'modclosed');
    audit(admin.id,'listing.remove','#'+id,note);
  });
  revalidatePath('/mercado');
  redirect('/admin?ver=anuncios&ok=1');
}


export async function saveCover(fd:FormData) {
  const admin=await requireAdmin();
  const card=TRIO.find(x=>x.ref===field(fd,'code'));
  if (!card || field(fd,'rights')!=='1') return fail('portada','Confirma la referencia y el permiso para usar la foto.');
  const remove=field(fd,'remove')==='1';
  const image=remove?null:await readPhoto(fd.get('photo'));
  const dimensions=image && sniff(image);
  if (!remove && (!dimensions || !fitsBlister(dimensions.w,dimensions.h,card.h)))
    return fail('portada','Comprueba el tamaño y el formato de la foto original. El cartón debe verse entero y de frente.');
  tx(()=>{
    const current=get<{version:string}>('SELECT version FROM cover_images WHERE code=?',card.ref);
    if((current?.version??'')!==field(fd,'version')) fail('portada','La imagen ha cambiado. Revisa la versión actual.');
    if(image) {
      db.prepare('INSERT OR REPLACE INTO cover_images(code,image,version,owner) VALUES(?,?,?,?)')
        .run(card.ref,image,randomUUID(),admin.id);
    } else {
      run('DELETE FROM cover_images WHERE code=?',card.ref);
    }
    audit(admin.id,image?'cover.save':'cover.remove',card.ref,card.id);
  });
  revalidatePath('/');
  revalidatePath('/coche/'+card.id);
  redirect('/admin?ver=portada&ok=1');
}
