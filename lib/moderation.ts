import { all, get } from './db';
import type { User } from './auth';

// Quién modera. En desarrollo, además, la cuenta demo.
// En producción se identifican por su número de usuario (ADMIN_USER_IDS="1,7"), no por el nombre: un nombre
// se puede volver a registrar si la cuenta se borra, un número no se repite.
const adminIds = () => (process.env.ADMIN_USER_IDS ?? '').split(',').map((x) => Number(x.trim())).filter((n) => Number.isInteger(n) && n > 0);
export const isAdmin = (u: User | null | undefined) =>
  !!u && (adminIds().includes(u.id) || (process.env.NODE_ENV !== 'production' && u.username === 'demo'));

export const REPORT_KINDS = ['listing', 'user', 'deal'] as const;
export type ReportKind = (typeof REPORT_KINDS)[number];
export const KIND_NAME: Record<ReportKind, string> = { listing: 'Anuncio', user: 'Usuario', deal: 'Trato' };
/** Motivos de denuncia; se guardan tal cual y se traducen al mostrarlos. */
export const REPORT_REASONS = [
  'Falsificación o pieza que no es lo que dice',
  'Fraude o intento de estafa',
  'Contenido ilegal',
  'Acoso, insultos o amenazas',
  'Usa fotos o contenido que no son suyos',
  'Spam o publicidad',
  'Otro motivo',
];

export type Report = {
  id: number; kind: ReportKind; target_id: number; reporter_id: number | null; about_user_id: number | null; listing_id: number | null;
  reason: string; details: string | null; contact: string | null; status: string; resolution: string | null; action: string | null;
  created_at: string; resolved_at: string | null;
  reporter: string | null; about: string | null; about_suspended: number | null; car: string | null; listing_status: string | null;
};

export function reportsList(status: 'open' | 'closed') {
  return all<Report>(
    `SELECT r.*, ru.username reporter, au.username about, au.suspended about_suspended, c.name car, l.status listing_status
     FROM reports r LEFT JOIN users ru ON ru.id = r.reporter_id LEFT JOIN users au ON au.id = r.about_user_id
       LEFT JOIN listings l ON l.id = r.listing_id LEFT JOIN cars c ON c.id = l.car_id
     WHERE r.status ${status === 'open' ? "= 'open'" : "!= 'open'"} ORDER BY ${status === 'open' ? `(r.kind = 'deal') DESC, (r.reporter_id IS NULL AND r.kind != 'deal'), r.created_at ASC` : 'r.created_at DESC'} LIMIT 200`,
  );
}
/** ¿Hay una denuncia abierta contra este usuario por un trato en el que se indicó un pago? */
export const paidUnderReview = (userId: number) =>
  !!get(`SELECT 1 FROM reports r JOIN deals d ON d.id = r.target_id WHERE r.kind = 'deal' AND r.status = 'open' AND r.about_user_id = ? AND d.paid_at IS NOT NULL`, userId);
export const openReports = () => get<{ n: number }>(`SELECT COUNT(*) n FROM reports WHERE status = 'open'`)!.n;

/** Qué se está denunciando, para enseñárselo a quien denuncia antes de enviar. */
export function reportTarget(kind: ReportKind, id: number, viewerId?: number) {
  if (kind === 'listing') {
    const l = get<{ id: number; seller_id: number; seller: string; name: string }>(
      'SELECT l.id, l.seller_id, u.username seller, c.name FROM listings l JOIN users u ON u.id = l.seller_id JOIN cars c ON c.id = l.car_id WHERE l.id = ?', id);
    return l && { label: `${l.name} · @${l.seller}`, aboutUserId: l.seller_id, listingId: l.id, back: `/anuncio/${l.id}` };
  }
  if (kind === 'user') {
    const u = get<{ id: number; username: string }>('SELECT id, username FROM users WHERE id = ? AND deleted_at IS NULL', id);
    return u && { label: `@${u.username}`, aboutUserId: u.id, listingId: null, back: `/u/${encodeURIComponent(u.username)}` };
  }
  // Un trato solo lo puede denunciar quien participa en él; la denuncia es sobre la otra parte.
  if (!viewerId) return undefined;
  const d = get<{ id: number; listing_id: number; seller_id: number; buyer_id: number; seller: string; buyer: string; name: string }>(
    `SELECT d.id, d.listing_id, d.seller_id, d.buyer_id, s.username seller, b.username buyer, c.name
     FROM deals d JOIN users s ON s.id = d.seller_id JOIN users b ON b.id = d.buyer_id JOIN cars c ON c.id = d.car_id
     WHERE d.id = ? AND (d.seller_id = ? OR d.buyer_id = ?)`, id, viewerId, viewerId);
  if (!d) return undefined;
  const other = d.seller_id === viewerId ? { id: d.buyer_id, name: d.buyer } : { id: d.seller_id, name: d.seller };
  return { label: `${d.name} · @${other.name}`, aboutUserId: other.id, listingId: d.listing_id, back: `/tratos/${d.id}` };
}
