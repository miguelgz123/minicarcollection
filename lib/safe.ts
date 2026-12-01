import { headers } from 'next/headers';
import { get, run } from './db';

/** Ruta interna segura para redirigir: empieza por «/», sin «//», sin «\» ni caracteres de control (evita saltos a otra web). */
export const safePath = (n: unknown, fallback = '/') =>
  typeof n === 'string' && /^\/(?![/\\])[^\\\u0000-\u001f]*$/.test(n) ? n : fallback;

/** Parámetros de la URL con un solo valor cada uno (un parámetro repetido llega como lista y rompería `.trim()`). */
export function flat<T extends Record<string, unknown>>(sp: T): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : undefined]));
}

/** `decodeURIComponent` que no revienta con un «%» mal formado. */
export function decode(s: string) {
  try { return decodeURIComponent(s); } catch { return s; }
}

/** IP del cliente tal y como la pasa el proxy; solo se usa como clave de los límites de uso. */
export async function clientIp() {
  const h = await headers();
  return (h.get('x-forwarded-for') ?? '').split(',')[0].trim().slice(0, 60) || h.get('x-real-ip') || 'local';
}

/**
 * Límite de uso sencillo: `true` si la acción `key` aún no ha llegado a `max` veces en los últimos `seconds`.
 * Cada llamada cuenta. Los registros viejos se van borrando solos.
 */
export function allow(key: string, max: number, seconds: number) {
  const since = `-${Math.round(seconds)} seconds`;
  if (Math.random() < 0.02) run(`DELETE FROM throttle WHERE at < datetime('now', '-1 day')`);
  const n = get<{ n: number }>(`SELECT COUNT(*) n FROM throttle WHERE key = ? AND at > datetime('now', ?)`, key, since)!.n;
  if (n >= max) return false;
  run('INSERT INTO throttle (key) VALUES (?)', key);
  return true;
}
