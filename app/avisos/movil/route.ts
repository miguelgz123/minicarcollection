import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { PUSH_COOKIE, currentUser } from '@/lib/auth';
import { allow } from '@/lib/safe';
import { inApp, sameOrigin } from '@/lib/app-movil';
import { dropDevice, saveDevice } from '@/lib/avisos-movil.mjs';

// Alta y baja del teléfono para los avisos (arquitectura §4.7). La llama la app (components/movil/nativo.ts):
//   POST   { token, platform }  con sesión iniciada: guarda el token de FCM de este teléfono para esta persona.
//   DELETE { token }            con sesión iniciada: da de baja un token de esta persona (solo los suyos).
// Al salir de la cuenta la baja es inmediata y no la hace el móvil: POST deja el token en una cookie y
// endSession (lib/auth.ts) lo borra con la sesión. La tabla push_devices viene de la migración 3 (lib/dbcore.mjs).

export const dynamic = 'force-dynamic';
const H = { 'Cache-Control': 'no-store' };
const cookie = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' } as const;

async function body(req: Request): Promise<{ token?: unknown; platform?: unknown }> {
  if (Number(req.headers.get('content-length') ?? 0) > 8192) return {};
  try { const j = await req.json(); return j && typeof j === 'object' ? j : {}; } catch { return {}; }
}

export async function POST(req: Request) {
  if (!(await inApp())) return new Response('Not found', { status: 404 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403, headers: H });
  const user = await currentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401, headers: H });
  if (!allow(`pushreg:${user.id}`, 20, 86400)) return NextResponse.json({ ok: false }, { status: 429, headers: H });
  const { token, platform } = await body(req);
  const ok = saveDevice(db, user.id, String(token ?? ''), String(platform ?? ''));
  const res = NextResponse.json({ ok }, { status: ok ? 200 : 400, headers: H });
  if (ok) res.cookies.set(PUSH_COOKIE, String(token), { ...cookie, maxAge: 60 * 60 * 24 * 365 });
  return res;
}

export async function DELETE(req: Request) {
  if (!(await inApp())) return new Response('Not found', { status: 404 });
  if (!sameOrigin(req)) return NextResponse.json({ ok: false }, { status: 403, headers: H });
  const user = await currentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401, headers: H });
  const { token } = await body(req);
  const ok = dropDevice(db, String(token ?? ''), user.id);
  const res = NextResponse.json({ ok }, { headers: H });
  res.cookies.set(PUSH_COOKIE, '', { ...cookie, maxAge: 0 });
  return res;
}
