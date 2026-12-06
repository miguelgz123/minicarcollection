import crypto from 'node:crypto';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { get, run } from './db';
import { tokenHash } from './dbcore.mjs';

export type User = { id: number; username: string; location: string | null; public: number };
const COOKIE = 'g164_sid';

/** Tope de longitud: una contraseña enorme haría trabajar de más al servidor. */
export const MAX_PASS = 200;

export function hashPass(p: string) {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(p, salt, 32).toString('hex')}`;
}
export function verifyPass(p: string, stored: string) {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash || p.length > MAX_PASS) return false;
  const a = crypto.scryptSync(p, salt, 32);
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return (
    get<User>(
      `SELECT u.id, u.username, u.location, u.public FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND s.created_at > datetime('now', '-60 days') AND u.suspended = 0 AND u.deleted_at IS NULL`,
      tokenHash(token),
    ) ?? null
  );
});

export async function requireUser(next = '/garaje'): Promise<User> {
  const u = await currentUser();
  if (!u) redirect(`/login?next=${encodeURIComponent(next)}`);
  return u;
}

export async function startSession(userId: number) {
  const token = crypto.randomBytes(32).toString('hex');
  run(`DELETE FROM sessions WHERE created_at < datetime('now', '-60 days')`);
  run('INSERT INTO sessions (token, user_id) VALUES (?, ?)', tokenHash(token), userId);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 60 });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) run('DELETE FROM sessions WHERE token = ?', tokenHash(token));
  jar.delete(COOKIE);
}
