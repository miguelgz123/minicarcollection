import { availableListing } from './orders.mjs';
import { all, get } from './db';
import type { Car, Listing } from './queries';

// Listas propias, seguir a coleccionistas y avisos de datos que faltan en el catálogo.

// ---------- listas ----------
export const MAX_LISTS = 50;
export const MAX_LIST_ITEMS = 500;
export type CarList = { id: number; user_id: number; name: string; note: string | null; public: number; created_at: string; n: number; owner: string; cover: string | null; cover_color: string | null };

const LIST_SELECT = `SELECT l.*, u.username owner,
    (SELECT COUNT(*) FROM list_items i WHERE i.list_id = l.id) n,
    (SELECT c.image_url FROM list_items i JOIN cars c ON c.id = i.car_id WHERE i.list_id = l.id AND c.image_url IS NOT NULL ORDER BY i.added_at DESC LIMIT 1) cover,
    (SELECT c.color FROM list_items i JOIN cars c ON c.id = i.car_id WHERE i.list_id = l.id AND c.image_url IS NOT NULL ORDER BY i.added_at DESC LIMIT 1) cover_color
  FROM lists l JOIN users u ON u.id = l.user_id`;

export const listsOf = (userId: number, onlyPublic = false) =>
  all<CarList>(`${LIST_SELECT} WHERE l.user_id = ? ${onlyPublic ? 'AND l.public = 1' : ''} ORDER BY l.created_at DESC`, userId);
/** Una lista, si existe y quien mira puede verla: su dueño, o cualquiera si es pública. */
export function getList(id: number, viewerId?: number) {
  const l = get<CarList>(`${LIST_SELECT} WHERE l.id = ? AND u.deleted_at IS NULL AND u.suspended = 0`, id);
  return l && (l.public || l.user_id === viewerId) ? l : undefined;
}
export const listCars = (listId: number) =>
  all<Car>('SELECT c.* FROM list_items i JOIN cars c ON c.id = i.car_id WHERE i.list_id = ? ORDER BY i.added_at DESC, c.name', listId);
/** Las listas del usuario, marcando en cuáles está ya un coche (para la ficha). */
export const listsForCar = (userId: number, carId: string) =>
  all<{ id: number; name: string; has: number }>(
    'SELECT l.id, l.name, EXISTS (SELECT 1 FROM list_items i WHERE i.list_id = l.id AND i.car_id = ?) has FROM lists l WHERE l.user_id = ? ORDER BY l.name', carId, userId);

// ---------- seguir ----------
export const isFollowing = (followerId: number | undefined, followedId: number) =>
  !!followerId && !!get('SELECT 1 FROM follows WHERE follower_id = ? AND followed_id = ?', followerId, followedId);
export const followerCount = (userId: number) => get<{ n: number }>('SELECT COUNT(*) n FROM follows WHERE followed_id = ?', userId)!.n;
export type Followed = { id: number; username: string; location: string | null; public: number; selling: number; cars: number };
export const followingOf = (userId: number) =>
  all<Followed>(
    `SELECT u.id, u.username, u.location, u.public,
       (SELECT COUNT(*) FROM listings l WHERE l.seller_id = u.id AND ${availableListing()}) selling,
       (SELECT COALESCE(SUM(qty), 0) FROM garage g WHERE g.user_id = u.id) cars
     FROM follows f JOIN users u ON u.id = f.followed_id
     WHERE f.follower_id = ? AND u.deleted_at IS NULL AND u.suspended = 0 ORDER BY selling DESC, u.username`, userId);
/** Lo último que han puesto a la venta las personas a las que sigue el usuario. */
export const followFeed = (userId: number, limit = 24) =>
  all<Listing>(
    `SELECT l.*, u.username seller, u.location seller_location, u.public seller_public, NULL buyer,
       c.name, c.year, c.series, c.color, c.image_url, c.est_price, c.tier
     FROM listings l JOIN cars c ON c.id = l.car_id JOIN users u ON u.id = l.seller_id
     WHERE ${availableListing()} AND l.seller_id IN (SELECT followed_id FROM follows WHERE follower_id = ?)
       AND u.deleted_at IS NULL AND u.suspended = 0
     ORDER BY l.created_at DESC LIMIT ${limit}`, userId);

// ---------- avisos sobre el catálogo ----------
/** Tipos de aviso; se guardan tal cual y se traducen al mostrarlos. */
export const SUGGEST_KINDS = [
  'Falta una versión de este modelo',
  'Falta un coche que no está en el catálogo',
  'La foto no es de este coche',
  'Un dato está mal (año, serie, color…)',
  'Otra cosa',
];
export type Suggestion = { id: number; user_id: number | null; car_id: string | null; kind: string; details: string; url: string | null; status: string; created_at: string; author: string | null; car: string | null; year: number | null };
export const suggestionsList = (status: 'open' | 'closed') =>
  all<Suggestion>(
    `SELECT s.*, u.username author, c.name car, c.year FROM suggestions s LEFT JOIN users u ON u.id = s.user_id LEFT JOIN cars c ON c.id = s.car_id
     WHERE s.status ${status === 'open' ? "= 'open'" : "!= 'open'"} ORDER BY s.created_at ${status === 'open' ? 'ASC' : 'DESC'} LIMIT 300`);
export const openSuggestions = () => get<{ n: number }>(`SELECT COUNT(*) n FROM suggestions WHERE status = 'open'`)!.n;

/** ¿`userId` tiene bloqueado a `otherId`? */
export const isBlocked = (userId: number | undefined, otherId: number) => !!userId && !!get('SELECT 1 FROM blocks WHERE user_id = ? AND blocked_id = ?', userId, otherId);
