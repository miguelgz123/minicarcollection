import { availableListing } from './orders.mjs';
import { all, get } from './db';

// Trato guiado asociado al pedido del vendedor.
// Cada trato es además la conversación entre comprador y vendedor sobre un anuncio.
export const STEPS = ['open', 'accepted', 'paid', 'shipped', 'received'] as const;
export type DealStatus = (typeof STEPS)[number] | 'cancelled' | 'declined';
export const STEP_LABEL: Record<string, string> = {
  open: 'Interesado', accepted: 'Reservado', paid: 'Pagado', shipped: 'Enviado', received: 'Recibido',
  cancelled: 'Cancelado', declined: 'Rechazado',
};
/** Los mensajes del sistema se guardan como «#paso|usuario» y se redactan al mostrarlos, en el idioma de quien lee. */
const SYS: Record<string, string> = {
  want: '@{who} quiere este coche.',
  accept: '@{who} ha aceptado. Revisa la reserva y paga desde el pedido.',
  buynow: '@{who} ha reservado el coche. El pago se completa desde el pedido.',
  stripe: 'Stripe ha confirmado el pago del pedido al vendedor.',
  simulated: 'Pago simulado. No se ha movido dinero.',
  groupcancel: 'Se ha cancelado la reserva de este pedido y se han liberado todas sus piezas.',
  refunded: 'Stripe ha confirmado el reembolso completo.',
  partial: 'Stripe ha confirmado un reembolso parcial. Consulta el pedido.',
  decline: '@{who} ha rechazado la solicitud.',
  paid: '@{who} indica que ha pagado.',
  shipped: '@{who} indica que lo ha enviado.',
  received: '@{who} confirma que lo ha recibido. Trato cerrado: ya podéis valoraros.',
  soldelsewhere: 'El coche se ha vendido a otro comprador.',
  cancel: '@{who} ha cancelado el trato.',
  cancelback: '@{who} ha cancelado el trato. El coche vuelve a estar a la venta.',
  rated: '@{who} ha dejado su valoración.',
  modclosed: 'El trato se ha cerrado por una decisión de moderación.',
  withdrawn: 'El vendedor ha retirado el anuncio.',
  cancelpaid: '@{who} ha cancelado con el pago ya indicado. Acordad aquí la devolución; lo revisará un moderador.',
  noship: '@{who} ha cerrado el trato porque no se marcó el envío. Lo revisará un moderador.',
  autonoship: 'El envío no se marcó dentro del plazo: el trato se cierra y lo revisará un moderador.',
  autoreceived: 'Ha pasado el plazo sin noticias del comprador: el trato se da por recibido. Ya podéis valoraros.',
  expired: 'El vendedor no ha respondido dentro del plazo: el trato se cancela.',
  expiredback: 'El pago no se marcó dentro del plazo: el trato se cancela y el coche vuelve a estar a la venta.',
  gone: 'El otro usuario ha cerrado su cuenta. El trato queda cancelado.',
};
export function sysText(t: (s: string, vars?: Record<string, string>) => string, body: string | null) {
  if (!body || body[0] !== '#') return body ?? '';
  const [code, who = ''] = body.slice(1).split('|');
  return SYS[code] ? t(SYS[code], { who }) : body;
}
/** ¿Se puede escribir? Cancelado tras un pago, solo mientras un moderador lo revisa: hay que acordar la devolución. */
export const chatOpen = (d: { id: number; status: string; paid_at: string | null }) =>
  (d.status !== 'cancelled' && d.status !== 'declined')
  || (!!d.paid_at && !!get(`SELECT 1 FROM reports WHERE kind = 'deal' AND target_id = ? AND status = 'open'`, d.id));
export const isClosed = (s: string) => s === 'received' || s === 'cancelled' || s === 'declined';

export type Deal = {
  order_id: number | null; tracking: string | null;
  id: number; listing_id: number; car_id: string; seller_id: number; buyer_id: number; price: number;
  status: DealStatus; created_at: string; updated_at: string; step_at: string | null; paid_at: string | null; buyer_seen: string | null; seller_seen: string | null;
  seller: string; buyer: string; seller_location: string | null; buyer_location: string | null;
  name: string; year: number | null; series: string | null; color: string | null; image_url: string | null;
  condition: string; packaging: string; photo: string | null;
  last_body: string | null; last_sys: number; last_at: string | null; unread: number;
};

const SELECT = (me: string) => `
  SELECT d.*, s.username seller, b.username buyer, s.location seller_location, b.location buyer_location,
    c.name, c.year, c.series, c.color, c.image_url, l.condition, l.packaging, l.photo,
    (SELECT body FROM messages m WHERE m.deal_id = d.id ORDER BY m.id DESC LIMIT 1) last_body,
    (SELECT sender_id IS NULL FROM messages m WHERE m.deal_id = d.id ORDER BY m.id DESC LIMIT 1) last_sys,
    (SELECT created_at FROM messages m WHERE m.deal_id = d.id ORDER BY m.id DESC LIMIT 1) last_at,
    (SELECT COUNT(*) FROM messages m WHERE m.deal_id = d.id AND (m.sender_id IS NULL OR m.sender_id != ${me})
       AND m.created_at > COALESCE(CASE WHEN d.buyer_id = ${me} THEN d.buyer_seen ELSE d.seller_seen END, '')) unread
  FROM deals d JOIN users s ON s.id = d.seller_id JOIN users b ON b.id = d.buyer_id
    JOIN cars c ON c.id = d.car_id JOIN listings l ON l.id = d.listing_id`;

export function dealsOf(userId: number) {
  const me = String(Number(userId));
  return all<Deal>(
    `${SELECT(me)} WHERE d.seller_id = ? OR d.buyer_id = ? ORDER BY COALESCE(last_at, d.updated_at) DESC`,
    userId, userId,
  );
}
export function getDeal(id: number, userId: number) {
  const me = String(Number(userId));
  return get<Deal>(`${SELECT(me)} WHERE d.id = ? AND (d.seller_id = ? OR d.buyer_id = ?)`, id, userId, userId);
}

export type Message = { id: number; deal_id: number; sender_id: number | null; sender: string | null; body: string; created_at: string };
export const messagesOf = (dealId: number) =>
  all<Message>(
    `SELECT * FROM (SELECT m.*, u.username sender FROM messages m LEFT JOIN users u ON u.id = m.sender_id WHERE m.deal_id = ? ORDER BY m.id DESC LIMIT 500) ORDER BY id`,
    dealId,
  );

/** Mensajes sin leer en todos los tratos del usuario (para el aviso de la barra superior). */
export function unreadCount(userId: number) {
  return get<{ n: number }>(
    `SELECT COUNT(*) n FROM messages m JOIN deals d ON d.id = m.deal_id
     WHERE (d.seller_id = ? OR d.buyer_id = ?) AND (m.sender_id IS NULL OR m.sender_id != ?)
       AND m.created_at > COALESCE(CASE WHEN d.buyer_id = ? THEN d.buyer_seen ELSE d.seller_seen END, '')`,
    userId, userId, userId, userId,
  )!.n;
}

// ---------- valoraciones ----------
export type Rating = { id: number; deal_id: number; from_id: number; to_id: number; stars: number; comment: string | null; created_at: string; author: string; car: string | null; role: string };
export type Score = { avg: number; n: number };

/** Nota media y número de valoraciones de varios usuarios. Solo cuentan tratos terminados. */
export function scores(userIds: number[]) {
  const m: Record<number, Score> = {};
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return m;
  for (const r of all<{ to_id: number; avg: number; n: number }>(
    `SELECT to_id, AVG(stars) avg, COUNT(*) n FROM ratings WHERE to_id IN (${ids.map(() => '?').join(',')}) GROUP BY to_id`, ...ids,
  )) m[r.to_id] = { avg: r.avg, n: r.n };
  return m;
}
export const ratingsFor = (userId: number, limit = 30) =>
  all<Rating>(
    // El texto de una cuenta suspendida no se enseña (vuelve si se levanta la suspensión).
    `SELECT r.id, r.deal_id, r.from_id, r.to_id, r.stars, r.created_at, CASE WHEN u.suspended = 1 THEN NULL ELSE r.comment END comment, u.username author, c.name car, CASE WHEN d.seller_id = r.to_id THEN 'vendedor' ELSE 'comprador' END role
     FROM ratings r JOIN users u ON u.id = r.from_id LEFT JOIN deals d ON d.id = r.deal_id LEFT JOIN cars c ON c.id = d.car_id
     WHERE r.to_id = ? ORDER BY r.created_at DESC LIMIT ${limit}`,
    userId,
  );
export const myRating = (dealId: number, userId: number) =>
  get<{ stars: number; comment: string | null }>('SELECT stars, comment FROM ratings WHERE deal_id = ? AND from_id = ?', dealId, userId);

/** Tratos terminados de un usuario, como vendedor y como comprador. */
export function dealStats(userId: number) {
  return get<{ sold: number; bought: number }>(
    `SELECT (SELECT COUNT(*) FROM deals WHERE seller_id = ? AND status = 'received') sold,
            (SELECT COUNT(*) FROM deals WHERE buyer_id = ? AND status = 'received') bought`,
    userId, userId,
  )!;
}

// ---------- usuarios ----------
export type Profile = {
  id: number; username: string; location: string | null; bio: string | null; public: number; created_at: string;
  cars: number; selling: number;
};
export function searchUsers(q: string, opts: { selling?: boolean; open?: boolean; shops?:boolean; country?:string; page?:number } = {}, limit = 48) {
  const where: string[] = ['u.deleted_at IS NULL', 'u.suspended = 0'];
  const params: (string | number)[] = [];
  if (q) {
    where.push('(u.username LIKE ? OR u.location LIKE ? OR m.shop_name LIKE ?)');
    params.push(...Array(3).fill(`%${q}%`));
  }
  if (opts.open) where.push('u.public = 1');
  if (opts.shops) where.push("u.seller_type='tienda'");
  if (opts.country) { where.push('m.country=?'); params.push(opts.country); }
  if (opts.selling) where.push(`EXISTS(SELECT 1 FROM listings l WHERE l.seller_id=u.id AND ${availableListing()})`);
  const from = `FROM users u LEFT JOIN merchants m ON u.id=m.user_id WHERE ${where.join(' AND ')}`;
  const total = get<{n:number}>(`SELECT COUNT(*) n ${from}`, ...params)!.n;
  const pages = Math.ceil(total/limit) || 1;
  const page = Math.max(1, Math.min(pages, opts.page || 1));
  const users = all<Profile & {seller_type:string; shop_name:string|null; country:string|null}>(
    `SELECT u.id, u.username, u.location, u.bio, u.public, u.created_at, u.seller_type, m.shop_name, m.country,
       CASE WHEN u.public=1 THEN (SELECT COALESCE(SUM(qty), 0) FROM garage g WHERE g.user_id = u.id) ELSE 0 END cars,
       (SELECT COUNT(*) FROM listings l WHERE l.seller_id = u.id AND ${availableListing()}) selling
     ${from} ORDER BY selling DESC, cars DESC, u.username LIMIT ? OFFSET ?`,
    ...params, limit, (page-1)*limit,
  );
  return {users,pages,page};
}
