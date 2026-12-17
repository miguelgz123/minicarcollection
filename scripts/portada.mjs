// Comprueba las tres fotografías exactas de portada. La descarga local explícita guarda los bytes originales.
// No cambia la base de datos ni sustituye archivos existentes. Solo se utiliza el CDN de Hot Wheels Wiki.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TRIO } from '../lib/site.ts';
import { fitsBlister } from '../lib/blister.mjs';
import { sniff } from '../lib/photo.mjs';

const dir=join(process.cwd(),'public','hero','originales');
const save=process.argv.includes('--guardar');
const offline=process.argv.includes('--local');
const references=new Set(['JCP14','JBY31','HYW59']);
const catalog=new Map();
const lines=await readFile(join('data','catalog','versions.ndjson'),'utf8');
for (const line of lines.split('\n')) {
  if(!/JCP14|JBY31|HYW59/.test(line)) continue;
  const data=JSON.parse(line);
  if(references.has(data.toyNumber)) catalog.set(data.id,data);
}
const editions={JCP14:['RLC Exclusive',null],JBY31:["Fast & Furious: Brian O'Conner",'3/5'],HYW59:['HW Exotics','4/5']};
const verify=(bytes,row)=>{
  const photo=sniff(bytes);
  if(!photo || photo.type!=='image/jpeg' || !fitsBlister(photo.w,photo.h,row.h))
    throw new Error('Las dimensiones o el tipo de la foto no corresponden a su contorno.');
  return photo.w+' × '+photo.h+' · SHA256 '+createHash('sha256').update(bytes).digest('hex');
};
for (const row of TRIO) {
  try {
    const url=new URL(row.photo);
    const item=catalog.get(row.id);
    const [series,number]=editions[row.ref]??[];
    if(!item || item.toyNumber!==row.ref || item.year!==2025 || item.series!==series || item.seriesNumber!==number)
      throw new Error('El año, la referencia o la edición no corresponden al catálogo de 2025.');
    console.log(item.name,'·',item.color,'·',item.series,number??'');
    const file=decodeURIComponent(url.pathname.split('/')[5]);
    const md5=createHash('md5').update(file).digest('hex');
    if(!references.delete(row.ref) || !file.endsWith('_'+row.ref+'.jpg') ||
       !row.id.includes('-'+row.ref.toLowerCase()+'-') || url.origin!=='https://static.wikia.nocookie.net' ||
       !url.pathname.startsWith('/hotwheels/images/'+md5[0]+'/'+md5.slice(0,2)+'/')) throw new Error('Referencia o ruta incoherente.');
    const path=join(dir,row.ref+'.jpg');
    const local=await readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e;});
    if(local) {console.log(row.ref,'· local ·',verify(local,row));continue;}
    if(offline){console.log(row.ref,'· referencia y ruta de la wiki correctas · sin copia local');continue;}
    const source=row.photo.replace('/scale-to-width-down/760','');
    const response=await fetch(source,{signal:AbortSignal.timeout(15000),redirect:'error',headers:{Accept:'image/jpeg'}});
    if(!response.ok) throw new Error('HTTP '+response.status);
    if(Number(response.headers.get('content-length'))>16_000_000) throw new Error('Archivo demasiado grande.');
    const bytes=Buffer.from(await response.arrayBuffer());
    const details=verify(bytes,row);
    if(save) {
      await mkdir(dir,{recursive:true});
      await writeFile(path,bytes,{flag:'wx'});
    }
    console.log(row.ref,save?'· guardada ·':'· disponible ·',details);
  } catch(e){
    console.error(row.ref,e.cause?.message??e.message);
    process.exitCode=1;
  }
}
if(references.size) throw new Error('Faltan referencias de la portada.');
