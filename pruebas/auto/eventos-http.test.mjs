// Verifica las dos rutas reales mediante peticiones locales firmadas con el SDK.
// Las claves son desechables. Estos eventos se procesan sin consultar la API del proveedor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import Stripe from 'stripe';
import { migrate } from '../../lib/dbcore.mjs';

test('Stripe por HTTP local · dos firmas, reintentos, baja del vendedor y caducidad de suscripción',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mcc-eventos-'));
  const db=new DatabaseSync(join(dir,'app.db'));
  const port='3258';
  const base='http://127.0.0.1:'+port;
  const secrets={platform:'whsec_'+randomBytes(24).toString('hex'),connect:'whsec_'+randomBytes(24).toString('hex')};
  const key='sk_test_'+randomBytes(20).toString('hex');
  const customer='cus_local';
  const stripe=new Stripe(key);
  let server;
  t.after(async()=>{
    if(server && server.exitCode===null && server.signalCode===null) {
      const stopped=once(server,'exit');
      server.kill('SIGTERM');
      await stopped;
    }
    db.close();
    rmSync(dir,{recursive:true,force:true,maxRetries:5});
  });
  migrate(db);
  db.exec(`PRAGMA busy_timeout=5000;
    INSERT INTO cars(id,name,toy_number) VALUES('prueba-supra','Toyota Supra','PRUEBA1');
    INSERT INTO users(id,username,pass_hash) VALUES(1,'tienda','inactivo');
    INSERT INTO merchants(user_id,account,account_mode,country,enabled,customer,billing_mode,signup_id,signup_plan)
      VALUES(1,'acct_local','test','ES',0,'cus_local','test','cs_local','premium');
    INSERT INTO listings(seller_id,car_id,price,condition,packaging,base_cents,shipping,tariff_id,photo)
      VALUES(1,'prueba-supra',104,'Nuevo','Blíster',10000,500,1,'local');`);
  const env={PATH:process.env.PATH,NODE_ENV:'production',PRUEBA_LOCAL:'1',NEXT_TELEMETRY_DISABLED:'1',
    SITE_URL:base,DATA_DIR:dir,ADMIN_USER_IDS:'',STRIPE_LIVE:'0',STRIPE_SECRET_KEY:key,SMTP_URL:'',MAIL_FROM:'',
    STRIPE_CONNECT_WEBHOOK_SECRET:secrets.connect,STRIPE_WEBHOOK_SECRET:secrets.platform,EBAY_CLIENT_ID:'',EBAY_CLIENT_SECRET:'',FAL_KEY:''};
  server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p',port],
    {env,stdio:['ignore','pipe','pipe']});
  let ready=false;
  server.stdout.on('data',data=>{if(/Ready|Local:|ready|Started/i.test(data.toString()))ready=true;});
  let status;
  for(let i=0;i<120 && !status;i++){
    assert.equal(server.exitCode,null,'El servidor del ensayo de eventos terminó antes de tiempo.');
    if (ready) status=await fetch(base+'/salud').catch(()=>undefined);
    if (!status) await delay(150);
  }
  assert.equal(status?.status,200);
  const post=async(scope,event,signer=scope)=>{
    const payload=JSON.stringify(event);
    const signature=stripe.webhooks.generateTestHeaderString({payload,secret:secrets[signer]});
    const response=await fetch(base+'/api/stripe/'+scope,{method:'POST',headers:{'content-type':'application/json','stripe-signature':signature},body:payload});
    return response.status;
  };
  const enabled=()=>db.prepare('SELECT enabled FROM merchants').get().enabled;
  const count=()=>db.prepare('SELECT COUNT(*) n FROM payment_events').get().n;
  const visible=async()=>{
    const r=await fetch(base+'/mercado?q=PRUEBA1',{headers:{'accept-language':'es'}});
    assert.equal(r.status,200);
    return (await r.text()).includes('href="/carrito/caja?l=1"');
  };
  const onboard={id:'evt_on',type:'account.updated',created:50,livemode:false,account:'acct_local',
    data:{object:{id:'acct_local',type:'standard',country:'ES',charges_enabled:true,payouts_enabled:true,details_submitted:true}}};
  assert.equal(await visible(),false);
  assert.equal(await post('connect',onboard,'platform'),400);
  assert.equal(await post('platform',onboard),400);
  assert.equal(await post('connect',{...onboard,livemode:true}),400);
  assert.equal(await post('other',onboard,'platform'),404);
  assert.equal(count(),0);
  assert.equal(enabled(),0);
  assert.equal(await post('connect',onboard),200);
  assert.equal(await post('connect',onboard),200);
  assert.equal(enabled(),1);
  assert.equal(count(),1);
  assert.equal(await visible(),true);
  const expired={id:'evt_end',type:'checkout.session.expired',created:51,livemode:false,
    data:{object:{id:'cs_local',customer,mode:'subscription'}}};
  assert.equal(await post('platform',expired),200);
  assert.equal(db.prepare('SELECT signup_id FROM merchants').get().signup_id,null);
  assert.equal(await post('connect',{...onboard,id:'evt_off',type:'account.application.deauthorized',created:52}),200);
  assert.equal(await post('connect',{...onboard,id:'evt_late'}),200);
  assert.equal(enabled(),0);
  assert.equal(await visible(),false);
  assert.equal(count(),4);
});
