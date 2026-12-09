// Aviso en el teléfono cuando llega un mensaje o un paso en un trato (arquitectura §4.7, E1).
// Va a la vez que el correo de lib/notify.ts, pero con sus propias reglas: el teléfono avisa de cada mensaje
// (con un límite), el correo solo del primero hasta que se abre la conversación.
import { db, get } from './db';
import { allow } from './safe';
import { makeI18n, isLocale, type Locale } from './i18n/core';
import { sysText } from './deals';
import { loadAccount, pushTo } from './avisos-movil.mjs';

export async function pushDeal(dealId: number, fromUserId: number) {
  const acc = loadAccount(process.env);
  if (!acc) return; // Firebase sin configurar: no hay avisos al teléfono.
  const d = get<{ id: number; status: string; seller_id: number; buyer_id: number; name: string; buyer_seen: string | null; seller_seen: string | null }>(
    `SELECT d.id, d.status, d.seller_id, d.buyer_id, c.name, d.buyer_seen, d.seller_seen FROM deals d JOIN cars c ON c.id = d.car_id WHERE d.id = ?`, dealId);
  if (!d || (fromUserId !== d.seller_id && fromUserId !== d.buyer_id)) return;
  const toBuyer = fromUserId === d.seller_id;
  const to = toBuyer ? d.buyer_id : d.seller_id;
  const seen = toBuyer ? d.buyer_seen : d.seller_seen;
  // Con la conversación abierta delante (la ha mirado hace menos de un minuto) no hace falta avisar.
  if (seen && get(`SELECT 1 WHERE ? > datetime('now', '-1 minute')`, seen)) return;
  const r = get<{ lang: string | null }>(
    `SELECT lang FROM users WHERE id = ? AND notify_msgs = 1 AND suspended = 0 AND deleted_at IS NULL`, to);
  if (!r) return;
  if (!allow(`push:${fromUserId}:${to}`, 30, 86400) || !allow(`push:${to}`, 100, 86400)) return;
  const last = get<{ body: string; sender: string | null }>(
    `SELECT m.body, u.username sender FROM messages m LEFT JOIN users u ON u.id = m.sender_id WHERE m.deal_id = ? ORDER BY m.id DESC LIMIT 1`, dealId);
  const from = get<{ username: string }>('SELECT username FROM users WHERE id = ?', fromUserId)?.username ?? '';
  const { t } = makeI18n(isLocale(r.lang) ? (r.lang as Locale) : 'es', 'EUR', 1);
  // Como en el correo: el texto de un desconocido no se enseña hasta que el vendedor acepta el trato.
  const body = !last
    ? t('@{from} ha escrito o ha dado un paso en vuestro trato.', { from })
    : last.sender
      ? (d.status === 'open' ? t('@{from} te ha escrito.', { from }) : `@${last.sender}: ${last.body}`)
      : sysText(t, last.body);
  await pushTo(db, acc, to, { title: d.name, body, url: `/m/chat/${d.id}`, tag: `trato-${d.id}` });
}
