import fs from 'node:fs';
import path from 'node:path';
import { HERO_CARS } from '@/lib/site';

/**
 * Herramienta de desarrollo: guarda en public/hero/ el recorte (WebP) de un coche de portada, hecho en
 * el navegador de quien prepara la lista. No existe en producción y solo acepta los coches de HERO_CARS.
 */
export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production') return new Response('No disponible', { status: 404 });
  const id = new URL(req.url).searchParams.get('id') ?? '';
  if (!HERO_CARS.includes(id)) return new Response('Coche no permitido', { status: 400 });
  const bytes = Buffer.from(await req.arrayBuffer());
  if (bytes.length < 500 || bytes.length > 600_000 || bytes.subarray(0, 4).toString('latin1') !== 'RIFF' || bytes.subarray(8, 12).toString('latin1') !== 'WEBP') {
    return new Response('Imagen no válida', { status: 400 });
  }
  const dir = path.join(process.cwd(), 'public', 'hero');
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(path.join(dir, `${id}.webp`), bytes);
  return Response.json({ ok: true, bytes: bytes.length });
}
