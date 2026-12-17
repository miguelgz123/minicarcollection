// Ensayo local y desechable del arranque con requisitos de producción. Requiere npm run build.
// Nunca lee la base de desarrollo, publica páginas ni llama a proveedores.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { spawn,execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { SCHEMA_VERSION } from '../lib/dbcore.mjs';

const root=mkdtempSync(join(tmpdir(),'mcc-ensayo-'));
const port=3257;
const origin='http://127.0.0.1:'+port;
const data=join(root,'nuevo'),restore=join(root,'restaurado'),backup=join(root,'copias');
const env={
  PATH:process.env.PATH,NODE_ENV:'production',PRUEBA_LOCAL:'',NEXT_TELEMETRY_DISABLED:'1',
  SITE_URL:'https://mcc.example',SMTP_URL:'smtp://127.0.0.1:1',MAIL_FROM:'mcc@example.org',
  LEGAL_OWNER:'Prueba local',LEGAL_EMAIL:'mcc@example.org',LEGAL_ADDRESS:'Prueba',LEGAL_TAX_ID:'Prueba',LEGAL_HOSTING:'Local',
  DATA_DIR:data,BACKUP_DIR:backup,BACKUP_KEY:randomBytes(32).toString('base64'),
  ADMIN_USER_IDS:'',STRIPE_LIVE:'0',STRIPE_SECRET_KEY:'',STRIPE_WEBHOOK_SECRET:'',STRIPE_CONNECT_WEBHOOK_SECRET:'',
  EBAY_CLIENT_ID:'',EBAY_CLIENT_SECRET:'',PRECIOS_EBAY_AGREGADOS:'0',FAL_KEY:'',FEATURE_3D:'0',
};
const script=(name,...args)=>execFileSync(process.execPath,['scripts/'+name+'.mjs',...args],{env,stdio:'inherit'});
const verify=dir=>{
  const db=new DatabaseSync(join(dir,'app.db'),{readOnly:true});
  try {
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,SCHEMA_VERSION);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.equal(db.prepare('SELECT count(DISTINCT maker) n FROM cars').get().n,9);
    for(const table of ['users','payment_orders','deals','listings','merchants','sessions'])
      assert.equal(db.prepare('SELECT count(*) n FROM '+table).get().n,0,table);
    return db.prepare('SELECT count(*) n FROM cars').get().n;
  } finally {db.close();}
};
let server;
try{
  script('base-produccion',data);
  const versions=verify(data);
  script('backup');
  const copy=readdirSync(backup).find(f=>f.endsWith('.hwb'));
  assert.ok(copy);
  script('restore',join(backup,copy),restore);
  assert.equal(verify(restore),versions);
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',String(port)],
    {env:{...env,DATA_DIR:restore},stdio:['ignore','pipe','inherit']});
  let ready=false;
  server.stdout.on('data',data=>{if(/Ready|Local:|ready|Started/i.test(data.toString()))ready=true;});
  let status;
  for(let i=0;i<120 && !status;i++){
    if(server.exitCode!==null) throw Error('Se cerró el servidor del ensayo.');
    if (ready) status=await fetch(origin+'/salud?estricto=1').catch(()=>undefined);
    if(!status) await delay(150);
  }
  assert.equal(status?.status,200);
  assert.equal((await status.text()).trim(),'ok');
  const page=async path=>{
    const response=await fetch(origin+path,{headers:{'accept-language':'es'}});
    assert.equal(response.status,200,path);
    return response.text();
  };
  const home=await page('/');
  for(const code of ['JCP14','JBY31','HYW59']) assert.ok(home.includes(code+'.jpg/revision/latest/scale-to-width-down/760'),code);
  assert.match(await page('/planes'),/Las ventas están en pausa/);
  assert.match(await page('/mercado'),/Las ventas están en pausa/);
  assert.doesNotMatch(await page('/login'),/Entrar con la cuenta demo/);
  assert.match(await page('/descubrir?q=Mustang'),/Mustang/);
  assert.equal((await fetch(origin+'/api/stripe/connect',{method:'POST',body:'{}'})).status,400);
  const admin=await fetch(origin+'/admin',{redirect:'manual'});
  assert.ok(admin.status>=300 && admin.status<400);
  assert.match(admin.headers.get('location')??'',/login/);
  assert.equal(verify(restore),versions);
  console.log('Ensayo correcto · '+versions+' versiones · copia cifrada y recuperación · salud estricta · administración privada · pagos desactivados.');
} finally {
  if(server && server.exitCode===null && server.signalCode===null){
    const ended=once(server,'exit');
    server.kill('SIGTERM');
    await ended;
  }
  rmSync(root,{recursive:true,force:true,maxRetries:5});
}
