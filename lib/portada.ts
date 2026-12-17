import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { get, db } from './db';
import { TRIO } from './site';
import { fotosFicha } from './fotos.mjs';
import { wikiDeUrl } from './marcas.mjs';
import type { Car } from './queries';

type Blister = (typeof TRIO)[number];

/** La silueta se dibujó para esta foto en particular. El segundo enlace es la misma foto a tamaño completo. */
export function blisterSources(card:Blister) {
  const sources=[card.photo,card.photo.replace(/\/scale-to-width-down\/760$/,'')];
  const local='/hero/originales/'+card.ref+'.jpg';
  if(existsSync(join(/* turbopackIgnore: true */process.cwd(),'public',local))) sources.unshift(local);
  const copy=get<{version:string}>('SELECT version FROM cover_images WHERE code=?',card.ref);
  if(copy) sources.unshift('/foto/portada/'+card.ref+'?v='+encodeURIComponent(copy.version));
  return sources;
}

/** Solo para el blíster exacto, nunca como sustituto de la foto propia ni para una unidad suelta. */
export function listingPhotoProps(id:string,packaging:string|undefined,src:string|null) {
  const featured=packaging==='Blíster'?TRIO.find(row=>row.id===id):undefined;
  if (!featured) return {src};
  const [front,...alternatives]=blisterSources(featured);
  return {src:front,alternatives,vertical:true,contourHeight:featured.h};
}

/** La ficha web y la móvil abren exactamente el mismo cartón que muestra la portada. */
export function modelPhotos(car:Car) {
  const catalog=fotosFicha(db,car).map(f=>({...f,wiki:wikiDeUrl(f.page_url)}));
  const card=TRIO.find(row=>row.id===car.id);
  if (!card) return catalog;
  const file=card.photo.split('/revision')[0].split('/').pop()!;
  const [url,...alternatives]=blisterSources(card);
  const cover={
    url,alternatives,contourHeight:card.h,kind:'blister' as const,author:'Admiral747',licence:null,width:null,height:null,
    page_url:'https://hotwheels.fandom.com/wiki/File:'+file,wiki:'Hot Wheels Wiki',
  };
  return [cover,...catalog.filter(f=>f.kind==='suelto').slice(0,1)];
}
