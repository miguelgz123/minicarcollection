import { NextResponse, type NextRequest } from 'next/server';
import { searchModels } from '@/lib/queries';
import { slugDeMarca } from '@/lib/marcas.mjs';

/** Sugerencias del buscador de la cabecera: los modelos que mejor casan con lo escrito, cada uno con su marca (un
 * «Mustang» de Hot Wheels y uno de Matchbox son dos modelos distintos). */
export function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ q, total: 0, models: [] });
  const res = searchModels({ q, kind: 'car' });
  return NextResponse.json(
    {
      q, total: res.total,
      models: res.models.slice(0, 6).map((m) => ({ casting: m.casting, maker: m.maker, fab: slugDeMarca(m.maker) ?? null, n: m.n, miny: m.miny, maxy: m.maxy, image_url: m.image_url, color: m.color, offers: m.offers })),
    },
    { headers: { 'Cache-Control': 'private, max-age=60' } },
  );
}
