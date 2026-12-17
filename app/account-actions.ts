'use server';

import fs from 'node:fs';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { revalidatePath } from 'next/cache';
import { all, db, get, run, tx } from '@/lib/db';
import { audit } from '@/lib/commerce';
import { hasBillingCommitment, paymentInProgress, protectedMember } from '@/lib/admin';
import { retirarFicha } from '@/lib/ficha-usuario.mjs';
import { MAX_PASS, currentUser, endSession, hashPass, knownDevice, requireUser, startSession, verifyPass } from '@/lib/auth';
import { tokenHash } from '@/lib/dbcore.mjs';
import { dataPath } from '@/lib/paths.mjs';
import { prefs } from '@/lib/i18n';
import { baseUrl, mailDealClosed, mailEmailChange, mailKey, mailPasswordChanged, mailReset, startEmail, validEmail } from '@/lib/notify';
import { allow, clientIp, safePath } from '@/lib/safe';
import { REPORT_KINDS, REPORT_REASONS, isAdmin, paidUnderReview, reportTarget, type ReportKind } from '@/lib/moderation';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const upload = (name: string) => dataPath('uploads', name);
const rm = (file: string) => fs.promises.rm(file, { force: true });

/** Cierra los tratos sin terminar de un anuncio o de un usuario dejando constancia en la conversación. Devuelve cuáles. */
function closeDeals(where: string, param: number, code: string, all_ = false) {
  const ids: number[] = [];
  for (const d of all<{ id: number }>(`SELECT id FROM deals WHERE ${where} AND status IN (${all_ ? "'open','accepted','paid','shipped'" : "'open','accepted'"})`, param)) {
    run(`UPDATE deals SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`, d.id);
    run('INSERT INTO messages (deal_id, sender_id, body) VALUES (?, NULL, ?)', d.id, `#${code}|`);
    ids.push(d.id);
  }
  return ids;
}

/** Denuncia de un anuncio, un usuario o un trato. Los anuncios y perfiles los puede denunciar cualquiera, con o sin cuenta. */
export async function report(fd: FormData) {
  const kind = str(fd, 'kind') as ReportKind;
  const id = Number(str(fd, 'target'));
  const user = await currentUser();
  const here = `/denunciar?tipo=${encodeURIComponent(kind)}&id=${id}`;
  const target = REPORT_KINDS.includes(kind) ? reportTarget(kind, id, user?.id) : undefined;
  const reason = str(fd, 'reason');
  const details = str(fd, 'details').slice(0, 2000);
  if (!target || !REPORT_REASONS.includes(reason) || details.length < 10 || fd.get('truth') !== '1') redirect(`${here}&error=1`);
  // Tope sencillo contra el abuso: 10 denuncias abiertas por usuario, 200 anónimas en total.
  const over = user
    ? get<{ n: number }>(`SELECT COUNT(*) n FROM reports WHERE reporter_id = ? AND status = 'open'`, user.id)!.n >= 10
    : !allow(`report:${await clientIp()}`, 5, 86400);
  if (over) redirect(`${here}&error=limite`);
  run(
    'INSERT INTO reports (kind, target_id, reporter_id, about_user_id, listing_id, reason, details, contact) VALUES (?,?,?,?,?,?,?,?)',
    kind, id, user?.id ?? null, target.aboutUserId, target.listingId, reason, details, str(fd, 'contact').slice(0, 120) || null,
  );
  redirect(`/denunciar?ok=1&volver=${encodeURIComponent(safePath(target.back))}`);
}

/** Borra publicaciones de la comunidad con sus comentarios y «me gusta» (dentro de una transacción). Devuelve las que tenían foto. */
function dropPosts(where: string, ...args: (string | number)[]) {
  const ps = all<{ id: number; photo: string | null }>(`SELECT id, photo FROM posts WHERE ${where}`, ...args);
  for (const p of ps) {
    run('DELETE FROM post_comments WHERE post_id = ?', p.id);
    run('DELETE FROM post_likes WHERE post_id = ?', p.id);
    run('DELETE FROM posts WHERE id = ?', p.id);
  }
  return ps.filter((p) => p.photo).map((p) => p.id);
}

/** Decisión de moderación: desestimar, retirar el anuncio o la publicación, limpiar el perfil o suspender la cuenta. Siempre con motivo si se actúa. */
export async function resolveReport(fd: FormData) {
  const user = await requireUser('/admin/denuncias');
  if (!isAdmin(user)) redirect('/');
  const id = Number(str(fd, 'id'));
  const action = str(fd, 'action');
  const note = str(fd, 'note').slice(0, 500);
  const r = get<{ id: number; created_at: string; kind: string; target_id: number; listing_id: number | null; about_user_id: number | null; status: string }>('SELECT * FROM reports WHERE id = ?', id);
  const gone: number[] = [];
  const shut: number[] = [];
  const photos: number[] = [];
  const postPhotos: number[] = [];
  if (!r || r.status !== 'open' || !['dismiss', 'remove', 'removepost', 'removecar', 'clean', 'suspend', 'close'].includes(action)) redirect('/admin/denuncias');
  if (action === 'removepost' && r.kind !== 'post' && r.kind !== 'comment') redirect('/admin/denuncias');
  if (action === 'removecar' && (r.kind !== 'car' || !r.about_user_id)) redirect('/admin/denuncias');
  if (action !== 'dismiss' && note.length < 5) redirect('/admin/denuncias?error=motivo');
  tx(() => {
    if ((action==='suspend' && r.about_user_id && (protectedMember(r.about_user_id) || hasBillingCommitment(r.about_user_id) || paymentInProgress('member',r.about_user_id))) ||
        (action==='remove' && r.listing_id && paymentInProgress('listing',r.listing_id)) ||
        (action==='close' && r.kind==='deal' && paymentInProgress('deal',r.target_id)) ||
        (action==='removecar' && paymentInProgress('car',r.target_id))) redirect('/admin/denuncias?error=protegido');
    if (!get("SELECT 1 FROM reports WHERE id=? AND status='open'",id)) redirect('/admin/denuncias');
    audit(user.id, 'report.'+action, '#'+id, note);
    if (action === 'remove' && r.listing_id) {
      // Retirar es retirar: el texto y la foto dejan de servirse.
      const rr = run(`UPDATE listings SET status = 'removed', removed_reason = ?, photo = NULL WHERE id = ? AND status IN ('active','reserved')`, note, r.listing_id);
      // Un anuncio ya vendido sigue en el historial de precios, pero sin su texto ni su foto.
      const sold = run(`UPDATE listings SET photo = NULL, description = NULL, removed_reason = ? WHERE id = ? AND status = 'sold'`, note, r.listing_id);
      if (rr.changes || sold.changes) gone.push(r.listing_id);
      shut.push(...closeDeals('listing_id = ?', r.listing_id, 'modclosed', true));
    }
    if (action === 'clean' && r.about_user_id) {
      // Perfil limpio: sin texto ni ciudad, colección y listas en privado, y fuera los comentarios que dejó.
      run('DELETE FROM avatars WHERE user_id=?',r.about_user_id);
      run('UPDATE merchants SET shop_name=NULL WHERE user_id=?',r.about_user_id);
      run('UPDATE users SET bio = NULL, location = NULL, public = 0, mod_note = ? WHERE id = ?', note, r.about_user_id);
      for (const g of all<{ id: number }>('SELECT id FROM garage WHERE user_id = ? AND photo IS NOT NULL', r.about_user_id)) photos.push(g.id);
      run('UPDATE garage SET photo = NULL WHERE user_id = ?', r.about_user_id);
      run('UPDATE lists SET public = 0 WHERE user_id = ?', r.about_user_id);
      run('UPDATE ratings SET comment = NULL WHERE from_id = ?', r.about_user_id);
      // Y lo que publicó en la comunidad: publicaciones (con sus comentarios y fotos) y comentarios.
      postPhotos.push(...dropPosts('user_id = ?', r.about_user_id));
      run('DELETE FROM post_comments WHERE user_id = ?', r.about_user_id);
    }
    // Solo si sigue siendo del autor denunciado: los ids se pueden reutilizar tras un borrado y no debe caer lo de otra persona.
    if (action === 'removepost' && r.kind === 'post' && r.about_user_id) postPhotos.push(...dropPosts('id = ? AND user_id = ?', r.target_id, r.about_user_id));
    if (action === 'removepost' && r.kind === 'comment' && r.about_user_id) run('DELETE FROM post_comments WHERE id = ? AND user_id = ?', r.target_id, r.about_user_id);
    // Ficha de catálogo aportada por un coleccionista: igual, solo si sigue siendo suya (lib/ficha-usuario.mjs).
    if (action === 'removecar' && r.kind === 'car' && r.about_user_id) photos.push(...retirarFicha(db, r.target_id, r.about_user_id).fotos);
    if (action === 'suspend' && r.about_user_id) {
      run('UPDATE users SET suspended = 1, suspended_reason = ? WHERE id = ?', note, r.about_user_id);
      run('DELETE FROM sessions WHERE user_id = ?', r.about_user_id);
      for (const l of all<{ id: number }>(`SELECT id FROM listings WHERE seller_id = ? AND status IN ('active','reserved')`, r.about_user_id)) gone.push(l.id);
      run(`UPDATE listings SET status = 'removed', removed_reason = ?, photo = NULL WHERE seller_id = ? AND status IN ('active','reserved')`, note, r.about_user_id);
      // Se cierran todos sus tratos sin terminar, también los pagados o enviados, para no dejar a nadie atascado.
      shut.push(...closeDeals('seller_id = ?', r.about_user_id, 'modclosed', true), ...closeDeals('buyer_id = ?', r.about_user_id, 'modclosed', true));
      run(`UPDATE listings SET status = 'active' WHERE status = 'reserved' AND id NOT IN (SELECT listing_id FROM deals WHERE status IN ('accepted','paid','shipped'))`);
    }
    if (action === 'close' && r.kind === 'deal') {
      // Cierre de un trato atascado (la otra parte no responde): se cancela y el anuncio vuelve a estar disponible.
      shut.push(...closeDeals('id = ?', r.target_id, 'modclosed', true));
      run(`UPDATE listings SET status = 'active' WHERE status = 'reserved' AND id NOT IN (SELECT listing_id FROM deals WHERE status IN ('accepted','paid','shipped'))`);
    }
    run(`UPDATE reports SET status = ?, action = ?, resolution = ?, resolved_at = datetime('now'), resolved_by = ? WHERE id = ?`,
      action === 'dismiss' ? 'dismissed' : 'actioned', action, note || null, user.id, r.id);
    // Un trato que sigue adelante recupera el tiempo que estuvo en pausa por la denuncia, ni más ni menos.
    if (r.kind === 'deal' && !get(`SELECT 1 FROM reports WHERE kind = 'deal' AND target_id = ? AND status = 'open'`, r.target_id)) {
      run(`UPDATE deals SET step_at = datetime(COALESCE(step_at, updated_at), '+' || (strftime('%s', 'now') - strftime('%s', MAX(?, COALESCE(step_at, updated_at)))) || ' seconds')
           WHERE id = ? AND status IN ('open','accepted','paid','shipped')`, r.created_at, r.target_id);
    }
    // Las demás denuncias abiertas sobre lo mismo quedan resueltas con la misma decisión.
    if (action === 'remove' && r.listing_id) run(`UPDATE reports SET status = 'actioned', action = 'remove', resolution = ?, resolved_at = datetime('now'), resolved_by = ? WHERE status = 'open' AND listing_id = ?`, note, user.id, r.listing_id);
    if (action === 'removepost' || action === 'removecar') run(`UPDATE reports SET status = 'actioned', action = ?, resolution = ?, resolved_at = datetime('now'), resolved_by = ? WHERE status = 'open' AND kind = ? AND target_id = ? AND about_user_id IS ?`, action, note, user.id, r.kind, r.target_id, r.about_user_id);
    if (action === 'suspend' && r.about_user_id) run(`UPDATE reports SET status = 'actioned', action = 'suspend', resolution = ?, resolved_at = datetime('now'), resolved_by = ? WHERE status = 'open' AND about_user_id = ?`, note, user.id, r.about_user_id);
  });
  for (const lid of gone) await rm(upload(`anuncio-${lid}.webp`));
  for (const g of photos) await rm(upload(`${g}.webp`));
  for (const p of postPhotos) await rm(upload(`post-${p}.webp`));
  if (postPhotos.length || action === 'removepost' || action === 'clean') revalidatePath('/novedades');
  if (action === 'removecar') { revalidatePath('/descubrir'); revalidatePath('/garaje'); }
  after(async () => { for (const id of shut) await mailDealClosed(id); });
  revalidatePath('/mercado');
  redirect('/admin/denuncias?ok=1');
}

/** Levanta una suspensión (por ejemplo, tras revisar una reclamación del usuario). Los anuncios retirados no vuelven solos. */
export async function unsuspend(fd: FormData) {
  const user = await requireUser('/admin/denuncias');
  if (!isAdmin(user)) redirect('/');
  const id=Number(str(fd,'user'));
  tx(()=>{
    if (run('UPDATE users SET suspended=0, suspended_reason=NULL WHERE id=? AND suspended=1',id).changes)
      audit(user.id,'member.restore','#'+id,'');
  });
  redirect('/admin/denuncias?ver=cerradas&ok=1');
}

/**
 * Borra la cuenta: desaparecen garaje, deseos, fotos, anuncios activos y datos del perfil. Las ventas cerradas,
 * los mensajes de sus tratos y las valoraciones que dio se conservan atribuidos a un usuario eliminado.
 */
export async function deleteAccount(fd: FormData) {
  const user = await requireUser('/cuenta');
  const row = get<{ pass_hash: string }>('SELECT pass_hash FROM users WHERE id = ?', user.id)!;
  if (!allow(`pw:${user.id}`, 10, 900) || !verifyPass(str(fd, 'password'), row.pass_hash)) redirect('/cuenta?error=pass');
  if (get(`SELECT 1 FROM deals WHERE (seller_id = ? OR buyer_id = ?) AND status IN ('accepted','paid','shipped')`, user.id, user.id)) redirect('/cuenta?error=tratos');
  // Con un trato pagado en revisión no se puede borrar: se perdería el rastro que necesitan el comprador y el moderador.
  if (paidUnderReview(user.id)) redirect('/cuenta?error=revision');
  const garage = all<{ id: number }>('SELECT id FROM garage WHERE user_id = ?', user.id);
  const mineL = all<{ id: number }>('SELECT id FROM listings WHERE seller_id = ?', user.id);
  const gone = `eliminado_${user.id}`;
  let minePosts: number[] = [];
  tx(() => {
    if (hasBillingCommitment(user.id))
      redirect('/cuenta?error='+encodeURIComponent('Finaliza tu suscripción o espera a que caduque la sesión de Stripe antes de borrar la cuenta.'));
    if (paymentInProgress('member',user.id)) redirect('/cuenta?error=revision');
    run('DELETE FROM avatars WHERE user_id=?',user.id);
    run('DELETE FROM merchants WHERE user_id=?',user.id);
    closeDeals('seller_id = ?', user.id, 'gone');
    for (const l of all<{ id: number }>(`SELECT id FROM listings WHERE seller_id = ? AND status = 'active'`, user.id)) closeDeals('listing_id = ?', l.id, 'gone');
    closeDeals('buyer_id = ?', user.id, 'gone');
    // El nombre antiguo no debe quedar en los avisos del sistema de sus conversaciones.
    // Solo los avisos cuyo usuario es exactamente este (no «ana» dentro de «anabel»).
    run(`UPDATE messages SET body = substr(body, 1, instr(body, '|')) || ? WHERE sender_id IS NULL AND substr(body, instr(body, '|') + 1) = ?
         AND deal_id IN (SELECT id FROM deals WHERE seller_id = ? OR buyer_id = ?)`, gone, user.username, user.id, user.id);
    // Los anuncios retirados por moderación conservan su estado; el resto de los no vendidos se cancela.
    run(`UPDATE listings SET status = 'cancelled' WHERE seller_id = ? AND status NOT IN ('sold','removed')`, user.id);
    run('UPDATE listings SET garage_id = NULL, description = NULL, photo = NULL WHERE seller_id = ?', user.id);
    run('DELETE FROM garage WHERE user_id = ?', user.id);
    run('DELETE FROM wishlist WHERE user_id = ?', user.id);
    // Su carrito y los apartados de otros sobre sus anuncios (cancelados arriba).
    run('DELETE FROM cart_items WHERE user_id = ? OR listing_id IN (SELECT id FROM listings WHERE seller_id = ?)', user.id, user.id);
    run('DELETE FROM list_items WHERE list_id IN (SELECT id FROM lists WHERE user_id = ?)', user.id);
    run('DELETE FROM lists WHERE user_id = ?', user.id);
    run('DELETE FROM follows WHERE follower_id = ? OR followed_id = ?', user.id, user.id);
    // Comunidad: sus publicaciones (con los comentarios y «me gusta» que recibieron), sus comentarios y sus «me gusta».
    minePosts = dropPosts('user_id = ?', user.id);
    run('DELETE FROM post_comments WHERE user_id = ?', user.id);
    run('DELETE FROM post_likes WHERE user_id = ?', user.id);
    run('UPDATE suggestions SET user_id = NULL WHERE user_id = ?', user.id);
    run('DELETE FROM sessions WHERE user_id = ?', user.id);
    run('DELETE FROM resets WHERE user_id = ?', user.id);
    run('DELETE FROM devices WHERE user_id = ?', user.id);
    // Teléfonos de los avisos (push_devices). scan_usage solo guarda contadores por «u:<id>», sin foto ni dato personal: no se toca.
    run('DELETE FROM push_devices WHERE user_id = ?', user.id);
    run('DELETE FROM blocks WHERE user_id = ? OR blocked_id = ?', user.id, user.id);
    run('UPDATE reports SET contact = NULL WHERE reporter_id = ?', user.id);
    run(`UPDATE users SET username = ?, pass_hash = 'x', location = NULL, bio = NULL, public = 0, email = NULL, email_pending = NULL, email_token = NULL, unsub_token = NULL, deleted_at = datetime('now') WHERE id = ?`, gone, user.id);
  });
  for (const g of garage) {
    await rm(upload(`${g.id}.webp`));
    for (const f of [`jobs/${g.id}.webp`, `sources/${g.id}.webp`, `models/${g.id}.glb`, `models/${g.id}.error`]) await rm(dataPath('3d', f));
  }
  for (const l of mineL) await rm(upload(`anuncio-${l.id}.webp`));
  for (const p of minePosts) await rm(upload(`post-${p}.webp`));
  await endSession();
  redirect('/?ok=cuenta');
}

// ---------- contraseña ----------

/** Comprueba la contraseña del usuario que ya está dentro, con tope de intentos. */
function checkPass(userId: number, password: string) {
  const row = get<{ pass_hash: string }>('SELECT pass_hash FROM users WHERE id = ?', userId);
  return !!row && allow(`pw:${userId}`, 10, 900) && verifyPass(password, row.pass_hash);
}

/**
 * Guarda una contraseña nueva y echa a cualquiera que estuviera dentro: cierra las sesiones y anula los enlaces de
 * recuperación y el cambio de correo sin confirmar (si no, quien robó la clave podría quedarse la cuenta después).
 */
function setPass(userId: number, password: string) {
  run('UPDATE users SET pass_hash = ?, email_pending = NULL, email_token = NULL WHERE id = ?', hashPass(password), userId);
  run('DELETE FROM devices WHERE user_id = ?', userId);
  run('DELETE FROM resets WHERE user_id = ?', userId);
  run('DELETE FROM sessions WHERE user_id = ?', userId);
}

export async function changePassword(fd: FormData) {
  const user = await requireUser('/cuenta');
  const next = str(fd, 'new');
  if (next.length < 8 || next.length > MAX_PASS) redirect('/cuenta?clave=corta#clave');
  if (!checkPass(user.id, str(fd, 'password'))) redirect('/cuenta?clave=mal#clave');
  tx(() => setPass(user.id, next));
  await startSession(user.id);
  const base = await baseUrl();
  after(() => mailPasswordChanged(user.id, base));
  redirect('/cuenta?clave=ok#clave');
}

/**
 * Pide un enlace para cambiar la contraseña, por usuario o por correo. La respuesta es siempre la misma, exista
 * o no la cuenta, y el trabajo se hace después de responder para que el tiempo tampoco lo delate.
 */
export async function requestReset(fd: FormData) {
  const who = str(fd, 'who').toLowerCase().slice(0, 120);
  if (!who) redirect('/recuperar');
  const ip = await clientIp();
  if (!allow(`reset:${ip}`, 6, 3600)) redirect('/recuperar?estado=limite');
  const base = await baseUrl();
  after(async () => {
    // Un mismo correo puede estar en varias cuentas: se manda un enlace para cada una, en un solo mensaje por cuenta.
    const users = all<{ id: number; email: string }>(
      `SELECT id, email FROM users WHERE (username = ? OR email = ?) AND email IS NOT NULL AND deleted_at IS NULL LIMIT 5`, who, who);
    for (const u of users) {
      // El tope estricto es por cuenta y dirección: pedir enlaces con el nombre de otro no le deja a él sin el suyo.
      if (!allow(`reset:${u.id}:${ip}`, 3, 3600) || !allow(`resetd:${u.id}:${ip}`, 5, 86400)) continue;
      if (await knownDevice(u.id) || allow(`resetday:${u.id}`, 20, 86400)) await mailReset(u.id, base);
    }
  });
  redirect('/recuperar?estado=enviado');
}

/** Cambia la contraseña con el enlace del correo: vale una hora y una sola vez. */
export async function resetPassword(fd: FormData) {
  const token = str(fd, 't');
  const pass = str(fd, 'new');
  if (!/^[0-9a-f]{48}$/.test(token)) redirect('/recuperar?estado=caducado');
  if (pass.length < 8 || pass.length > MAX_PASS) redirect(`/recuperar?t=${token}&estado=corta`);
  const userId = tx(() => {
    const row = get<{ user_id: number }>(
      `SELECT r.user_id FROM resets r JOIN users u ON u.id = r.user_id WHERE r.token_hash = ? AND r.created_at > datetime('now', '-1 hour') AND u.deleted_at IS NULL`, tokenHash(token));
    if (row) setPass(row.user_id, pass);
    return row?.user_id;
  });
  if (!userId) redirect('/recuperar?estado=caducado');
  const base = await baseUrl();
  after(() => mailPasswordChanged(userId, base));
  // Entra directamente: si alguien está fallando a propósito con su nombre, el tope de acceso no le deja fuera.
  if (get('SELECT 1 FROM users WHERE id = ? AND suspended = 1', userId)) redirect('/login?clave=1');
  await startSession(userId);
  redirect('/cuenta?clave=ok#clave');
}

// ---------- avisos por correo ----------

/** Guarda un correo pendiente de confirmar y envía el enlace de verificación. */
export async function setEmail(fd: FormData) {
  const user = await requireUser('/cuenta');
  const email = str(fd, 'email').toLowerCase();
  if (!validEmail(email)) redirect('/cuenta?correo=mal#avisos');
  // El correo permite cambiar la contraseña: quien encuentre la sesión abierta no debe poder poner el suyo.
  if (!checkPass(user.id, str(fd, 'password'))) redirect('/cuenta?correo=pass#avisos');
  // Como mucho un correo de confirmación por minuto.
  if (get(`SELECT 1 FROM users WHERE id = ? AND email_sent_at > datetime('now', '-60 seconds')`, user.id) || !allow(`mail:${await clientIp()}`, 6, 3600) || !allow(mailKey(email), 3, 86400)) redirect('/cuenta?correo=espera#avisos');
  const { locale } = await prefs();
  const base = await baseUrl();
  await startEmail(user.id, email, locale, base);
  const old = get<{ email: string | null }>('SELECT email FROM users WHERE id = ?', user.id)?.email;
  if (old && old !== email) after(() => mailEmailChange(user.id, old, base));
  redirect('/cuenta?correo=enviado#avisos');
}

export async function setNotify(fd: FormData) {
  const user = await requireUser('/cuenta');
  run('UPDATE users SET notify_wish = ?, notify_msgs = ? WHERE id = ?', fd.get('wish') === '1' ? 1 : 0, fd.get('msgs') === '1' ? 1 : 0, user.id);
  redirect('/cuenta?correo=guardado#avisos');
}

/** Cómo vende: como particular (por defecto) o como tienda, es decir, vendedor profesional. Lo marca cada uno. */
export async function setSellerType(fd: FormData) {
  const user = await requireUser('/cuenta');
  run('UPDATE users SET seller_type = ? WHERE id = ?', fd.get('seller_type') === 'tienda' ? 'tienda' : 'particular', user.id);
  revalidatePath('/');
  redirect('/cuenta?vende=ok#vendo');
}

export async function removeEmail(fd: FormData) {
  const user = await requireUser('/cuenta');
  if (!checkPass(user.id, str(fd, 'password'))) redirect('/cuenta?correo=pass#avisos');
  const old = get<{ email: string | null }>('SELECT email FROM users WHERE id = ?', user.id)?.email;
  const base = await baseUrl();
  if (old) after(() => mailEmailChange(user.id, old, base));
  run('UPDATE users SET email = NULL, email_pending = NULL, email_token = NULL WHERE id = ?', user.id);
  run('DELETE FROM resets WHERE user_id = ?', user.id);
  redirect('/cuenta?correo=quitado#avisos');
}

/** Baja desde el enlace de un correo: apaga los dos avisos sin necesidad de entrar en la cuenta. */
export async function unsubscribe(fd: FormData) {
  const token = str(fd, 't');
  if (/^[0-9a-f]{48}$/.test(token)) run('UPDATE users SET notify_wish = 0, notify_msgs = 0 WHERE unsub_token = ?', token);
  redirect('/avisos/baja?ok=1');
}

/** Confirma el correo pendiente. El enlace caduca a las 48 horas. */
export async function confirmEmail(fd: FormData) {
  const token = str(fd, 't');
  const u = /^[0-9a-f]{48}$/.test(token)
    ? get<{ id: number; email: string | null; email_pending: string }>(`SELECT id, email, email_pending FROM users WHERE email_token = ? AND email_pending IS NOT NULL AND deleted_at IS NULL AND email_sent_at > datetime('now', '-2 days')`, token)
    : undefined;
  if (!u) redirect('/cuenta/verificar?estado=caducado');
  run('UPDATE users SET email = email_pending, email_pending = NULL, email_token = NULL WHERE id = ?', u.id);
  run('DELETE FROM resets WHERE user_id = ?', u.id);
  const old = u.email;
  const base = await baseUrl();
  if (old && old !== u.email_pending) after(() => mailEmailChange(u.id, old, base));
  redirect('/cuenta/verificar?estado=ok');
}
