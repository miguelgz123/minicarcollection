import { NextResponse, type NextRequest } from 'next/server';
import { searchModels } from '@/lib/queries';

/** Sugerencias del buscador de la cabecera: los modelos que mejor casan con lo escrito. */
export function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ q, total: 0, models: [] });
  const res = searchModels({ q, kind: 'car' });
  return NextResponse.json(
    {
      q, total: res.total,
      models: res.models.slice(0, 6).map((m) => ({ casting: m.casting, n: m.n, miny: m.miny, maxy: m.maxy, image_url: m.image_url, color: m.color, offers: m.offers })),
    },
    { headers: { 'Cache-Control': 'private, max-age=60' } },
  );
}
