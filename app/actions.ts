'use server';

import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { baseUrl, mailKey, notifyDeal, notifyWish, startEmail, validEmail } from '@/lib/notify';
import { pushDeal } from '@/lib/push';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { CUR_COOKIE, LANG_COOKIE, isCurrency, isLocale, prefs } from '@/lib/i18n';
import { all, db, get, run, tx } from '@/lib/db';
import { commerceFor, orderFor, paused } from '@/lib/commerce';
import { cartBlock } from '@/lib/carrito.mjs';
import { groupOrders, paymentMode, paidOrder } from '@/lib/orders.mjs';
import { CARD_GRADES, parseCents, PLANS, splitGross } from '@/lib/fees.mjs';
import { NOSHIP_DAYS, RATE_DAYS, closePaid, completeDeal, declineOpen as declineIn, setStatus } from '@/lib/dealcore.mjs';
import { dataPath } from '@/lib/paths.mjs';
import { readPhoto } from '@/lib/photo.mjs';
import { isBlocked } from '@/lib/social';
import { chatOpen } from '@/lib/deals';
import { MAX_PASS, currentUser, endSession, hashPass, knownDevice, requireUser, startSession, verifyPass } from '@/lib/auth';
import { CONDITIONS, PACKAGINGS, carUrl } from '@/lib/format';
import { allow, clientIp, safePath } from '@/lib/safe';
import crypto from 'node:crypto';
import fs from 'node:fs';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const safeNext = (n: string) => safePath(n, '/garaje');
const RESERVED = /^(eliminado_|admin|moderad|soporte|support|minicar|mini_car|demo$)/;
const declineOpen = (listingId: number, code: string) => declineIn(db, listingId, code);
/** Topes del garaje: de sobra para un coleccionista, imposible llenar el servidor a base de altas. */
const MAX_GARAGE = 5000;
const canAdd = (userId: number) => get<{ n: number }>('SELECT COUNT(*) n FROM garage WHERE user_id = ?', userId)!.n < MAX_GARAGE && allow(`garage:${userId}`, 600, 3600);
const dropPhoto = async (name: string) => (await import('node:fs')).promises.rm(dataPath('uploads', name), { force: true });
const money = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
};
const oneOf = (v: string, list: string[]) => (list.includes(v) ? v : list[0]);

export async function register(fd: FormData) {
  const username = str(fd, 'username').toLowerCase();
  const password = str(fd, 'password');
  const location = str(fd, 'location').slice(0, 60) || null;
  const interest = str(fd, 'interest');
  const firstPage = interest === 'buyer' ? '/mercado' : ['seller', 'tienda'].includes(interest) ? '/cuenta#vendedor' : '/garaje';
  const next = safePath(str(fd, 'next'), '');
  const fail = (m: string) => redirect(`/registro?error=${encodeURIComponent(m)}&next=${encodeURIComponent(next)}`);
  if (!/^[a-z0-9_]{3,20}$/.test(username)) fail('El usuario debe tener de 3 a 20 letras, números o _');
  if (password.length < 8 || password.length > MAX_PASS) fail('La contraseña debe tener entre 8 y 200 caracteres');
  const email = str(fd, 'email').toLowerCase();
  if (email && !validEmail(email)) fail('Ese correo no parece válido.');
  if (fd.get('terms') !== '1') fail('Debes confirmar tu edad y aceptar las condiciones');
  if (RESERVED.test(username) || get('SELECT 1 FROM users WHERE username = ?', username)) fail('Ese usuario ya existe');
  if (!allow(`reg:${await clientIp()}`, 5, 3600)) fail('Demasiados intentos. Espera un rato y vuelve a probar.');
  const r = run(`INSERT INTO users (username, pass_hash, location, terms_at, seller_type) VALUES (?,?,?, datetime('now'),?)`,
    username, hashPass(password), location, interest === 'tienda' ? 'tienda' : 'particular');
  await startSession(Number(r.lastInsertRowid));
  // Correo opcional: se confirma con un enlace y sirve para recuperar la contraseña. Que falle no impide el alta.
  if (email) {
    const { locale } = await prefs();
    const base = await baseUrl();
    if (allow(`mail:${await clientIp()}`, 6, 3600) && allow(mailKey(email), 3, 86400)) after(() => startEmail(Number(r.lastInsertRowid), email, locale, base));
  }
  redirect(next || firstPage);
}

export async function login(fd: FormData) {
  const username = str(fd, 'username').toLowerCase();
  const next = safeNext(str(fd, 'next'));
  const wrong = () => redirect(`/login?error=${encodeURIComponent('Usuario o contraseña incorrectos')}&next=${encodeURIComponent(next)}`);
  // Un nombre imposible no cuenta: se podría usar para gastar los intentos de otro.
  if (!/^[a-z0-9_]{3,20}$/.test(username)) wrong();
  // El tope estricto es por usuario y dirección. El general por usuario no afecta a un navegador desde el que ya
  // entró: así nadie puede dejarlo fuera fallando a propósito con su nombre.
  const ip = await clientIp();
  const owner = get<{ id: number }>('SELECT id FROM users WHERE username = ?', username);
  const known = !!owner && await knownDevice(owner.id);
  if (!allow(`loginip:${ip}`, 40, 900) || !allow(`login:${username}:${ip}`, 10, 900) || (!known && !allow(`login:${username}`, 100, 900))) {
    redirect(`/login?error=${encodeURIComponent('Demasiados intentos. Espera un rato y vuelve a probar.')}&next=${encodeURIComponent(next)}`);
  }
  const u = get<{ id: number; pass_hash: string; suspended: number }>('SELECT id, pass_hash, suspended FROM users WHERE username = ? AND deleted_at IS NULL', username);
  if (!u || !verifyPass(str(fd, 'password'), u.pass_hash)) {
    redirect(`/login?error=${encodeURIComponent('Usuario o contraseña incorrectos')}&next=${encodeURIComponent(next)}`);
  }
  // La cuenta suspendida no entra; la pantalla de acceso le explica el motivo y cómo reclamar.
  if (u.suspended) {
    // Solo quien ha puesto bien la contraseña ve el motivo: se pasa en una cookie breve, no en la dirección.
    const tok = crypto.randomBytes(24).toString('hex');
    run('UPDATE users SET susp_token = ? WHERE id = ?', tok, u.id);
    (await cookies()).set('susp', tok, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/login', maxAge: 300 });
    redirect('/login?suspendida=1');
  }
  await startSession(u.id);
  redirect(next);
}

export async function logout() {
  await endSession();
  redirect('/');
}

export async function addToGarage(fd: FormData) {
  const carId = str(fd, 'car_id');
  const user = await requireUser(carUrl(carId));
  if (!get('SELECT 1 FROM cars WHERE id = ?', carId)) redirect('/descubrir');
  const qty = Math.min(99, Math.max(1, parseInt(str(fd, 'qty') || '1', 10) || 1));
  if (!canAdd(user.id)) redirect(`/vender?error=${encodeURIComponent('Has llegado al límite del garaje. Espera un rato y vuelve a probar.')}`);
  run(
    'INSERT INTO garage (user_id, car_id, condition, packaging, qty, paid, note) VALUES (?,?,?,?,?,?,?)',
    user.id, carId, oneOf(str(fd, 'condition'), CONDITIONS), oneOf(str(fd, 'packaging'), PACKAGINGS),
    qty, money(str(fd, 'paid')), str(fd, 'note').slice(0, 200) || null,
  );
  run('DELETE FROM wishlist WHERE user_id = ? AND car_id = ?', user.id, carId);
  revalidatePath('/garaje');
  redirect(carUrl(carId) + '?ok=add');
}

export async function removeFromGarage(fd: FormData) {
  const user = await requireUser();
  const gid = Number(str(fd, 'gid'));
  // Con un trato en marcha por este coche no se puede quitar: primero hay que terminarlo o cancelarlo.
  if (get(`SELECT 1 FROM listings WHERE garage_id = ? AND seller_id = ? AND status = 'reserved'`, gid, user.id)) redirect(`/garaje/${gid}?error=${encodeURIComponent('Este coche tiene un trato en curso. Termínalo o cancélalo antes de quitarlo.')}`);
  const pulled: number[] = [];
  const done = tx(() => {
    const row = get('SELECT 1 FROM garage WHERE id = ? AND user_id = ?', gid, user.id);
    if (!row) return false;
    for (const l of all<{ id: number }>(`SELECT id FROM listings WHERE garage_id = ? AND status = 'active'`, gid)) {
      run(`UPDATE listings SET status = 'cancelled', photo = NULL WHERE id = ?`, l.id);
      pulled.push(l.id);
      declineOpen(l.id, 'withdrawn');
    }
    // Ningún anuncio debe seguir apuntando a una fila que ya no existe (su número se puede reutilizar).
    run('UPDATE listings SET garage_id = NULL WHERE garage_id = ?', gid);
    run('DELETE FROM garage WHERE id = ?', gid);
    return true;
  });
  if (!done) redirect('/garaje');
  for (const id of pulled) await dropPhoto(`anuncio-${id}.webp`);
  await (await import('node:fs')).promises.rm(dataPath('uploads', `${gid}.webp`), { force: true });
  for (const f of [`jobs/${gid}.webp`, `models/${gid}.glb`, `models/${gid}.error`]) {
    await (await import('node:fs')).promises.rm(dataPath('3d', f), { force: true });
  }
  revalidatePath('/garaje');
  redirect('/garaje?ok=del');
}

export async function createListing(fd: FormData) {
  const user = await requireUser('/vender');
  const id = Number(str(fd,'edit'));
  const file = fd.get('photo');
  const upload = file instanceof Blob && file.size > 0;
  const photo = upload ? await readPhoto(file) : null;
  const cents = parseCents(str(fd,'price'));
  const shipping = parseCents(str(fd,'shipping') || '0');
  const gid = Number(str(fd,'gid')) || null;
  const car = str(fd,'car_id');
  const path = id ? 'editar='+id : gid ? 'garaje='+gid : 'coche='+encodeURIComponent(car);
  const fail = (why:string):never => redirect('/vender?'+path+'&error='+encodeURIComponent(why));
  if (upload && !photo) return fail('No hemos podido preparar esa foto. Prueba con otra imagen.');
  if (cents === null || cents < 100 || shipping === null || shipping > 100000 || cents+shipping > 99999999)
    return fail('El precio mínimo es 1 €. Revisa el precio y el envío.');
  if (!allow('list:'+user.id,60,3600)) return fail('Has llegado al límite de anuncios. Retira alguno o espera un rato.');
  if (photo) await fs.promises.mkdir(dataPath('uploads'),{recursive:true});

  const listingId=tx(()=>{
    const {m,mode,tariff,ready,plan}=commerceFor(user.id);
    if (!ready) return fail('Configura tu cuenta de cobro antes de publicar.');
    if (str(fd,'fees')!=='1' || Number(fd.get('tariff'))!==tariff.id || str(fd,'plan')!==plan)
      return fail('Revisa el cálculo y acepta las comisiones vigentes.');
    const domestic = str(fd,'domestic');
    if (domestic && domestic!==m?.country) return fail('Revisa tu país de envío.');
    const {base}=splitGross(cents,tariff,plan);
    const packaging=oneOf(str(fd,'packaging'),PACKAGINGS);
    const card=packaging==='Suelto'?CARD_GRADES[0]:str(fd,'card_condition');
    if (packaging==='Blíster' && !CARD_GRADES.slice(1).includes(card)) return fail('Elige el estado del cartón');
    const values=[
      cents/100,oneOf(str(fd,'condition'),CONDITIONS),packaging,
      str(fd,'description').slice(0,600)||null,fd.get('lot')==='1'?1:0,
      base,tariff.id,shipping,domestic||null,card,
    ];
    let lid=id;
    if (id) {
      const current=get<{photo:string|null;revision:number}>(
        "SELECT photo,revision FROM listings WHERE id=? AND status='active' AND seller_id=?",id,user.id);
      if (!current) redirect('/ventas');
      if (current.revision!==Number(fd.get('revision'))) return fail('El anuncio ha cambiado. Revisa los datos antes de guardar.');
      if (get("SELECT 1 FROM deals WHERE listing_id=? AND status IN ('open','accepted','paid','shipped')",id))
        return fail('Hay un trato abierto. Resuélvelo antes de editar.');
      if (mode!=='sandbox' && !photo && !current.photo) return fail('Sube una foto real del artículo antes de publicar.');
      run(`UPDATE listings SET price=?,condition=?,packaging=?,description=?,is_lot=?,base_cents=?,
        tariff_id=?,shipping=?,domestic=?,card_condition=?,revision=revision+1 WHERE id=?`,...values,lid);
    } else {
      if (mode!=='sandbox' && !photo) return fail('Sube una foto real del artículo antes de publicar.');
      let carId=car;
      if (gid) {
        const g=get<{car_id:string}>('SELECT car_id FROM garage WHERE id=? AND user_id=?',gid,user.id);
        if (!g) redirect('/vender');
        if (get("SELECT 1 FROM listings WHERE garage_id=? AND status IN ('active','reserved')",gid)) redirect('/ventas?ok=dup');
        carId=g.car_id;
      }
      if (!get('SELECT 1 FROM cars WHERE id=?',carId)) redirect('/vender');
      const count=get<{n:number}>("SELECT COUNT(*) n FROM listings WHERE seller_id=? AND status IN ('active','reserved')",user.id)!.n;
      if (count>=PLANS[plan].listings) return fail('Has llegado al límite de anuncios. Retira alguno o espera un rato.');
      lid=Number(run(`INSERT INTO listings (seller_id,car_id,garage_id,price,condition,packaging,description,is_lot,
        base_cents,tariff_id,shipping,domestic,card_condition) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,user.id,carId,gid,...values).lastInsertRowid);
    }
    if (photo) {
      // La reserva nunca debe ver la revisión nueva con la foto a medio escribir.
      const version=crypto.randomUUID();
      const temporary=dataPath('uploads',version+'.part');
      try {
        fs.writeFileSync(temporary,photo,{flag:'wx'});
        run('UPDATE listings SET photo=? WHERE id=?',version,lid);
        fs.renameSync(temporary,dataPath('uploads','anuncio-'+lid+'.webp'));
      } finally { fs.rmSync(temporary,{force:true}); }
    }
    return lid;
  });
  if (!id) {
    const base=await baseUrl();
    after(()=>notifyWish(listingId,base));
  }
  revalidatePath('/mercado');
  revalidatePath('/anuncio/'+listingId);
  redirect('/ventas?ok='+(id?'edit':'pub'));
}

export async function cancelListing(fd: FormData) {
  const user = await requireUser('/ventas');
  const id = Number(str(fd, 'id'));
  const done = tx(() => {
    const r = run(`UPDATE listings SET status = 'cancelled', photo = NULL WHERE id = ? AND seller_id = ? AND status = 'active'`, id, user.id);
    if (r.changes) declineOpen(id, 'withdrawn');
    return !!r.changes;
  });
  if (done) await dropPhoto(`anuncio-${id}.webp`);
  revalidatePath('/ventas');
  redirect('/ventas?ok=cancel');
}

/** Entrada rápida con la cuenta de ejemplo; solo fuera de producción. */
export async function loginDemo(fd: FormData) {
  if (process.env.NODE_ENV === 'production') redirect('/login');
  const u = get<{ id: number }>("SELECT id FROM users WHERE username = 'demo'");
  if (!u) redirect('/login?error=' + encodeURIComponent('No hay cuenta demo: ejecuta npm run db:seed'));
  await startSession(u.id);
  redirect(safeNext(str(fd, 'next')));
}

/** Alta rápida desde una tarjeta: suma una unidad suelta, sin salir de la página. */
export async function quickAdd(carId: string): Promise<{ ok: boolean; owned: number; login?: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false, owned: 0, login: true };
  if (typeof carId !== 'string' || !get('SELECT 1 FROM cars WHERE id = ?', carId)) return { ok: false, owned: 0 };
  const row = get<{ id: number }>(
    "SELECT id FROM garage WHERE user_id = ? AND car_id = ? AND condition = 'Como nuevo' AND packaging = 'Suelto' AND paid IS NULL LIMIT 1",
    user.id, carId,
  );
  if (!row && !canAdd(user.id)) return { ok: false, owned: 0 };
  if (row) run('UPDATE garage SET qty = MIN(qty + 1, 999) WHERE id = ?', row.id);
  else run("INSERT INTO garage (user_id, car_id, condition, packaging, qty) VALUES (?,?,'Como nuevo','Suelto',1)", user.id, carId);
  // Lo que ya tienes deja de ser un deseo.
  run('DELETE FROM wishlist WHERE user_id = ? AND car_id = ?', user.id, carId);
  revalidatePath('/garaje');
  const n = get<{ n: number }>('SELECT COALESCE(SUM(qty),0) n FROM garage WHERE user_id = ? AND car_id = ?', user.id, carId)!.n;
  return { ok: true, owned: n };
}

export async function updateGarage(fd: FormData) {
  const user = await requireUser('/garaje');
  const gid = Number(str(fd, 'gid'));
  const qty = Math.min(99, Math.max(1, parseInt(str(fd, 'qty') || '1', 10) || 1));
  run(
    'UPDATE garage SET condition = ?, packaging = ?, qty = ?, paid = ?, note = ? WHERE id = ? AND user_id = ?',
    oneOf(str(fd, 'condition'), CONDITIONS), oneOf(str(fd, 'packaging'), PACKAGINGS), qty,
    money(str(fd, 'paid')), str(fd, 'note').slice(0, 200) || null, gid, user.id,
  );
  revalidatePath('/garaje');
  redirect('/garaje?ok=edit');
}

/** Pone o quita un coche de la lista de deseos. */
export async function toggleWish(carId: string): Promise<{ ok: boolean; on: boolean; login?: boolean }> {
  const user = await currentUser();
  if (!user) return { ok: false, on: false, login: true };
  if (typeof carId !== 'string' || !get('SELECT 1 FROM cars WHERE id = ?', carId)) return { ok: false, on: false };
  const had = get('SELECT 1 FROM wishlist WHERE user_id = ? AND car_id = ?', user.id, carId);
  if (had) run('DELETE FROM wishlist WHERE user_id = ? AND car_id = ?', user.id, carId);
  else if (get<{ n: number }>('SELECT COUNT(*) n FROM wishlist WHERE user_id = ?', user.id)!.n >= 5000 || !allow(`wishadd:${user.id}`, 600, 3600)) return { ok: false, on: false };
  else run('INSERT INTO wishlist (user_id, car_id) VALUES (?, ?)', user.id, carId);
  revalidatePath('/garaje');
  return { ok: true, on: !had };
}

/** Hace público o privado el garaje del usuario (la página /u/usuario). */
export async function setGaragePublic(fd: FormData) {
  const user = await requireUser('/garaje');
  const on = str(fd, 'public') === '1' ? 1 : 0;
  run('UPDATE users SET public = ? WHERE id = ?', on, user.id);
  revalidatePath('/garaje');
  redirect(`/garaje?ok=${on ? 'pub_on' : 'pub_off'}`);
}

/** Guarda la foto propia (ya recortada en el navegador, en WebP) de un coche del garaje. */
export async function saveGaragePhoto(fd: FormData) {
  const user = await requireUser('/garaje');
  const gid = Number(str(fd, 'gid'));
  const back = `/garaje/${gid}`;
  if (!get('SELECT 1 FROM garage WHERE id = ? AND user_id = ?', gid, user.id)) redirect('/garaje');
  const bytes = await readPhoto(fd.get('photo'));
  if (!bytes || !allow(`photo:${user.id}`, 120, 3600)) redirect(`${back}?error=foto`);
  const fs = await import('node:fs');
  const path = await import('node:path');
  const dir = dataPath('uploads');
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, `${gid}.webp`), bytes);
  run('UPDATE garage SET photo = ? WHERE id = ?', Date.now().toString(36), gid);
  revalidatePath('/garaje');
  redirect(`${back}?ok=foto`);
}

export async function removeGaragePhoto(fd: FormData) {
  const user = await requireUser('/garaje');
  const gid = Number(str(fd, 'gid'));
  if (!get('SELECT 1 FROM garage WHERE id = ? AND user_id = ?', gid, user.id)) redirect('/garaje');
  run('UPDATE garage SET photo = NULL WHERE id = ?', gid);
  const fs = await import('node:fs');
  const path = await import('node:path');
  await fs.promises.rm(dataPath('uploads', `${gid}.webp`), { force: true });
  revalidatePath('/garaje');
  redirect(`/garaje/${gid}?ok=foto_del`);
}

/** Pide el modelo 3D de un coche del garaje. Sale de su foto propia o, si no tiene, del recorte que envía el navegador. */
export async function requestModel(fd: FormData): Promise<{ ok: boolean; error?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: 'Tu sesión ha caducado. Vuelve a entrar.' };
  if (process.env.FEATURE_3D !== '1') return { ok: false, error: 'El 3D está desactivado.' };
  const gid = Number(str(fd, 'gid'));
  const g = get<{ photo: string | null }>('SELECT photo FROM garage WHERE id = ? AND user_id = ?', gid, user.id);
  if (!g) return { ok: false, error: 'Ese coche no está en tu garaje.' };
  const fs = await import('node:fs');
  const path = await import('node:path');
  let bytes: Buffer;
  if (g.photo) {
    bytes = await fs.promises.readFile(dataPath('uploads', `${gid}.webp`));
  } else {
    const file = fd.get('photo');
    if (!(file instanceof Blob) || file.size < 200 || file.size > 900_000) return { ok: false, error: 'La foto no es válida.' };
    bytes = Buffer.from(await file.arrayBuffer());
  }
  if (bytes.subarray(0, 4).toString('latin1') !== 'RIFF' || bytes.subarray(8, 12).toString('latin1') !== 'WEBP') {
    return { ok: false, error: 'La foto no es válida.' };
  }
  const { enqueueModel } = await import('@/lib/model3d');
  await enqueueModel(gid, bytes);
  revalidatePath('/garaje');
  return { ok: true };
}

export async function removeModel(fd: FormData) {
  const user = await requireUser('/garaje');
  const gid = Number(str(fd, 'gid'));
  if (!get('SELECT 1 FROM garage WHERE id = ? AND user_id = ?', gid, user.id)) return;
  const { deleteModel } = await import('@/lib/model3d');
  await deleteModel(gid);
  revalidatePath('/garaje');
}

// =====================================================================
// Trato guiado: interesado → reservado → pagado → enviado → recibido.
// Cada reserva crea un pedido. Los pagos con tarjeta los confirma el proveedor.
// =====================================================================
const say = (dealId: number, senderId: number | null, body: string) =>
  run('INSERT INTO messages (deal_id, sender_id, body) VALUES (?,?,?)', dealId, senderId, body);
const touch = (dealId: number, userId: number, buyerId: number) =>
  run(`UPDATE deals SET updated_at = datetime('now'), ${userId === buyerId ? 'buyer_seen' : 'seller_seen'} = datetime('now', '+1 second') WHERE id = ?`, dealId);

/** El comprador pulsa «Lo quiero» en un anuncio: abre el trato y la conversación. */
export async function startDeal(fd: FormData) {
  const listingId = Number(str(fd, 'listing'));
  const user = await requireUser(`/anuncio/${listingId}`);
  const l = get<{ id: number; seller_id: number; car_id: string; price: number; status: string }>('SELECT * FROM listings WHERE id = ?', listingId);
  if (!l || l.status !== 'active' || l.seller_id === user.id) redirect(`/anuncio/${listingId}?error=1`);
  const open = get<{ id: number }>(`SELECT id FROM deals WHERE listing_id = ? AND buyer_id = ? AND status NOT IN ('cancelled','declined','received')`, listingId, user.id);
  if (open) redirect(`/tratos/${open.id}`);
  if (cartBlock(db, user.id, listingId) === 'payments') redirect(`/anuncio/${listingId}?error=${encodeURIComponent('El vendedor aún no tiene el cobro disponible.')}`);
  // Quien te ha bloqueado no recibe más solicitudes tuyas; y por un mismo anuncio se puede insistir una vez, no veinte.
  const tries = get<{ n: number }>('SELECT COUNT(*) n FROM deals WHERE listing_id = ? AND buyer_id = ?', listingId, user.id)!.n;
  if (tries >= 2 || isBlocked(l.seller_id, user.id)) redirect(`/anuncio/${listingId}?error=${encodeURIComponent('No puedes abrir otro trato por este anuncio.')}`);
  if (!allow(`deal:${user.id}`, 20, 3600)) redirect(`/anuncio/${listingId}?error=${encodeURIComponent('Has abierto demasiados tratos seguidos. Espera un rato.')}`);
  const r = run('INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price) VALUES (?,?,?,?,?)', l.id, l.car_id, l.seller_id, user.id, l.price);
  const dealId = Number(r.lastInsertRowid);
  say(dealId, null, `#want|${user.username}`);
  const first = str(fd, 'message').slice(0, 1000);
  if (first) say(dealId, user.id, first);
  touch(dealId, user.id, user.id);
  const base = await baseUrl();
  after(() => notifyDeal(dealId, user.id, base));
  after(() => pushDeal(dealId, user.id));
  redirect(`/tratos/${dealId}`);
}

export async function sendMessage(fd: FormData) {
  const user = await requireUser('/tratos');
  const dealId = Number(str(fd, 'deal'));
  const d = get<{ id: number; buyer_id: number; seller_id: number; status: string; paid_at: string | null }>('SELECT id, buyer_id, seller_id, status, paid_at FROM deals WHERE id = ? AND (seller_id = ? OR buyer_id = ?)', dealId, user.id, user.id);
  const body = str(fd, 'body').slice(0, 2000);
  // El bloqueo no corta una compra en marcha con el pago ya indicado; antes y después, sí.
  const shut = !!d && (!chatOpen(d) || (!['paid', 'shipped', 'cancelled'].includes(d.status) && isBlocked(user.id === d.buyer_id ? d.seller_id : d.buyer_id, user.id)));
  if (!d || !body || shut || !allow(`msg:${user.id}`, 60, 600)) redirect(`/tratos/${dealId || ''}`);
  say(d.id, user.id, body);
  touch(d.id, user.id, d.buyer_id);
  const base = await baseUrl();
  after(() => notifyDeal(d.id, user.id, base));
  after(() => pushDeal(d.id, user.id));
  revalidatePath(`/tratos/${d.id}`);
  redirect(`/tratos/${d.id}`);
}

function sent(id:number,tracking:string,seller:string) {
  run('UPDATE deals SET tracking=? WHERE id=?',tracking||null,id);
  setStatus(db,id,'shipped');
  say(id,null,`#shipped|${seller}`);
}

/** Un único paquete, un solo aviso. Si una pieza ha cambiado, no se modifica ninguna. */
export async function shipOrder(fd:FormData) {
  const user=await requireUser('/pedidos?ver=ventas');
  const id=Number(str(fd,'order'));
  const tracking=str(fd,'tracking');
  if (!Number.isSafeInteger(id) || id<1) redirect('/pedidos?ver=ventas');
  const path='/pedido/'+id;
  const first=tx(()=>{
    const order=get<{buyer_id:number}>(`SELECT buyer_id FROM payment_orders
      WHERE id=? AND seller_id=? AND state='paid' AND dispute IS NULL AND refunded=0`,id,user.id);
    if (!order || paused(id) || tracking.length<3 || tracking.length>100) return;
    const pieces=all<{id:number;seller_id:number;buyer_id:number;status:string}>(`SELECT id,seller_id,buyer_id,status
      FROM deals WHERE order_id=? ORDER BY id`,id);
    if (pieces.length<2 || pieces.some(d=>d.status!=='paid' || d.seller_id!==user.id || d.buyer_id!==order.buyer_id)) return;
    for (const piece of pieces) {
      sent(piece.id,tracking,user.username);
      touch(piece.id,user.id,piece.buyer_id);
    }
    return pieces[0].id;
  });
  if (!first) redirect(path+'?error='+encodeURIComponent('Revisa el seguimiento y el estado de cada artículo antes de enviar.'));
  const base=await baseUrl();
  after(()=>notifyDeal(first,user.id,base));
  after(()=>pushDeal(first,user.id));
  revalidatePath('/pedidos');
  redirect(path+'?ok=shipped');
}

/** Avanza, rechaza o cancela un trato. Cada paso solo lo puede dar quien corresponde. */
export async function dealStep(fd: FormData) {
  const user = await requireUser('/tratos');
  const dealId = Number(str(fd, 'deal'));
  const step = str(fd, 'step');
  let freed: number | null = null;
  const applied = tx(() => {
    const d = get<{ id: number; listing_id: number; car_id: string; seller_id: number; buyer_id: number; price: number; status: string }>(
      'SELECT * FROM deals WHERE id = ? AND (seller_id = ? OR buyer_id = ?)', dealId, user.id, user.id,
    );
    if (!d) return false;
    const order = orderFor(d.id);
    if (order && (order.state === 'pending' || order.dispute || paused(order.id))) return false;
    const trial = paymentMode() === 'sandbox' && (!order || order.mode === 'sandbox');
    const seller = user.id === d.seller_id;
    const set = (status: string) => setStatus(db, d.id, status);
    const who = user.username;
    if (step === 'accept' && seller && d.status === 'open') {
      const l = get<{ status: string }>('SELECT status FROM listings WHERE id = ?', d.listing_id);
      if (l?.status !== 'active') return false;
      set('accepted');
      run(`UPDATE listings SET status = 'reserved' WHERE id = ?`, d.listing_id);
      if (!groupOrders(db, [d.id])) redirect(`/tratos/${d.id}?error=payment`);
      say(d.id, null, `#accept|${who}`);
    } else if (step === 'decline' && seller && d.status === 'open') {
      set('declined');
      say(d.id, null, `#decline|${who}`);
    } else if (step === 'paid' && trial && !seller && d.status === 'accepted') {
      if (order) {
        if (!paidOrder(db, order.id, null)) return false;
      } else {
        set('paid');
        say(d.id, null, '#simulated|');
      }
    } else if (step === 'shipped' && seller && d.status === 'paid') {
      const tracking = str(fd, 'tracking').slice(0, 100);
      if (!trial && tracking.length < 3) return false;
      sent(d.id,tracking,who);
    } else if (step === 'received' && !seller && d.status === 'shipped') {
      freed = completeDeal(db, d, 'received', who);
    } else if (step === 'noship' && !seller && d.status === 'paid'
      && get(`SELECT 1 FROM deals WHERE id = ? AND COALESCE(step_at, updated_at) < datetime('now', ?)`, d.id, `-${NOSHIP_DAYS} days`)) {
      closePaid(db, d, 'noship', who);
    } else if (step === 'cancel' && trial && d.status === 'paid' && seller) {
      // Con el pago ya indicado, solo el vendedor puede cancelar (para devolver el dinero), y queda constancia:
      // si no, podría cobrar, cancelar y volver a ofrecer el coche al siguiente.
      closePaid(db, d, 'cancelpaid', who);
    } else if (step === 'cancel' && ['open', 'accepted'].includes(d.status)) {
      set('cancelled');
      if (d.status !== 'open') run(`UPDATE listings SET status = 'active' WHERE id = ? AND status = 'reserved'`, d.listing_id);
      say(d.id, null, `#${d.status !== 'open' ? 'cancelback' : 'cancel'}|${who}`);
    } else return false;
    touch(d.id, user.id, d.buyer_id);
    return true;
  });
  // El coche vendido sale del garaje del vendedor: su foto propia también.
  if (freed) await (await import('node:fs')).promises.rm(dataPath('uploads', `${freed}.webp`), { force: true });
  if (applied) {
    const base = await baseUrl();
    after(() => notifyDeal(dealId, user.id, base));
    after(() => pushDeal(dealId, user.id));
  }
  revalidatePath('/mercado');
  redirect(`/tratos/${dealId}`);
}

/** Valoración mutua, solo con el trato terminado y una vez por persona. */
export async function rateDeal(fd: FormData) {
  const user = await requireUser('/tratos');
  const dealId = Number(str(fd, 'deal'));
  const d = get<{ id: number; seller_id: number; buyer_id: number; status: string }>(
    'SELECT id, seller_id, buyer_id, status FROM deals WHERE id = ? AND (seller_id = ? OR buyer_id = ?)', dealId, user.id, user.id,
  );
  const stars = Math.round(Number(str(fd, 'stars')));
  const late = !!get(`SELECT 1 FROM deals WHERE id = ? AND COALESCE(step_at, updated_at) < datetime('now', ?)`, dealId, `-${RATE_DAYS} days`);
  if (!d || d.status !== 'received' || late || !(stars >= 1 && stars <= 5)) redirect(`/tratos/${dealId || ''}`);
  const to = user.id === d.seller_id ? d.buyer_id : d.seller_id;
  const ins = run('INSERT OR IGNORE INTO ratings (deal_id, from_id, to_id, stars, comment) VALUES (?,?,?,?,?)', d.id, user.id, to, stars, str(fd, 'comment').slice(0, 500) || null);
  if (ins.changes) {
    say(d.id, null, `#rated|${user.username}`);
    touch(d.id, user.id, d.buyer_id);
  }
  redirect(`/tratos/${d.id}`);
}

export async function updateProfile(fd: FormData) {
  const user = await requireUser('/garaje');
  run('UPDATE users SET location = ?, bio = ? WHERE id = ?', str(fd, 'location').slice(0, 60) || null, str(fd, 'bio').slice(0, 300) || null, user.id);
  redirect(`/u/${encodeURIComponent(user.username)}?ok=perfil`);
}

/** Guarda el idioma y la moneda elegidos y vuelve a la página en la que estaba el usuario. */
export async function setPrefs(fd: FormData) {
  const jar = await cookies();
  const opts = { path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax' as const };
  const lang = str(fd, 'lang');
  const cur = str(fd, 'cur');
  if (isLocale(lang)) {
    jar.set(LANG_COOKIE, lang, opts);
    const me = await currentUser();
    if (me) run('UPDATE users SET lang = ? WHERE id = ?', lang, me.id);
  }
  if (isCurrency(cur)) jar.set(CUR_COOKIE, cur, opts);
  const back = str(fd, 'back');
  redirect(safePath(back));
}
