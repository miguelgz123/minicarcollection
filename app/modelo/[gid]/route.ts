import fs from 'node:fs';
import { get } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { modelFile, modelState } from '@/lib/model3d';

/**
 * Modelo 3D (.glb) de un coche del garaje; con `?estado` devuelve solo el estado de la generación.
 * Lo ve su dueño y, si el garaje es público, cualquiera.
 */
export async function GET(req: Request, { params }: { params: Promise<{ gid: string }> }) {
  const gid = Number((await params).gid);
  const row = Number.isInteger(gid)
    ? get<{ user_id: number; public: number }>('SELECT g.user_id, u.public FROM garage g JOIN users u ON u.id = g.user_id WHERE g.id = ?', gid)
    : undefined;
  const mine = !!row && (await currentUser())?.id === row.user_id;
  if (!row || (!row.public && !mine)) return new Response('No encontrado', { status: 404 });

  if (new URL(req.url).searchParams.has('estado')) {
    return Response.json(modelState(gid), { headers: { 'Cache-Control': 'no-store' } });
  }
  if (modelState(gid).state !== 'ready') return new Response('No encontrado', { status: 404 });
  try {
    const data = await fs.promises.readFile(modelFile(gid));
    return new Response(new Uint8Array(data), {
      headers: { 'Content-Type': 'model/gltf-binary', 'Cache-Control': 'private, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
    });
  } catch {
    return new Response('No encontrado', { status: 404 });
  }
}
