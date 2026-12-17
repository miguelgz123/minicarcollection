'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { get, run, tx } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { carUrl } from '@/lib/format';
import { audit } from '@/lib/commerce';
import { isAdmin } from '@/lib/moderation';
import { allow, safePath } from '@/lib/safe';
import { MAX_LISTS, MAX_LIST_ITEMS, SUGGEST_KINDS } from '@/lib/social';
import { marcaValida } from '@/lib/marcas.mjs';

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const myList = (id: number, userId: number) => get<{ id: number }>('SELECT id FROM lists WHERE id = ? AND user_id = ?', id, userId);

// ---------- listas ----------
export async function createList(fd: FormData) {
  const user = await requireUser('/listas');
  const name = str(fd, 'name').slice(0, 60);
  if (!name) redirect('/listas?error=nombre');
  if (get<{ n: number }>('SELECT COUNT(*) n FROM lists WHERE user_id = ?', user.id)!.n >= MAX_LISTS) redirect('/listas?error=limite');
  const r = run('INSERT INTO lists (user_id, name, public) VALUES (?,?,?)', user.id, name, fd.get('public') === '1' ? 1 : 0);
  redirect(`/lista/${Number(r.lastInsertRowid)}`);
}

/** Desde la ficha: guarda el coche en una lista existente o en una nueva, creada en el momento. */
export async function addToList(fd: FormData) {
  const carId = str(fd, 'car_id');
  const user = await requireUser(carUrl(carId));
  if (!get('SELECT 1 FROM cars WHERE id = ?', carId)) redirect('/catalogo');
  const fresh = str(fd, 'new').slice(0, 60);
  let listId = Number(str(fd, 'list'));
  const fail = (code: string) => redirect(`${carUrl(carId)}?lista=${code}#listas`);
  if (fresh) {
    if (get<{ n: number }>('SELECT COUNT(*) n FROM lists WHERE user_id = ?', user.id)!.n >= MAX_LISTS) fail('limite');
    listId = Number(run('INSERT INTO lists (user_id, name) VALUES (?,?)', user.id, fresh).lastInsertRowid);
  } else if (!myList(listId, user.id)) fail('elige');
  if (get<{ n: number }>('SELECT COUNT(*) n FROM list_items WHERE list_id = ?', listId)!.n >= MAX_LIST_ITEMS) fail('llena');
  run('INSERT OR IGNORE INTO list_items (list_id, car_id) VALUES (?,?)', listId, carId);
  revalidatePath(`/lista/${listId}`);
  redirect(`${carUrl(carId)}?lista=ok#listas`);
}

export async function removeFromList(fd: FormData) {
  const user = await requireUser('/listas');
  const listId = Number(str(fd, 'list'));
  if (myList(listId, user.id)) run('DELETE FROM list_items WHERE list_id = ? AND car_id = ?', listId, str(fd, 'car_id'));
  redirect(safePath(str(fd, 'back'), `/lista/${listId}`));
}

export async function updateList(fd: FormData) {
  const user = await requireUser('/listas');
  const listId = Number(str(fd, 'list'));
  const name = str(fd, 'name').slice(0, 60);
  if (myList(listId, user.id) && name) {
    run('UPDATE lists SET name = ?, note = ?, public = ? WHERE id = ?', name, str(fd, 'note').slice(0, 300) || null, fd.get('public') === '1' ? 1 : 0, listId);
  }
  redirect(`/lista/${listId}?ok=1`);
}

export async function deleteList(fd: FormData) {
  const user = await requireUser('/listas');
  const listId = Number(str(fd, 'list'));
  if (myList(listId, user.id)) tx(() => { run('DELETE FROM list_items WHERE list_id = ?', listId); run('DELETE FROM lists WHERE id = ?', listId); });
  redirect('/listas?ok=borrada');
}

// ---------- seguir ----------
export async function toggleFollow(fd: FormData) {
  const target = get<{ id: number; username: string }>('SELECT id, username FROM users WHERE id = ? AND deleted_at IS NULL AND suspended = 0', Number(str(fd, 'user')));
  if (!target) redirect('/usuarios');
  const back = `/u/${encodeURIComponent(target.username)}`;
  const user = await requireUser(back);
  if (user.id !== target.id) {
    const had = get('SELECT 1 FROM follows WHERE follower_id = ? AND followed_id = ?', user.id, target.id);
    if (had) run('DELETE FROM follows WHERE follower_id = ? AND followed_id = ?', user.id, target.id);
    else if (get<{ n: number }>('SELECT COUNT(*) n FROM follows WHERE follower_id = ?', user.id)!.n < 1000) {
      run('INSERT OR IGNORE INTO follows (follower_id, followed_id) VALUES (?,?)', user.id, target.id);
    }
  }
  redirect(safePath(str(fd, 'back'), back));
}

/** Bloquea o desbloquea: quien está bloqueado no puede abrir tratos contigo ni escribirte antes de un pago. */
export async function toggleBlock(fd: FormData) {
  const target = get<{ id: number; username: string }>('SELECT id, username FROM users WHERE id = ? AND deleted_at IS NULL', Number(str(fd, 'user')));
  if (!target) redirect('/usuarios');
  const back = `/u/${encodeURIComponent(target.username)}`;
  const user = await requireUser(back);
  if (user.id !== target.id) {
    const off = run('DELETE FROM blocks WHERE user_id = ? AND blocked_id = ?', user.id, target.id).changes;
    if (!off && get<{ n: number }>('SELECT COUNT(*) n FROM blocks WHERE user_id = ?', user.id)!.n < 1000) {
      run('INSERT OR IGNORE INTO blocks (user_id, blocked_id) VALUES (?,?)', user.id, target.id);
      run('DELETE FROM follows WHERE (follower_id = ? AND followed_id = ?) OR (follower_id = ? AND followed_id = ?)', user.id, target.id, target.id, user.id);
    }
  }
  redirect(back);
}

// ---------- avisos sobre el catálogo ----------
export async function suggest(fd: FormData) {
  const carId = str(fd, 'car_id') || null;
  const here = `/sugerir${carId ? `?coche=${encodeURIComponent(carId)}` : ''}`;
  const user = await requireUser(here);
  const kind = str(fd, 'kind');
  // La tabla de avisos no tiene columna de marca: el fabricante elegido va delante del texto.
  const marca = carId ? null : marcaValida(str(fd, 'marca'));
  const texto = str(fd, 'details');
  const details = (marca && texto.length >= 10 ? `[${marca}] ${texto}` : texto).slice(0, 1500);
  const url = str(fd, 'url').slice(0, 300);
  const sep = carId ? '&' : '?';
  if (!SUGGEST_KINDS.includes(kind) || details.length < 10 || (carId && !get('SELECT 1 FROM cars WHERE id = ?', carId))) redirect(`${here}${sep}error=1`);
  if (url && !/^https?:\/\/[^\s]+$/.test(url)) redirect(`${here}${sep}error=url`);
  if (!allow(`sug:${user.id}`, 20, 86400)) redirect(`${here}${sep}error=limite`);
  run('INSERT INTO suggestions (user_id, car_id, kind, details, url) VALUES (?,?,?,?,?)', user.id, carId, kind, details, url || null);
  redirect(`/sugerir?ok=1${carId ? `&coche=${encodeURIComponent(carId)}` : ''}`);
}

export async function resolveSuggestion(fd: FormData) {
  const user = await requireUser('/admin/sugerencias');
  if (!isAdmin(user)) redirect('/');
  const status = str(fd, 'status') === 'done' ? 'done' : 'dismissed';
  const id=Number(str(fd, 'id'));
  tx(()=>{
    if (run(`UPDATE suggestions SET status = ?, resolved_at = datetime('now') WHERE id = ? AND status = 'open'`,status,id).changes)
      audit(user.id,'suggestion.'+status,'#'+id,'');
  });
  redirect('/admin/sugerencias');
}
