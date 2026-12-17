import { get } from '@/lib/db';
import { sniff } from '@/lib/photo.mjs';

export async function GET(_: Request,{params}:{params:Promise<{id:string}>}) {
  const row=get<{image:Uint8Array}>(`SELECT a.image FROM avatars a JOIN users u ON a.user_id=u.id
    WHERE a.user_id=? AND u.deleted_at IS NULL AND u.suspended=0`,Number((await params).id));
  const media=row && sniff(Buffer.from(row.image));
  return row && media ? new Response(new Uint8Array(row.image),{headers:{
    'Content-Type':media.type,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff',
  }}) : new Response(null,{status:404});
}
