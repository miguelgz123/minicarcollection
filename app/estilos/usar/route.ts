import { NextResponse, type NextRequest } from 'next/server';
import { TEMA_BASE, TEMA_COOKIE, isTema } from '@/lib/estilo';

/** Prueba un estilo de ejemplo en toda la web; con el de la web (o cualquier otro valor) se deja de probar. */
export function GET(req: NextRequest) {
  if (process.env.NODE_ENV === 'production') return new NextResponse('No encontrado', { status: 404 });
  const e = req.nextUrl.searchParams.get('e');
  const res = NextResponse.redirect(new URL(isTema(e) ? '/' : '/estilos', req.url));
  if (isTema(e) && e !== TEMA_BASE) res.cookies.set(TEMA_COOKIE, e, { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 * 30 });
  else res.cookies.delete(TEMA_COOKIE);
  return res;
}
