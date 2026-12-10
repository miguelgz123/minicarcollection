import fs from 'node:fs';
import { get } from '@/lib/db';
import { dataPath } from '@/lib/paths.mjs';
import { sniff } from '@/lib/photo.mjs';

/** Foto de una publicación de la comunidad. Es pública, como la publicación, salvo que el autor se haya ido o esté suspendido.
 *  Sin caché compartida: una foto retirada deja de verse en cuanto se retira. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const row = Number.isInteger(id) && id > 0
    ? get<{ photo: string | null }>('SELECT p.photo FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ? AND u.suspended = 0 AND u.deleted_at IS NULL', id)
    : undefined;
  if (!row?.photo) return new Response('No encontrada', { status: 404 });
  try {
    const data = await fs.promises.readFile(dataPath('uploads', `post-${id}.webp`));
    return new Response(new Uint8Array(data), {
      headers: { 'Content-Type': sniff(data)?.type ?? 'application/octet-stream', 'Cache-Control': 'private, no-cache', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response('No encontrada', { status: 404 });
  }
}
