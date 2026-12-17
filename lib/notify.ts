import { availableListing } from './orders.mjs';
import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { all, get, run } from './db';
import { tokenHash } from './dbcore.mjs';
import { sysText } from './deals';
import { isLocale, makeI18n, type Locale } from './i18n/core';
import { sendMail } from './mail';
import { allow, used } from './safe';
import { SITE } from './site';

// Avisos por correo. Solo se escribe a quien ha dado un correo, lo ha verificado y mantiene el aviso activado.
// Los textos van en el idioma que tenía el usuario al guardar su correo.

export const newToken = () => crypto.randomBytes(24).toString('hex');
/** Un solo correo, sin comas, comillas ni paréntesis: el servidor de correo los leería como varios destinatarios. */
export const validEmail = (s: string) => s.length <= 120 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(s);
/** Clave del tope de correos por dirección: «ana+1@x.es» y «ana+2@x.es» son el mismo buzón. */
export const mailKey = (s: string) => `mailto:${s.toLowerCase().replace(/\+[^@]*(?=@)/, '')}`;
/**
 * Tope diario de avisos de toda la web, para no agotar el proveedor ni quemar el dominio. Va por clases, para que una
 * no deje sin correo a las otras; las contraseñas no cuentan aquí.
 */
const SHARE = { deseos: 0.35, tratos: 0.45, cierres: 0.2 };
function budget(kind: keyof typeof SHARE) {
  const max = Math.max(1, Math.floor((Number(process.env.MAIL_ALERTS_PER_DAY) || 250) * SHARE[kind]));
  const ok = allow(`avisos:${kind}`, max, 86400);
  const n = used(`avisos:${kind}`, 86400);
  if (!ok || n === Math.ceil(max * 0.8)) console.warn(`[mail] avisos de ${kind}: ${n} de ${max} hoy${ok ? '' : ' (tope: no se envía)'}`);
  return ok;
}
/** Cuántos correos puede provocar hoy un usuario. Las cuentas recientes, menos: así no se gasta el tope con cuentas creadas a propósito. */
function senderOk(userId: number, kind: 'deseos' | 'tratos') {
  const old = !!get(`SELECT 1 FROM users WHERE id = ? AND created_at < datetime('now', '-7 days')`, userId);
  return allow(`de:${kind}:${userId}`, kind === 'deseos' ? (old ? 40 : 10) : old ? 20 : 8, 86400);
}

/** Dirección pública de la web para los enlaces de los correos: SITE_URL o, si no, la de la petición en curso. */
export async function baseUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, '');
  // En producción la dirección no se deduce de la petición (se podría falsear): sin SITE_URL no se envían avisos.
  if (process.env.NODE_ENV === 'production') { console.error('[mail] falta SITE_URL: no se envían correos'); return ''; }
  const h = await headers();
  return `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost'}`;
}

type Rcpt = { id: number; username: string; email: string; lang: string | null; unsub_token: string };
const tr = (lang: string | null) => makeI18n(isLocale(lang) ? (lang as Locale) : 'es', 'EUR', 1);
const foot = (t: (s: string, v?: Record<string, string>) => string, base: string, r: Rcpt) =>
  `\n\n--\n${t('Recibes este correo porque activaste los avisos en {site}.', { site: SITE.name })}\n${t('Dejar de recibirlos: {url}', { url: `${base}/avisos/baja?t=${r.unsub_token}` })}`;

/** Guarda un correo pendiente de confirmar y envía el enlace de verificación. */
export async function startEmail(userId: number, email: string, lang: string, base: string) {
  const token = newToken();
  run(`UPDATE users SET email_pending = ?, email_token = ?, email_sent_at = datetime('now'), lang = ?, unsub_token = COALESCE(unsub_token, ?) WHERE id = ?`,
    email, token, lang, newToken(), userId);
  return mailVerification(email, lang, token, base);
}

const account = (id: number) => get<{ username: string; email: string | null; lang: string | null }>('SELECT username, email, lang FROM users WHERE id = ? AND deleted_at IS NULL', id);

/** Enlace para cambiar la contraseña. Es un correo del servicio: no depende de los avisos. */
export async function mailReset(userId: number, base: string) {
  const u = account(userId);
  if (!base || !u?.email) return false;
  const token = newToken();
  run('INSERT INTO resets (token_hash, user_id) VALUES (?, ?)', tokenHash(token), userId);
  const { t } = tr(u.lang);
  return sendMail({
    to: u.email,
    subject: t('Cambia tu contraseña en {site}', { site: SITE.name }),
 
     text: `${t('Hola, @{name}:', { name: u.username })}\n\n${t('Abre este enlace para elegir una contraseña nueva. Vale una hora y solo se puede usar una vez:')}\n\n${base}/recuperar?t=${token}\n\n${t('Si no lo has pedido tú, ignora este mensaje: tu contraseña no cambia.')}`,
  });
}

export async function mailPasswordChanged(userId: number, base: string) {
  const u = account(userId);
  if (!base || !u?.email) return false;
  const { t } = tr(u.lang);
  return sendMail({
    to: u.email,
    subject: t('Tu contraseña de {site} ha cambiado', { site: SITE.name }),
    text: `${t('Hola, @{name}:', { name: u.username })}\n\n${t('Se acaba de cambiar la contraseña de tu cuenta y se han cerrado las sesiones abiertas. Si no has sido tú, recupérala aquí:')}\n\n${base}/recuperar`,
  });
}

/** Aviso de seguridad a la dirección anterior cuando se pide cambiar, se cambia o se quita el correo de la cuenta. */
export async function mailEmailChange(userId: number, old: string, base: string) {
  const u = account(userId);
  if (!base || !u) return false;
  const { t } = tr(u.lang);
  return sendMail({
    to: old,
    subject: t('Cambio de correo en tu cuenta de {site}', { site: SITE.name }),
    text: `${t('Hola, @{name}:', { name: u.username })}\n\n${t('Se ha pedido cambiar o quitar el correo de tu cuenta. Si no has sido tú, entra y cambia la contraseña ahora: eso anula el cambio si aún no se ha confirmado.')}\n\n${base}/cuenta#clave`,
  });
}

/** Un trato se ha cerrado sin que lo haga una de las partes (plazo o moderación): se avisa a las dos. Sin petición en curso: usa SITE_URL. */
export async function mailDealClosed(dealId: number) {
  const base = process.env.SITE_URL?.replace(/\/$/, '') ?? '';
  if (!base) return;
  const d = get<{ name: string; body: string }>(
    `SELECT c.name, (SELECT body FROM messages m WHERE m.deal_id = d.id AND m.sender_id IS NULL ORDER BY m.id DESC LIMIT 1) body FROM deals d JOIN cars c ON c.id = d.car_id WHERE d.id = ?`, dealId);
  const rcpts = all<Rcpt>(
    `SELECT u.id, u.username, u.email, u.lang, u.unsub_token FROM users u JOIN deals d ON u.id IN (d.buyer_id, d.seller_id)
     WHERE d.id = ? AND u.email IS NOT NULL AND u.notify_msgs = 1 AND u.suspended = 0 AND u.deleted_at IS NULL`, dealId);
  for (const r of d ? rcpts : []) {
    if (!budget('cierres')) return;
    const { t } = tr(r.lang);
    await sendMail({
      to: r.email,
      subject: t('Novedades en tu trato por {car}', { car: d!.name }),
      text: `${t('Hola, @{name}:', { name: r.username })}\n\n${sysText(t, d!.body)}\n\n${base}/tratos/${dealId}${foot(t, base, r)}`,
    });
  }
}

export async function mailVerification(to: string, lang: string, token: string, base: string) {
  if (!base) return false;
  const { t } = tr(lang);
  return sendMail({
    to,
    subject: t('Confirma tu correo en {site}', { site: SITE.name }),
    text: `${t('Abre este enlace para confirmar que este correo es tuyo:')}\n\n${base}/cuenta/verificar?t=${token}\n\n${t('Si no lo has pedido tú, ignora este mensaje.')}`,
  });
}

/** Un coche deseado ya tiene vendedor: se avisa a quienes lo tienen en su lista de deseos. */
export async function notifyWish(listingId: number, base: string) {
  if (!base) return;
  const l = get<{ id: number; seller_id: number; car_id: string; price: number; name: string; year: number | null; seller: string }>(
    `SELECT l.id, l.seller_id, l.car_id, l.price, c.name, c.year, u.username seller FROM listings l JOIN cars c ON c.id = l.car_id JOIN users u ON u.id = l.seller_id WHERE l.id = ? AND ${availableListing()}`, listingId);
  if (!l) return;
  const rcpts = all<Rcpt>(
    `SELECT u.id, u.username, u.email, u.lang, u.unsub_token FROM wishlist w JOIN users u ON u.id = w.user_id
     WHERE w.car_id = ? AND u.id != ? AND u.email IS NOT NULL AND u.notify_wish = 1 AND u.suspended = 0 AND u.deleted_at IS NULL LIMIT 500`, l.car_id, l.seller_id);
  for (const r of rcpts) {
    // Volver a publicar el mismo coche no vuelve a avisar, y nadie recibe más de cinco avisos de deseos al día.
    const key = `wish:${r.id}:${l.car_id}`;
    if (used(key, 7 * 86400) || used(`wishday:${r.id}`, 86400) >= 5 || get('SELECT 1 FROM blocks WHERE user_id = ? AND blocked_id = ?', r.id, l.seller_id)) continue;
    // Primero los topes generales: si no queda presupuesto, el aviso de este usuario no se da por hecho.
    if (!senderOk(l.seller_id, 'deseos') || !budget('deseos')) return;
    allow(key, 1, 7 * 86400);
    allow(`wishday:${r.id}`, 5, 86400);
    const { t, money } = tr(r.lang);
    const car = [l.name, l.year].filter(Boolean).join(' ');
    await sendMail({
      to: r.email,
      subject: t('Ya venden un coche de tu lista de deseos: {car}', { car }),
      text: `${t('Hola, @{name}:', { name: r.username })}\n\n${t('@{seller} acaba de poner a la venta {car} por {price}.', { seller: l.seller, car, price: money(l.price) })}\n\n${base}/anuncio/${l.id}${foot(t, base, r)}`,
    });
  }
}

/**
 * Novedad en un trato (mensaje o cambio de paso): se avisa a la otra parte, una sola vez hasta que abra la
 * conversación, para no mandar un correo por cada mensaje.
 */
export async function notifyDeal(dealId: number, fromUserId: number, base: string) {
  const d = get<{ id: number; status: string; seller_id: number; buyer_id: number; name: string; buyer_seen: string | null; seller_seen: string | null; buyer_mailed_at: string | null; seller_mailed_at: string | null }>(
    `SELECT d.id, d.status, d.seller_id, d.buyer_id, c.name, d.buyer_seen, d.seller_seen, d.buyer_mailed_at, d.seller_mailed_at FROM deals d JOIN cars c ON c.id = d.car_id WHERE d.id = ?`, dealId);
  if (!base || !d || (fromUserId !== d.seller_id && fromUserId !== d.buyer_id)) return;
  const toBuyer = fromUserId === d.seller_id;
  const seen = toBuyer ? d.buyer_seen : d.seller_seen;
  const mailed = toBuyer ? d.buyer_mailed_at : d.seller_mailed_at;
  if (mailed && (!seen || mailed > seen)) return;
  // Con la conversación abierta delante no hace falta un correo.
  if (seen && get(`SELECT 1 WHERE ? > datetime('now', '-2 minutes')`, seen)) return;
  const r = get<Rcpt>(
    `SELECT id, username, email, lang, unsub_token FROM users WHERE id = ? AND email IS NOT NULL AND notify_msgs = 1 AND suspended = 0 AND deleted_at IS NULL`, toBuyer ? d.buyer_id : d.seller_id);
  if (!r) return;
  const to = toBuyer ? d.buyer_id : d.seller_id;
  if (!allow(`dealmail:${fromUserId}:${to}`, 6, 86400) || !senderOk(fromUserId, 'tratos') || !budget('tratos')) return;
  const last = get<{ body: string; sender: string | null }>(
    `SELECT m.body, u.username sender FROM messages m LEFT JOIN users u ON u.id = m.sender_id WHERE m.deal_id = ? ORDER BY m.id DESC LIMIT 1`, dealId);
  const from = get<{ username: string }>('SELECT username FROM users WHERE id = ?', fromUserId)?.username ?? '';
  const { t } = tr(r.lang);
  // El texto de un desconocido no viaja por correo hasta que el vendedor acepta: evita usarlo para colar enlaces.
  const preview = last && !(last.sender && d.status === 'open') ? (last.sender ? `@${last.sender}: ${last.body}` : sysText(t, last.body)).slice(0, 300) : '';
  run(`UPDATE deals SET ${toBuyer ? 'buyer_mailed_at' : 'seller_mailed_at'} = datetime('now', '+2 seconds') WHERE id = ?`, dealId);
  await sendMail({
    to: r.email,
    subject: t('Novedades en tu trato por {car}', { car: d.name }),
    text: `${t('Hola, @{name}:', { name: r.username })}\n\n${t('@{from} ha escrito o ha dado un paso en vuestro trato por {car}.', { from, car: d.name })}\n\n${preview}\n\n${base}/tratos/${d.id}\n\n${t('No recibirás más correos de este trato hasta que abras la conversación.')}${foot(t, base, r)}`,
  });
}
