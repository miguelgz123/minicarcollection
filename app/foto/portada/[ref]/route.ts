import { get } from '@/lib/db';
import { sniff } from '@/lib/photo.mjs';
import { TRIO } from '@/lib/site';

export async function GET(req:Request,{params}:{params:Promise<{ref:string}>}) {
  const {ref}=await params;
  if (!TRIO.some(x=>x.ref===ref)) return new Response(null,{status:404});
  const version=new URL(req.url).searchParams.get('v');
  const copy=get<{image:Uint8Array}>('SELECT image FROM cover_images WHERE code=? AND version=?',ref,version);
  const info=copy && sniff(Buffer.from(copy.image));
  return copy && info?new Response(new Uint8Array(copy.image),{headers:{
    'Content-Type':info.type,'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff',
  }}):new Response(null,{status:404});
}
