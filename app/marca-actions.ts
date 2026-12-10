'use server';

// Fichas de coleccionista: un coche de una marca sin catálogo abierto (o que falta en el importado) se añade a mano
// desde /garaje/nuevo. Crea la ficha mínima en `cars` (marca, nombre, referencia, año, escala; added_by = quien la
// crea) y la mete en su garaje. La foto se queda en el garaje, con su privacidad; la ficha pública va sin foto.
// Topes: 10 fichas nuevas por hora y 30 al día por usuario. Sin referencia, si ya hay una ficha de esa marca con el
// mismo nombre y año, se le ofrece esa en vez de crear otra. Las fichas se pueden denunciar (lib/moderation.ts, «car»).

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { get, run, tx } from '@/lib/db';
import { dataPath } from '@/lib/paths.mjs';
import { readPhoto } from '@/lib/photo.mjs';
import { requireUser } from '@/lib/auth';
import { CONDITIONS, PACKAGINGS, carUrl } from '@/lib/format';
import { allow, used } from '@/lib/safe';
import { cleanText } from '@/lib/posts';
import { brandOf } from '@/lib/brand.mjs';
import { marcaValida, slugDeMarca } from '@/lib/marcas.mjs';
import { fichaUsuario } from '@/lib/ficha-usuario.mjs';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const oneOf = (v: string, list: string[]) => (list.includes(v) ? v : list[0]);
const MAX_GARAGE = 5000;
const FICHAS_HORA = 10;
const FICHAS_DIA = 30;

export async function addCustomCar(fd: FormData) {
  const desde = str(fd, 'desde') === 'vender' ? 'vender' : '';
  const marcaRaw = str(fd, 'marca');
  const slug = slugDeMarca(marcaValida(marcaRaw));
  const qs = new URLSearchParams();
  if (slug) qs.set('marca', slug);
  if (desde) qs.set('desde', desde);
  const here = `/garaje/nuevo${qs.size ? `?${qs}` : ''}`;
  const user = await requireUser(here);
  const fail = (code: string) => redirect(`${here}${qs.size ? '&' : '?'}error=${code}`);

  // El nombre y la referencia pasan por el mismo filtro que el resto de textos de usuario (cleanText).
  const ficha = fichaUsuario({ marca: marcaRaw, nombre: cleanText(str(fd, 'nombre')), referencia: cleanText(str(fd, 'referencia')), anio: str(fd, 'anio'), escala: str(fd, 'escala') });
  if ('error' in ficha) fail(ficha.error);
  const f = ficha as Exclude<typeof ficha, { error: string }>;

  const n = get<{ n: number }>('SELECT COUNT(*) n FROM garage WHERE user_id = ?', user.id)!.n;
  if (n >= MAX_GARAGE || !allow(`garage:${user.id}`, 600, 3600)) fail('limite');
  const condition = oneOf(str(fd, 'condition'), CONDITIONS);
  const packaging = oneOf(str(fd, 'packaging'), PACKAGINGS);
  const file = fd.get('photo');
  const bytes = file && typeof file !== 'string' && file.size > 0 ? await readPhoto(file) : null;
  if (file && typeof file !== 'string' && file.size > 0 && !bytes) fail('foto');

  // Si la referencia ya está en el catálogo de esa marca, es ese coche: se añade al garaje y no se duplica la ficha.
  const existing = f.ref ? get<{ id: string }>('SELECT id FROM cars WHERE maker = ? AND maker_ref = ? COLLATE NOCASE', f.marca, f.ref) : undefined;
  // Sin referencia no hay clave única: si ya hay una ficha de esa marca con el mismo nombre y año (del catálogo o de
  // otro coleccionista), se ofrece esa en vez de crear otra igual. Si es otro coche, la referencia los distingue.
  if (!existing && !f.referencia) {
    const igual = get<{ id: string }>(
      `SELECT id FROM cars WHERE maker = ? AND (name = ? COLLATE NOCASE OR casting = ? COLLATE NOCASE) AND year IS ?
       ORDER BY added_by IS NOT NULL, id LIMIT 1`, f.marca, f.nombre, f.nombre, f.anio);
    if (igual) redirect(`${here}${qs.size ? '&' : '?'}existe=${encodeURIComponent(igual.id)}`);
  }
  if (!existing) {
    const key = `ficha:${user.id}`;
    if (used(key, 86400) >= FICHAS_DIA || !allow(key, FICHAS_HORA, 3600)) fail('tope');
  }

  const out = tx(() => {
    let carId = existing?.id;
    if (!carId) {
      carId = `usr--${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      const r = run(
        `INSERT INTO cars (id, casting, name, year, toy_number, tier, est_price, trend_30d, kind, brand, maker, scale, maker_ref, licence, added_by)
         VALUES (?,?,?,?,?, 'mainline', 0, 0, ?, ?, ?, ?, ?, NULL, ?)`,
        carId, f.nombre, f.nombre, f.anio, f.referencia, f.kind, brandOf(f.nombre, f.nombre), f.marca, f.escala, f.ref, user.id,
      );
      run('INSERT INTO cars_fts (rowid, name, casting, series, color, toy_number) VALUES (?,?,?,?,?,?)', Number(r.lastInsertRowid), f.nombre, f.nombre, null, null, f.referencia);
    }
    const g = run('INSERT INTO garage (user_id, car_id, condition, packaging, qty) VALUES (?,?,?,?,1)', user.id, carId, condition, packaging);
    return { carId, gid: Number(g.lastInsertRowid) };
  });

  if (bytes && allow(`photo:${user.id}`, 120, 3600)) {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const dir = dataPath('uploads');
    await fs.promises.mkdir(dir, { recursive: true });
    await fs.promises.writeFile(path.join(dir, `${out.gid}.webp`), bytes);
    run('UPDATE garage SET photo = ? WHERE id = ?', Date.now().toString(36), out.gid);
  }
  revalidatePath('/garaje');
  revalidatePath('/descubrir');
  redirect(desde === 'vender' ? `/vender?garaje=${out.gid}` : `${carUrl(out.carId)}?ok=add`);
}
