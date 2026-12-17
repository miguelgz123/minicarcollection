// Servidor aislado de pruebas. Nunca usa las cuentas, el correo ni las claves de la instalación.
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir=mkdtempSync(join(tmpdir(),'mini-car-browser-'));
const env={...process.env,NODE_ENV:'production',NEXT_TELEMETRY_DISABLED:'1',PORT:'3245',DATA_DIR:dir,
  SITE_URL:'http://127.0.0.1:3245',PRUEBA_LOCAL:'1',ADMIN_USER_IDS:'1',
  MAIL_FROM:'',SMTP_URL:'',STRIPE_SECRET_KEY:'',STRIPE_WEBHOOK_SECRET:'',STRIPE_CONNECT_WEBHOOK_SECRET:'',STRIPE_LIVE:'',
  EBAY_CLIENT_ID:'',EBAY_CLIENT_SECRET:'',FAL_KEY:'',PRECIOS_EBAY_AGREGADOS:'0'};
const clean=()=>rmSync(dir,{recursive:true,force:true,maxRetries:5});
try {
  for (const script of ['import-catalog','seed-demo'])
    execFileSync(process.execPath,['scripts/'+script+'.mjs'],{env,stdio:'inherit'});
  const server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3245'],{env,stdio:'inherit'});
  for (const signal of ['SIGINT','SIGTERM']) process.on(signal,()=>server.kill(signal));
  server.once('exit',code=>{ clean();process.exitCode=code??0; });
} catch (error) { clean();throw error; }
