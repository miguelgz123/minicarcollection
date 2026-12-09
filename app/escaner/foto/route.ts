import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { inApp, sameOrigin } from '@/lib/app-movil';
import { MAX_BYTES, MAX_LADO, FotoError, askClaude, cleanJpeg, giveBack, readLimited, limitsFrom, rankCars, takeQuota, MODELO } from '@/lib/escaner.mjs';

// Reconocimiento del coche suelto por foto (arquitectura §4.6). Solo desde la app.
// Entra un JPEG ya reducido en el móvil; sale la lista de coches del catálogo más parecidos.
// La foto no se guarda ni se registra: se limpia, se manda a Claude y se olvida.
//
// Respuestas: { ok: true, ids, ve, quedan } o { ok: false, error } con error =
//   sin_clave | login | tope_dia | tope_mes | tope_web | foto | ocupado | red | api
// El móvil traduce el error en un aviso (components/movil/cliente.tsx).

export const dynamic = 'force-dynamic';
const H = { 'Cache-Control': 'no-store' };
const no = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status, headers: H });

export async function POST(req: Request) {
  if (!(await inApp())) return new Response('Not found', { status: 404 });
  if (!sameOrigin(req)) return no('origen', 403);
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return no('sin_clave', 503);
  const user = await currentUser();
  if (!user) return no('login', 401);

  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES || !/^image\/jpeg\b/.test(req.headers.get('content-type') ?? '')) return no('foto', 413);
  // Se lee por trozos y se corta al pasar del tope, llegue o no la cabecera content-length.
  const raw = await readLimited(req.body, MAX_BYTES);
  if (!raw) return no('foto', 413);
  const clean = cleanJpeg(raw);
  if (!clean || clean.width > MAX_LADO || clean.height > MAX_LADO) return no('foto', 400);

  const q = takeQuota(db, user.id, limitsFrom(process.env));
  if (!q.ok) return no(`tope_${q.tope}`, 429);

  try {
    const { visto, usage } = await askClaude(clean.jpeg, { key, model: process.env.FOTO_MODELO || MODELO });
    const ids = rankCars(db, visto);
    // Solo números para vigilar el gasto: ni la foto ni lo que ha visto.
    console.info(`[foto] tokens ${usage.input}+${usage.output} candidatos ${ids.length}`);
    const ve = [visto.names[0], visto.color].filter(Boolean).join(' · ').slice(0, 80);
    return NextResponse.json({ ok: true, ids, ve, quedan: q.quedan }, { headers: H });
  } catch (e) {
    const code = e instanceof FotoError ? e.code : 'api';
    // Si Claude no ha contestado, la foto no cuenta.
    if (code === 'red' || code === 'ocupado' || code === 'clave' || code === 'saldo') giveBack(db, user.id);
    console.warn(`[foto] fallo: ${e instanceof Error ? e.message : 'desconocido'}`);
    return no(code === 'red' || code === 'ocupado' ? code : 'api', code === 'ocupado' ? 503 : 502);
  }
}
