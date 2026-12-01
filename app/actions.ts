'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { get, run, tx } from '@/lib/db';
import { currentUser, endSession, hashPass, requireUser, startSession, verifyPass } from '@/lib/auth';
import { CONDITIONS, PACKAGINGS, carUrl } from '@/lib/format';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const safeNext = (n: string) => (n.startsWith('/') && !n.startsWith('//') ? n : '/garaje');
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
  if (get('SELECT 1 FROM users WHERE username = ?', username)) fail('Ese usuario ya existe');
  const r = run('INSERT INTO users (username, pass_hash, location) VALUES (?,?,?)', username, hashPass(password), location);
  await startSession(Number(r.lastInsertRowid));
  redirect(next);
}

export async function login(fd: FormData) {
  const username = str(fd, 'username').toLowerCase();
  const next = safeNext(str(fd, 'next'));
  const u = get<{ id: number; pass_hash: string }>('SELECT id, pass_hash FROM users WHERE username = ?', username);
  if (!u || !verifyPass(str(fd, 'password'), u.pass_hash)) {
    redirect(`/login?error=${encodeURIComponent('Usuario o contraseña incorrectos')}&next=${encodeURIComponent(next)}`);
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
  tx(() => {
    const row = get('SELECT 1 FROM garage WHERE id = ? AND user_id = ?', gid, user.id);
    if (!row) return;
    run(`UPDATE listings SET status = 'cancelled' WHERE garage_id = ? AND status = 'active'`, gid);
    run('DELETE FROM garage WHERE id = ?', gid);
  });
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
    if (get(`SELECT 1 FROM listings WHERE garage_id = ? AND status = 'active'`, gid)) redirect('/ventas?ok=dup');
  }
  if (!get('SELECT 1 FROM cars WHERE id = ?', carId)) redirect('/vender');
  if (price == null) {
    redirect(`/vender?${gid ? `garaje=${gid}` : `coche=${encodeURIComponent(carId)}`}&error=${encodeURIComponent('Indica un precio válido')}`);
  }
  run(
    'INSERT INTO listings (seller_id, car_id, garage_id, price, condition, packaging, description) VALUES (?,?,?,?,?,?,?)',
    user.id, carId, gid, price, oneOf(str(fd, 'condition'), CONDITIONS), oneOf(str(fd, 'packaging'), PACKAGINGS),
    str(fd, 'description').slice(0, 600) || null,
  );
  revalidatePath('/mercado');
  redirect('/ventas?ok=pub');
}

export async function cancelListing(fd: FormData) {
  const user = await requireUser('/ventas');
  run(`UPDATE listings SET status = 'cancelled' WHERE id = ? AND seller_id = ? AND status = 'active'`, Number(str(fd, 'id')), user.id);
  revalidatePath('/ventas');
  redirect('/ventas?ok=cancel');
}

export async function buyListing(fd: FormData) {
  const id = Number(str(fd, 'id'));
  const user = await requireUser(`/anuncio/${id}`);
  const ok = tx(() => {
    const l = get<{ id: number; seller_id: number; car_id: string; garage_id: number | null; price: number; condition: string; packaging: string }>(
      `SELECT * FROM listings WHERE id = ? AND status = 'active'`, id,
    );
    if (!l || l.seller_id === user.id) return false;
    run(`UPDATE listings SET status = 'sold', buyer_id = ?, sold_at = datetime('now') WHERE id = ?`, user.id, id);
    if (l.garage_id) {
      const g = get<{ qty: number }>('SELECT qty FROM garage WHERE id = ?', l.garage_id);
      if (g && g.qty > 1) run('UPDATE garage SET qty = qty - 1 WHERE id = ?', l.garage_id);
      else if (g) run('DELETE FROM garage WHERE id = ?', l.garage_id);
      run('UPDATE listings SET garage_id = NULL WHERE id = ?', id);
    }
    run('INSERT INTO garage (user_id, car_id, condition, packaging, qty, paid, note) VALUES (?,?,?,?,1,?,?)',
      user.id, l.car_id, l.condition, l.packaging, l.price, 'Comprado en el mercado');
    run('DELETE FROM wishlist WHERE user_id = ? AND car_id = ?', user.id, l.car_id);
    return true;
  });
  revalidatePath('/mercado');
  redirect(ok ? '/garaje?ok=buy' : `/anuncio/${id}?error=1`);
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
  if (!get('SELECT 1 FROM cars WHERE id = ?', carId)) return { ok: false, owned: 0 };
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
  if (!get('SELECT 1 FROM cars WHERE id = ?', carId)) return { ok: false, on: false };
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
