// Avisos en el teléfono (arquitectura §4.7, E1): Firebase Cloud Messaging (FCM) para Android y para iOS.
// Sin Next: lo usan lib/push.ts, la ruta /avisos/movil y las pruebas.
//
// Para que funcione hace falta (trabajo/app/entrega.md):
//   - FCM_SERVICE_ACCOUNT: ruta al JSON de la cuenta de servicio de Firebase, fuera del repositorio.
//   - La app compilada con google-services.json (Android) y GoogleService-Info.plist (iOS), y la clave APNs
//     subida a Firebase. Sin eso, la app no pide permiso y aquí no hay teléfonos que avisar.
import crypto from 'node:crypto';
import fs from 'node:fs';

export const PLATFORMS = ['android', 'ios'];
/** Teléfonos por persona: los más viejos se borran al pasar de aquí. */
export const MAX_DEVICES = 10;

// La tabla push_devices la crea la migración 3 de lib/dbcore.mjs (no es `devices`, que es del inicio de sesión).

/** Un token de FCM: letras, números y unos pocos signos; nunca más de 4 KB. @param {unknown} t */
export const validToken = (t) => typeof t === 'string' && t.length >= 20 && t.length <= 4096 && /^[A-Za-z0-9_:\-.]+$/.test(t);

/**
 * Guarda (o pasa a esta persona) el token del teléfono. Un teléfono es de quien ha entrado el último.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} userId @param {string} token @param {string} platform
 */
export function saveDevice(db, userId, token, platform) {
  if (!validToken(token) || !PLATFORMS.includes(platform)) return false;
  db.prepare(`INSERT INTO push_devices (token, user_id, platform) VALUES (?, ?, ?)
    ON CONFLICT (token) DO UPDATE SET user_id = excluded.user_id, platform = excluded.platform, seen_at = datetime('now')`).run(token, userId, platform);
  db.prepare(`DELETE FROM push_devices WHERE user_id = ? AND token NOT IN
    (SELECT token FROM push_devices WHERE user_id = ? ORDER BY seen_at DESC, rowid DESC LIMIT ?)`).run(userId, userId, MAX_DEVICES);
  return true;
}

/**
 * Da de baja un token. Con `userId` solo borra si es de esa persona (la ruta pública no puede tocar los de otros);
 * sin él, borra sin más (lo usa pushTo cuando FCM da el token por muerto).
 * @param {import('node:sqlite').DatabaseSync} db @param {string} token @param {number} [userId]
 */
export const dropDevice = (db, token, userId) => (userId === undefined
  ? db.prepare('DELETE FROM push_devices WHERE token = ?').run(String(token))
  : db.prepare('DELETE FROM push_devices WHERE token = ? AND user_id = ?').run(String(token), userId)).changes > 0;

/** @param {import('node:sqlite').DatabaseSync} db @param {number} userId @returns {string[]} */
export const devicesOf = (db, userId) =>
  /** @type {{ token: string }[]} */ (db.prepare('SELECT token FROM push_devices WHERE user_id = ? ORDER BY seen_at DESC').all(userId)).map((r) => r.token);

// ---------------------------------------------------------------- FCM HTTP v1

/** @typedef {{ project_id: string, client_email: string, private_key: string, token_uri?: string }} Cuenta */

/** Lee la cuenta de servicio de FCM_SERVICE_ACCOUNT, o null si no está configurada. @param {Record<string, string | undefined>} env */
export function loadAccount(env) {
  const p = env.FCM_SERVICE_ACCOUNT;
  if (!p) return null;
  try {
    const j = JSON.parse(fs.readFileSync(p, 'utf8'));
    return j.project_id && j.client_email && j.private_key ? /** @type {Cuenta} */ (j) : null;
  } catch {
    return null;
  }
}

const b64u = (/** @type {Buffer | string} */ x) => Buffer.from(x).toString('base64url');

/** JWT firmado con la clave de la cuenta de servicio, para pedir un permiso de 1 hora a Google. @param {Cuenta} acc */
export function signedJwt(acc, now = Math.floor(Date.now() / 1000)) {
  const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64u(JSON.stringify({
    iss: acc.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: acc.token_uri || 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600,
  }));
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${head}.${claim}`), acc.private_key);
  return `${head}.${claim}.${b64u(sig)}`;
}

const g = /** @type {{ __hwFcm?: { email: string, token: string, until: number } }} */ (globalThis);

/** Permiso de Google para FCM; se guarda en memoria hasta 5 minutos antes de caducar. */
async function accessToken(/** @type {Cuenta} */ acc, /** @type {typeof fetch} */ f) {
  if (g.__hwFcm && g.__hwFcm.email === acc.client_email && g.__hwFcm.until > Date.now()) return g.__hwFcm.token;
  const r = await f(acc.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: signedJwt(acc) }),
  });
  if (!r.ok) throw new Error(`fcm token ${r.status}`);
  const j = await r.json();
  g.__hwFcm = { email: acc.client_email, token: String(j.access_token), until: Date.now() + (Number(j.expires_in ?? 3600) - 300) * 1000 };
  return g.__hwFcm.token;
}

/** Olvida el permiso guardado (para las pruebas). */
export const resetFcm = () => { delete g.__hwFcm; };

/**
 * Manda un aviso a todos los teléfonos de una persona. Los tokens que FCM da por muertos se borran.
 * Nunca lanza: un aviso que no sale no puede romper el envío del mensaje.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {Cuenta | null} acc
 * @param {number} userId
 * @param {{ title: string, body: string, url: string, tag?: string }} msg  url: ruta interna, p. ej. /m/chat/5
 * @param {{ fetch?: typeof fetch }} [o]
 * @returns {Promise<{ sent: number, dropped: number }>}
 */
export async function pushTo(db, acc, userId, msg, { fetch: f = fetch } = {}) {
  const out = { sent: 0, dropped: 0 };
  if (!acc) return out;
  const tokens = devicesOf(db, userId);
  if (!tokens.length) return out;
  let bearer;
  try { bearer = await accessToken(acc, f); } catch (e) { console.warn(`[avisos] ${e instanceof Error ? e.message : e}`); return out; }
  for (const token of tokens) {
    const message = {
      token,
      notification: { title: msg.title.slice(0, 120), body: msg.body.slice(0, 240) },
      data: { url: msg.url },
      android: { priority: 'high', collapse_key: msg.tag, notification: { tag: msg.tag, channel_id: 'mensajes' } },
      apns: { headers: msg.tag ? { 'apns-collapse-id': msg.tag.slice(0, 64) } : {}, payload: { aps: { sound: 'default', 'thread-id': msg.tag } } },
    };
    try {
      const r = await f(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(acc.project_id)}/messages:send`, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${bearer}` },
        body: JSON.stringify({ message }), signal: AbortSignal.timeout(10000),
      });
      if (r.ok) { out.sent++; continue; }
      const j = await r.json().catch(() => ({}));
      const code = String(j?.error?.details?.find?.((d) => d?.errorCode)?.errorCode ?? j?.error?.status ?? '');
      // Solo se borra el token cuando FCM dice que es él el que no vale (no por un fallo nuestro en el mensaje).
      const badToken = code === 'UNREGISTERED' || (code === 'INVALID_ARGUMENT' && /registration token/i.test(String(j?.error?.message ?? '')));
      if (r.status === 404 || badToken) { dropDevice(db, token); out.dropped++; }
      else console.warn(`[avisos] fcm ${r.status} ${code}`);
    } catch (e) {
      console.warn(`[avisos] fcm ${e instanceof Error ? e.name : e}`);
    }
  }
  return out;
}
