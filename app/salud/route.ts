import { get } from '@/lib/db';

export const dynamic = 'force-dynamic';

/** Para el vigilante del servidor: responde si la web está en pie y la base contesta. */
export function GET() {
  try {
    get('SELECT 1');
    return new Response('ok', { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return new Response('error', { status: 503 });
  }
}
