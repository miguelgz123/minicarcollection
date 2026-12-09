import { get } from '@/lib/db';
import { healthReport } from '@/lib/salud.mjs';

// Para el vigilante externo y para «deploy/actualizar.sh». Sin datos personales ni rutas.
//   200 «ok»                → todo bien
//   200 «aviso» + líneas    → la web va, pero algo pide atención (disco por encima del 80 %, copia de más de 26 h…)
//   503 «error»             → la base no contesta
// Con ?estricto=1 los avisos también dan 503: así un vigilante que solo mira el código los detecta.
export const dynamic = 'force-dynamic';

export function GET(req: Request) {
  const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' };
  try {
    get('SELECT 1');
  } catch {
    return new Response('error\nbase: no contesta\n', { status: 503, headers });
  }
  let report: ReturnType<typeof healthReport>;
  try {
    report = healthReport();
  } catch {
    report = { status: 'aviso', checks: [{ name: 'comprobaciones', ok: false, text: 'no se pudieron hacer' }] };
  }
  if (report.status === 'ok') return new Response('ok', { headers });
  const strict = new URL(req.url).searchParams.get('estricto') === '1';
  const body = ['aviso', ...report.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.text}`)].join('\n');
  return new Response(`${body}\n`, { status: strict ? 503 : 200, headers });
}
