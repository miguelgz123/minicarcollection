'use server';

import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { baseUrl, notifyDeal, notifyWish } from '@/lib/notify';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { CUR_COOKIE, LANG_COOKIE, isCurrency, isLocale } from '@/lib/i18n';
import { all, get, run, tx } from '@/lib/db';
import { currentUser, endSession, hashPass, requireUser, startSession, verifyPass } from '@/lib/auth';
import { CONDITIONS, PACKAGINGS, carUrl } from '@/lib/format';
import { allow, clientIp, safePath } from '@/lib/safe';
import crypto from 'node:crypto';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const safeNext = (n: string) => safePath(n, '/garaje');
const RESERVED = /^(eliminado_|admin|moderad|soporte|support|paddock|demo$)/;
/** Rechaza los tratos que seguían solo «interesados» en un anuncio que deja de estar disponible. */
const declineOpen = (listingId: number, code: string) => {
  for (const o of all<{ id: number }>(`SELECT id FROM deals WHERE listing_id = ? AND status = 'open'`, listingId)) {
    run(`UPDATE deals SET status = 'declined', updated_at = datetime('now') WHERE id = ?`, o.id);
    run('INSERT INTO messages (deal_id, sender_id, body) VALUES (?, NULL, ?)', o.id, `#${code}|`);
  }
};
const money = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? Math.round(n * 100) / 100 : null;
};
const oneOf = (v: string, list: string[]) => (list.includes(v) ? v : list[0]);

export async function register(fd: FormData) {
  const username = str(fd, 'username').toLowerCase();
  const password = str(fd, 'password');
  const location = str(fd, 'location').slice(0, 60) || null;
  const next = safeNext(str(fd, 'next'));
  const fail = (m: string) => redirect(`/registro?error=${encodeURIComponent(m)}&next=${encodeURIComponent(next)}`);
  if (!/^[a-z0-9_]{3,20}$/.test(username)) fail('El usuario debe tener de 3 a 20 letras, números o _');
  if (password.length < 8) fail('La contraseña debe tener al menos 8 caracteres');
  if (fd.get('terms') !== '1') fail('Debes confirmar tu edad y aceptar las condiciones');
  if (RESERVED.test(username) || get('SELECT 1 FROM users WHERE username = ?', username)) fail('Ese usuario ya existe');
  if (!allow(`reg:${await clientIp()}`, 5, 3600)) fail('Demasiados intentos. Espera un rato y vuelve a probar.');
  const r = run(`INSERT INTO users (username, pass_hash, location, terms_at) VALUES (?,?,?, datetime('now'))`, username, hashPass(password), location);
  await startSession(Number(r.lastInsertRowid));
  redirect(next);
}

export async function login(fd: FormData) {
  const username = str(fd, 'username').toLowerCase();
  const next = safeNext(str(fd, 'next'));
  if (!allow(`login:${username}`, 10, 900) || !allow(`loginip:${await clientIp()}`, 40, 900)) {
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
  if (!get('SELECT 1 FROM cars WHERE id = ?', carId)) redirect('/catalogo');
  const qty = Math.min(99, Math.max(1, parseInt(str(fd, 'qty') || '1', 10) || 1));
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
  const done = tx(() => {
    const row = get('SELECT 1 FROM garage WHERE id = ? AND user_id = ?', gid, user.id);
    if (!row) return false;
    for (const l of all<{ id: number }>(`SELECT id FROM listings WHERE garage_id = ? AND status = 'active'`, gid)) {
      run(`UPDATE listings SET status = 'cancelled' WHERE id = ?`, l.id);
      declineOpen(l.id, 'withdrawn');
    }
    // Ningún anuncio debe seguir apuntando a una fila que ya no existe (su número se puede reutilizar).
    run('UPDATE listings SET garage_id = NULL WHERE garage_id = ?', gid);
    run('DELETE FROM garage WHERE id = ?', gid);
    return true;
  });
  if (!done) redirect('/garaje');
  await (await import('node:fs')).promises.rm((await import('node:path')).join(process.cwd(), 'data', 'uploads', `${gid}.webp`), { force: true });
  for (const f of [`jobs/${gid}.webp`, `models/${gid}.glb`, `models/${gid}.error`]) {
    await (await import('node:fs')).promises.rm((await import('node:path')).join(process.cwd(), 'data', '3d', f), { force: true });
  }
  revalidatePath('/garaje');
  redirect('/garaje?ok=del');
}

export async function createListing(fd: FormData) {
  const user = await requireUser('/vender');
  const gidRaw = str(fd, 'gid');
  const price = money(str(fd, 'price'));
  let carId = str(fd, 'car_id');
  let gid: number | null = null;
  if (gidRaw) {
    const g = get<{ id: number; car_id: string }>('SELECT id, car_id FROM garage WHERE id = ? AND user_id = ?', Number(gidRaw), user.id);
    if (!g) redirect('/vender');
    gid = g.id;
    carId = g.car_id;
    if (get(`SELECT 1 FROM listings WHERE garage_id = ? AND status IN ('active','reserved')`, gid)) redirect('/ventas?ok=dup');
  }
  if (!get('SELECT 1 FROM cars WHERE id = ?', carId)) redirect('/vender');
  if (price == null) {
    redirect(`/vender?${gid ? `garaje=${gid}` : `coche=${encodeURIComponent(carId)}`}&error=${encodeURIComponent('Indica un precio válido')}`);
  }
  const tooMany = get<{ n: number }>(`SELECT COUNT(*) n FROM listings WHERE seller_id = ? AND status IN ('active','reserved')`, user.id)!.n >= 300;
  if (tooMany || !allow(`list:${user.id}`, 60, 3600)) {
    redirect(`/vender?error=${encodeURIComponent('Has llegado al límite de anuncios. Retira alguno o espera un rato.')}`);
  }
  const r = run(
    'INSERT INTO listings (seller_id, car_id, garage_id, price, condition, packaging, description) VALUES (?,?,?,?,?,?,?)',
    user.id, carId, gid, price, oneOf(str(fd, 'condition'), CONDITIONS), oneOf(str(fd, 'packaging'), PACKAGINGS),
    str(fd, 'description').slice(0, 600) || null,
  );
  // Foto real del artículo (opcional): llega ya reducida a WebP desde el navegador.
  const file = fd.get('photo');
  if (file instanceof Blob && file.size > 200 && file.size <= 900_000) {
    const bytes = Buffer.from(await file.arrayBuffer());
    if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') {
      const fs = await import('node:fs');
      const path = await import('node:path');
      const dir = path.join(process.cwd(), 'data', 'uploads');
      await fs.promises.mkdir(dir, { recursive: true });
      await fs.promises.writeFile(path.join(dir, `anuncio-${Number(r.lastInsertRowid)}.webp`), bytes);
      run('UPDATE listings SET photo = ? WHERE id = ?', Date.now().toString(36), Number(r.lastInsertRowid));
    }
  }
  const base = await baseUrl();
  const newId = Number(r.lastInsertRowid);
  after(() => notifyWish(newId, base));
  revalidatePath('/mercado');
  redirect('/ventas?ok=pub');
}

export async function cancelListing(fd: FormData) {
  const user = await requireUser('/ventas');
  const id = Number(str(fd, 'id'));
  tx(() => {
    const r = run(`UPDATE listings SET status = 'cancelled' WHERE id = ? AND seller_id = ? AND status = 'active'`, id, user.id);
    if (r.changes) declineOpen(id, 'withdrawn');
  });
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
  if (row) run('UPDATE garage SET qty = qty + 1 WHERE id = ?', row.id);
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
  const file = fd.get('photo');
  if (!(file instanceof Blob) || file.size < 200 || file.size > 900_000) redirect(`${back}?error=foto`);
  const bytes = Buffer.from(await (file as Blob).arrayBuffer());
  // Solo se acepta WebP de verdad: cabecera RIFF….WEBP.
  if (bytes.subarray(0, 4).toString('latin1') !== 'RIFF' || bytes.subarray(8, 12).toString('latin1') !== 'WEBP') redirect(`${back}?error=foto`);
  const fs = await import('node:fs');
  const path = await import('node:path');
  const dir = path.join(process.cwd(), 'data', 'uploads');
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
  await fs.promises.rm(path.join(process.cwd(), 'data', 'uploads', `${gid}.webp`), { force: true });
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
    bytes = await fs.promises.readFile(path.join(process.cwd(), 'data', 'uploads', `${gid}.webp`));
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
// La web lleva la cuenta de los pasos y la conversación; el dinero va por fuera.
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
  if (!allow(`deal:${user.id}`, 20, 3600)) redirect(`/anuncio/${listingId}?error=${encodeURIComponent('Has abierto demasiados tratos seguidos. Espera un rato.')}`);
  const r = run('INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price) VALUES (?,?,?,?,?)', l.id, l.car_id, l.seller_id, user.id, l.price);
  const dealId = Number(r.lastInsertRowid);
  say(dealId, null, `#want|${user.username}`);
  const first = str(fd, 'message').slice(0, 1000);
  if (first) say(dealId, user.id, first);
  touch(dealId, user.id, user.id);
  const base = await baseUrl();
  after(() => notifyDeal(dealId, user.id, base));
  redirect(`/tratos/${dealId}`);
}

export async function sendMessage(fd: FormData) {
  const user = await requireUser('/tratos');
  const dealId = Number(str(fd, 'deal'));
  const d = get<{ id: number; buyer_id: number; seller_id: number; status: string }>('SELECT id, buyer_id, seller_id, status FROM deals WHERE id = ? AND (seller_id = ? OR buyer_id = ?)', dealId, user.id, user.id);
  const body = str(fd, 'body').slice(0, 2000);
  // En un trato cancelado o rechazado ya no se puede escribir.
  if (!d || !body || d.status === 'cancelled' || d.status === 'declined' || !allow(`msg:${user.id}`, 60, 600)) redirect(`/tratos/${dealId || ''}`);
  say(d.id, user.id, body);
  touch(d.id, user.id, d.buyer_id);
  const base = await baseUrl();
  after(() => notifyDeal(d.id, user.id, base));
  revalidatePath(`/tratos/${d.id}`);
  redirect(`/tratos/${d.id}`);
}

/** Avanza, rechaza o cancela un trato. Cada paso solo lo puede dar quien corresponde. */
export async function dealStep(fd: FormData) {
  const user = await requireUser('/tratos');
  const dealId = Number(str(fd, 'deal'));
  const step = str(fd, 'step');
  const applied = tx(() => {
    const d = get<{ id: number; listing_id: number; car_id: string; seller_id: number; buyer_id: number; price: number; status: string }>(
      'SELECT * FROM deals WHERE id = ? AND (seller_id = ? OR buyer_id = ?)', dealId, user.id, user.id,
    );
    if (!d) return false;
    const seller = user.id === d.seller_id;
    const set = (status: string) => run(`UPDATE deals SET status = ?, updated_at = datetime('now') WHERE id = ?`, status, d.id);
    const who = user.username;
    if (step === 'accept' && seller && d.status === 'open') {
      const l = get<{ status: string }>('SELECT status FROM listings WHERE id = ?', d.listing_id);
      if (l?.status !== 'active') return false;
      set('accepted');
      run(`UPDATE listings SET status = 'reserved' WHERE id = ?`, d.listing_id);
      say(d.id, null, `#accept|${who}`);
    } else if (step === 'decline' && seller && d.status === 'open') {
      set('declined');
      say(d.id, null, `#decline|${who}`);
    } else if (step === 'paid' && !seller && d.status === 'accepted') {
      set('paid');
      say(d.id, null, `#paid|${who}`);
    } else if (step === 'shipped' && seller && d.status === 'paid') {
      set('shipped');
      say(d.id, null, `#shipped|${who}`);
    } else if (step === 'received' && !seller && d.status === 'shipped') {
      set('received');
      say(d.id, null, `#received|${who}`);
      // La venta queda registrada con su precio: es el dato que alimenta precios y tendencias.
      const l = get<{ garage_id: number | null; condition: string; packaging: string }>('SELECT garage_id, condition, packaging FROM listings WHERE id = ?', d.listing_id);
      // Un anuncio retirado por moderación no pasa a vendido ni entra en el historial de precios.
      run(`UPDATE listings SET status = 'sold', buyer_id = ?, sold_at = datetime('now') WHERE id = ? AND status IN ('reserved','active')`, d.buyer_id, d.listing_id);
      run('UPDATE listings SET garage_id = NULL WHERE id = ?', d.listing_id);
      if (l?.garage_id) {
        const g = get<{ qty: number }>('SELECT qty FROM garage WHERE id = ? AND user_id = ?', l.garage_id, d.seller_id);
        if (g && g.qty > 1) run('UPDATE garage SET qty = qty - 1 WHERE id = ?', l.garage_id);
        else if (g) run('DELETE FROM garage WHERE id = ?', l.garage_id);
      }
      run('INSERT INTO garage (user_id, car_id, condition, packaging, qty, paid, note) VALUES (?,?,?,?,1,?,?)',
        d.buyer_id, d.car_id, l?.condition ?? 'Como nuevo', l?.packaging ?? 'Suelto', d.price, 'Comprado en el mercado');
      run('DELETE FROM wishlist WHERE user_id = ? AND car_id = ?', d.buyer_id, d.car_id);
      declineOpen(d.listing_id, 'soldelsewhere');
    } else if (step === 'cancel' && ['open', 'accepted', 'paid'].includes(d.status) && (d.status !== 'paid' || seller)) {
      // Con el pago ya indicado, solo el vendedor puede cancelar (para devolver el dinero).
      set('cancelled');
      if (d.status !== 'open') run(`UPDATE listings SET status = 'active' WHERE id = ? AND status = 'reserved'`, d.listing_id);
      say(d.id, null, `#${d.status !== 'open' ? 'cancelback' : 'cancel'}|${who}`);
    } else return false;
    touch(d.id, user.id, d.buyer_id);
    return true;
  });
  if (applied) {
    const base = await baseUrl();
    after(() => notifyDeal(dealId, user.id, base));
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
  if (!d || d.status !== 'received' || !(stars >= 1 && stars <= 5)) redirect(`/tratos/${dealId || ''}`);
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
