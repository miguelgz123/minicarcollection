import fs from 'node:fs';
import { get } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { dataPath } from '@/lib/paths.mjs';
import { sniff } from '@/lib/photo.mjs';

const photoPath = (gid: number) => dataPath('uploads', `${gid}.webp`);

/** Foto propia de un coche del garaje. La ve su dueño y, si el garaje es público, cualquiera. */
export async function GET(_: Request, { params }: { params: Promise<{ gid: string }> }) {
  const gid = Number((await params).gid);
  const row = Number.isInteger(gid)
    ? get<{ user_id: number; public: number; photo: string | null; suspended: number }>(
        'SELECT g.user_id, u.public, u.suspended, g.photo FROM garage g JOIN users u ON u.id = g.user_id WHERE g.id = ?', gid,
      )
    : undefined;
  if (!row?.photo || row.suspended) return new Response('No encontrada', { status: 404 });
  if (!row.public && (await currentUser())?.id !== row.user_id) return new Response('No encontrada', { status: 404 });
  try {
    const data = await fs.promises.readFile(photoPath(gid));
    return new Response(new Uint8Array(data), {
      headers: { 'Content-Type': sniff(data)?.type ?? 'application/octet-stream', 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response('No encontrada', { status: 404 });
  }
}
