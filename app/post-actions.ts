'use server';

import fs from 'node:fs';
import { redirect } from 'next/navigation';
import { get, run, tx } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { dataPath } from '@/lib/paths.mjs';
import { readPhoto } from '@/lib/photo.mjs';
import { allow, safePath } from '@/lib/safe';
import { COMMENT_MAX, POST_MAX, carFromLink, cleanText, getPost } from '@/lib/posts';

// Comunidad: publicar, comentar, «me gusta» y borrar lo propio. Hace falta sesión, como en el resto de la web
// (no se pide el correo verificado en ningún otro sitio). Nada de esto envía correos ni avisos.

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '');
const photoFile = (id: number) => dataPath('uploads', `post-${id}.webp`);
/** A dónde volver: la página desde la que se envió el formulario, si es de esta web. */
const backOf = (fd: FormData, fallback = '/novedades') => safePath(str(fd, 'back'), fallback);
/** La misma dirección sin los avisos de la acción anterior (ok, error) y, si se pide, con uno nuevo. */
const withParam = (path: string, k?: string, v?: string) => {
  const u = new URL(path, 'http://x');
  u.searchParams.delete('ok');
  u.searchParams.delete('error');
  if (k && v) u.searchParams.set(k, v);
  return `${u.pathname}${u.search}${u.hash}`;
};

export async function createPost(fd: FormData) {
  const user = await requireUser('/novedades');
  const back = '/novedades';
  // La foto se lee primero, como en los anuncios: llega reducida desde el navegador y aquí se comprueba su tipo,
  // su tamaño y se le quitan los metadatos (lib/photo.mjs).
  const file = fd.get('photo');
  const sent = file instanceof Blob && file.size > 0;
  const photo = sent ? await readPhoto(file) : null;
  const body = cleanText(str(fd, 'body'));
  if (!body) redirect(withParam(back, 'error', 'vacio'));
  if (body.length > POST_MAX) redirect(withParam(back, 'error', 'largo'));
  if (sent && !photo) redirect(withParam(back, 'error', 'foto'));

  // Coche enlazado (opcional): uno de su garaje o uno del catálogo pegando su enlace.
  let carId: string | null = null;
  let garageId: number | null = null;
  const gid = Number(str(fd, 'garage'));
  if (gid) {
    const g = get<{ id: number; car_id: string }>('SELECT id, car_id FROM garage WHERE id = ? AND user_id = ?', gid, user.id);
    if (!g) redirect(withParam(back, 'error', 'coche'));
    carId = g.car_id;
    garageId = g.id;
  } else if (str(fd, 'car').trim()) {
    const c = carFromLink(str(fd, 'car'));
    if (!c) redirect(withParam(back, 'error', 'coche'));
    carId = c.id;
  }

  // Topes contra el abuso: 10 publicaciones por hora y 30 al día por cuenta.
  if (!allow(`post:${user.id}`, 10, 3600) || !allow(`postday:${user.id}`, 30, 86400)) redirect(withParam(back, 'error', 'limite'));
  const id = Number(run('INSERT INTO posts (user_id, body, car_id, garage_id) VALUES (?,?,?,?)', user.id, body, carId, garageId).lastInsertRowid);
  if (photo) {
    await fs.promises.mkdir(dataPath('uploads'), { recursive: true });
    await fs.promises.writeFile(photoFile(id), photo);
    run('UPDATE posts SET photo = ? WHERE id = ?', Date.now().toString(36), id);
  }
  redirect(`/novedades?ok=post#p${id}`);
}

/** Borra una publicación propia, con sus comentarios, sus «me gusta» y su foto. */
export async function deletePost(fd: FormData) {
  const user = await requireUser('/novedades');
  const id = Number(str(fd, 'id'));
  const own = Number.isInteger(id) && get('SELECT 1 FROM posts WHERE id = ? AND user_id = ?', id, user.id);
  if (!own) redirect(withParam(backOf(fd), 'error', '1'));
  tx(() => {
    run('DELETE FROM post_comments WHERE post_id = ?', id);
    run('DELETE FROM post_likes WHERE post_id = ?', id);
    run('DELETE FROM posts WHERE id = ? AND user_id = ?', id, user.id);
  });
  await fs.promises.rm(photoFile(id), { force: true });
  // Si se borra desde su propia página, se vuelve al feed.
  const back = backOf(fd);
  redirect(withParam(new URL(back, 'http://x').pathname === `/novedades/${id}` ? '/novedades' : back.split('#')[0], 'ok', 'borrada'));
}

export async function addComment(fd: FormData) {
  const id = Number(str(fd, 'post'));
  const here = `/novedades/${Number.isInteger(id) && id > 0 ? id : ''}`;
  const user = await requireUser(here);
  const post = getPost(id, user.id);
  if (!post) redirect('/novedades');
  // Quien te ha bloqueado no te deja comentar en lo suyo.
  if (get('SELECT 1 FROM blocks WHERE user_id = ? AND blocked_id = ?', post.user_id, user.id)) redirect(withParam(here, 'error', 'bloqueo'));
  const body = cleanText(str(fd, 'body'));
  if (!body) redirect(withParam(here, 'error', 'vacio'));
  if (body.length > COMMENT_MAX) redirect(withParam(here, 'error', 'largo'));
  if (get<{ n: number }>('SELECT COUNT(*) n FROM post_comments WHERE post_id = ?', id)!.n >= 500) redirect(withParam(here, 'error', 'lleno'));
  if (!allow(`comment:${user.id}`, 30, 3600) || !allow(`commentday:${user.id}`, 150, 86400)) redirect(withParam(here, 'error', 'limite_comentarios'));
  const cid = Number(run('INSERT INTO post_comments (post_id, user_id, body) VALUES (?,?,?)', id, user.id, body).lastInsertRowid);
  redirect(`${here}#c${cid}`);
}

/** Borra un comentario propio. */
export async function deleteComment(fd: FormData) {
  const user = await requireUser('/novedades');
  const id = Number(str(fd, 'id'));
  const c = Number.isInteger(id) ? get<{ post_id: number }>('SELECT post_id FROM post_comments WHERE id = ? AND user_id = ?', id, user.id) : undefined;
  if (!c) redirect(withParam(backOf(fd), 'error', '1'));
  run('DELETE FROM post_comments WHERE id = ? AND user_id = ?', id, user.id);
  redirect(withParam(`/novedades/${c.post_id}`, 'ok', 'comentario_borrado'));
}

/** «Me gusta»: uno por persona y publicación; pulsar otra vez lo quita. */
export async function toggleLike(fd: FormData) {
  const back = withParam(backOf(fd));
  const user = await requireUser(back);
  const id = Number(str(fd, 'post'));
  const post = getPost(id, user.id);
  if (!post) redirect(back);
  // Quien te ha bloqueado tampoco te deja dar «me gusta» a lo suyo (se avisa en la publicación).
  if (get('SELECT 1 FROM blocks WHERE user_id = ? AND blocked_id = ?', post.user_id, user.id)) redirect(withParam(`/novedades/${id}`, 'error', 'bloqueo_gusta'));
  if (!allow(`like:${user.id}`, 300, 3600)) redirect(back);
  const off = run('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?', id, user.id).changes;
  if (!off) run('INSERT OR IGNORE INTO post_likes (post_id, user_id) VALUES (?,?)', id, user.id);
  redirect(back);
}
