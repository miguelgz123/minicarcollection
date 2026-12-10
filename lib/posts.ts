import { all, get } from './db';

// Comunidad: publicaciones cortas con foto y coche opcionales, comentarios y «me gusta».
// Seguir a coleccionistas es lo de siempre (tabla follows, lib/social.ts y toggleFollow).
// Lo de usuarios borrados o suspendidos no se enseña, y quien mira no ve lo de las personas que ha bloqueado.

export const POST_MAX = 500;
export const COMMENT_MAX = 300;
export const FEED_PER = 20;

export type Post = {
  id: number; user_id: number; author: string; body: string; photo: string | null; created_at: string;
  car_id: string | null; from_garage: number;
  car_name: string | null; car_year: number | null; car_series: string | null; car_image: string | null; car_color: string | null; car_tier: string | null;
  likes: number; comments: number; liked: number;
};
export type PostComment = { id: number; post_id: number; user_id: number; author: string; body: string; created_at: string };

const SELECT = `SELECT p.id, p.user_id, u.username author, p.body, p.photo, p.created_at, p.car_id, (p.garage_id IS NOT NULL) from_garage,
    c.name car_name, c.year car_year, c.series car_series, c.image_url car_image, c.color car_color, c.tier car_tier,
    (SELECT COUNT(*) FROM post_likes k JOIN users ku ON ku.id = k.user_id WHERE k.post_id = p.id AND ku.deleted_at IS NULL AND ku.suspended = 0) likes,
    (SELECT COUNT(*) FROM post_comments m JOIN users mu ON mu.id = m.user_id WHERE m.post_id = p.id AND mu.deleted_at IS NULL AND mu.suspended = 0) comments,
    EXISTS (SELECT 1 FROM post_likes k WHERE k.post_id = p.id AND k.user_id = ?) liked
  FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN cars c ON c.id = p.car_id`;
/** Autor activo y no bloqueado por quien mira. */
const VISIBLE = `u.deleted_at IS NULL AND u.suspended = 0 AND p.user_id NOT IN (SELECT blocked_id FROM blocks WHERE user_id = ?)`;

export const postPhoto = (id: number, version: string) => `/foto/post/${id}?v=${encodeURIComponent(version)}`;

function page(where: string, params: (string | number)[], viewerId: number | undefined, asked: number) {
  const v = viewerId ?? 0;
  const total = get<{ n: number }>(`SELECT COUNT(*) n FROM posts p JOIN users u ON u.id = p.user_id WHERE ${VISIBLE} AND ${where}`, v, ...params)!.n;
  const pages = Math.max(1, Math.ceil(total / FEED_PER));
  const n = Math.min(pages, Math.max(1, Math.floor(asked) || 1));
  const posts = all<Post>(`${SELECT} WHERE ${VISIBLE} AND ${where} ORDER BY p.created_at DESC, p.id DESC LIMIT ${FEED_PER} OFFSET ${(n - 1) * FEED_PER}`, v, v, ...params);
  return { posts, total, page: n, pages };
}

/** Feed: «todo» (todas las publicaciones recientes) o «siguiendo» (las de quien sigue el usuario, y las suyas). */
export function feed(scope: 'todo' | 'siguiendo', viewerId: number | undefined, asked = 1) {
  if (scope === 'siguiendo') {
    if (!viewerId) return { posts: [] as Post[], total: 0, page: 1, pages: 1 };
    return page('(p.user_id = ? OR p.user_id IN (SELECT followed_id FROM follows WHERE follower_id = ?))', [viewerId, viewerId], viewerId, asked);
  }
  return page('1 = 1', [], viewerId, asked);
}
/** Publicaciones de un usuario, para su perfil. */
export const postsOf = (userId: number, viewerId: number | undefined, asked = 1) => page('p.user_id = ?', [userId], viewerId, asked);
export const postCount = (userId: number) => get<{ n: number }>('SELECT COUNT(*) n FROM posts WHERE user_id = ?', userId)!.n;

/** Una publicación, si quien mira puede verla. */
export function getPost(id: number, viewerId?: number) {
  if (!Number.isInteger(id) || id <= 0) return undefined;
  const v = viewerId ?? 0;
  return get<Post>(`${SELECT} WHERE ${VISIBLE} AND p.id = ?`, v, v, id);
}
export const commentsOf = (postId: number, viewerId?: number) =>
  all<PostComment>(
    `SELECT m.id, m.post_id, m.user_id, u.username author, m.body, m.created_at FROM post_comments m JOIN users u ON u.id = m.user_id
     WHERE m.post_id = ? AND u.deleted_at IS NULL AND u.suspended = 0 AND m.user_id NOT IN (SELECT blocked_id FROM blocks WHERE user_id = ?)
     ORDER BY m.created_at, m.id LIMIT 500`, postId, viewerId ?? 0);

/** Coches del garaje del usuario para enlazar uno a la publicación (los más recientes primero). */
export const garageChoices = (userId: number) =>
  all<{ gid: number; name: string; year: number | null }>(
    'SELECT g.id gid, c.name, c.year FROM garage g JOIN cars c ON c.id = g.car_id WHERE g.user_id = ? ORDER BY g.created_at DESC, g.id DESC LIMIT 300', userId);

/** El coche del catálogo de un enlace pegado («https://…/coche/abc», «/coche/abc» o el propio identificador). */
export function carFromLink(s: string) {
  const raw = s.trim();
  if (!raw || raw.length > 300) return undefined;
  const m = raw.match(/\/coche\/([^/?#\s]+)/);
  let id = m ? m[1] : raw;
  try { id = decodeURIComponent(id); } catch { return undefined; }
  return get<{ id: string; name: string }>('SELECT id, name FROM cars WHERE id = ?', id);
}

/** Texto de una publicación o comentario: sin caracteres de control, con saltos de línea razonables. */
export function cleanText(s: string) {
  return s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
