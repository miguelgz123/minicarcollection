import fs from 'node:fs';
import path from 'node:path';
import { get } from '@/lib/db';

/** Foto real que el vendedor subió a su anuncio. Es pública, como el propio anuncio. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const row = Number.isInteger(id) ? get<{ photo: string | null }>(`SELECT photo FROM listings WHERE id = ? AND status IN ('active','reserved','sold')`, id) : undefined;
  if (!row?.photo) return new Response('No encontrada', { status: 404 });
  try {
    const data = await fs.promises.readFile(path.join(process.cwd(), 'data', 'uploads', `anuncio-${id}.webp`));
    return new Response(new Uint8Array(data), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response('No encontrada', { status: 404 });
  }
}
