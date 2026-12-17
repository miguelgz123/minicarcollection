// La web de producción, de punta a punta y sin navegador: base vacía, correo de mentira y formularios de verdad.
// Necesita una compilación hecha (npm run build). Se lanza con: npm test
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(import.meta.dirname, '../..');
const NEXT = path.join(ROOT, 'node_modules/next/dist/bin/next');
const TMP = fs.mkdtempSync(path.join(import.meta.dirname, '../../trabajo/_pruebas/web-'));
const DATA = path.join(TMP, 'data');
const PORT = 3290, SMTP = 3291, URL_ = `http://127.0.0.1:${PORT}`;
const ENV = {
  ...process.env, NODE_ENV: 'production', DATA_DIR: DATA, BACKUP_DIR: path.join(TMP, 'copias'), SITE_URL: 'https://prueba.example', SMTP_URL: `smtp://127.0.0.1:${SMTP}`, MAIL_FROM: 'Prueba <avisos@prueba.example>',
  LEGAL_OWNER: 'Titular de prueba', LEGAL_TAX_ID: '00000000T', LEGAL_ADDRESS: 'Calle de prueba', LEGAL_EMAIL: 'hola@prueba.example', LEGAL_HOSTING: 'Prueba (España)', PRUEBA_LOCAL: '', ADMIN_USER_IDS: '3',
  STRIPE_LIVE:'',STRIPE_SECRET_KEY:'',STRIPE_WEBHOOK_SECRET:'',STRIPE_CONNECT_WEBHOOK_SECRET:'',
  EBAY_CLIENT_ID:'',EBAY_CLIENT_SECRET:'',PRECIOS_EBAY_AGREGADOS:'0',FAL_KEY:'',FEATURE_3D:'0',
};
const mails = [];
let server, smtp, db;

/** Servidor SMTP mínimo: guarda lo que recibe y no envía nada. */
function smtpSink() {
  return net.createServer((s) => {
    let buf = '', data = false;
    s.on('error', () => {});
    s.write('220 prueba\r\n');
    s.on('data', (c) => {
      buf += c;
      for (;;) {
        if (data) {
          const end = buf.indexOf('\r\n.\r\n');
          if (end < 0) return;
          const [head, ...rest] = buf.slice(0, end).split('\r\n\r\n');
          let body = rest.join('\r\n\r\n');
          if (/quoted-printable/i.test(head)) body = Buffer.from(body.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), 'latin1').toString('utf8');
          else if (/base64/i.test(head)) body = Buffer.from(body, 'base64').toString('utf8');
          mails.push({ to: head.match(/^To: (.*)$/m)?.[1].trim(), body });
          buf = buf.slice(end + 5); data = false; s.write('250 ok\r\n');
          continue;
        }
        const nl = buf.indexOf('\r\n');
        if (nl < 0) return;
        const line = buf.slice(0, nl); buf = buf.slice(nl + 2);
        if (/^DATA/i.test(line)) { data = true; s.write('354 sigue\r\n'); }
        else if (/^QUIT/i.test(line)) s.end('221 adios\r\n');
        else s.write('250 ok\r\n');
      }
    });
  });
}
const until = async (fn, what, ms = 15000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 100))) { const v = await fn(); if (v) return v; }
  throw new Error(`Sin respuesta: ${what}`);
};
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Visitante con sus cookies. `send` rellena el formulario de la página que contiene `mark` y lo envía como un navegador sin JavaScript. */
class Visitor {
  constructor(ip = '9.9.9.9', base = URL_) { this.jar = new Map(); this.ip = ip; this.base = base; }
  async req(p, init = {}) {
    const r = await fetch(this.base + p, { redirect: 'manual', ...init, headers: { 'accept-language': 'es', 'x-forwarded-for': this.ip, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers } });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const i = kv.indexOf('='); if (/max-age=0|1970/i.test(c)) this.jar.delete(kv.slice(0, i)); else this.jar.set(kv.slice(0, i), kv.slice(i + 1)); }
    return r;
  }
  async html(p) { const r = await this.req(p); return { status: r.status, text: await r.text(), to: r.headers.get('location') }; }
  async form(p, mark) {
    const { text } = await this.html(p);
    const f = [...text.matchAll(/<form\b[\s\S]*?<\/form>/g)].map((m) => m[0]).find((x) => x.includes(mark) && x.includes('$ACTION'));
    assert.ok(f, `no hay formulario con ${mark} en ${p}`);
    const out = {};
    for (const [tag] of f.matchAll(/<input\b[^>]*type="hidden"[^>]*>/g)) out[unesc(tag.match(/name="([^"]*)"/)[1])] = unesc(tag.match(/value="([^"]*)"/)?.[1] ?? '');
    return out;
  }
  async post(p, fields) {
    const fd = new FormData();
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    const r = await this.req(p, { method: 'POST', body: fd, headers: { origin: this.base } });
    return (r.headers.get('location') ?? `(${r.status})`).replace(this.base, '');
  }
  async send(p, mark, fields = {}) { return this.post(p, { ...(await this.form(p, mark)), ...fields }); }
}
const join = async (v, username, extra = {}) => v.send('/registro', 'name="terms"', { username, password: 'clave-larga-1', terms: '1', ...extra });

before(async () => {
  fs.mkdirSync(DATA, { recursive: true });
  // Antes de importar nada: con el catálogo vacío la web tiene que negarse a arrancar.
  const refused = spawnSync(process.execPath, [NEXT, 'start', '-p', String(PORT)], { cwd: ROOT, env: { ...ENV, SITE_URL: '' }, encoding: 'utf8', timeout: 30000 });
  assert.notEqual(refused.status, 0);
  assert.match(refused.stdout + refused.stderr, /SITE_URL/);
  const imp = spawnSync(process.execPath, ['scripts/import-catalog.mjs'], { cwd: ROOT, env: ENV, encoding: 'utf8' });
  assert.equal(imp.status, 0, imp.stderr);
  smtp = smtpSink().listen(SMTP, '127.0.0.1');
  // La prueba de arranque anterior mantiene la protección de producción. Aquí simulamos los cargos en local.
  server = spawn(process.execPath, [NEXT, 'start', '-H','127.0.0.1','-p', String(PORT)], { cwd: ROOT, env: {...ENV,PRUEBA_LOCAL:'1',STRIPE_SECRET_KEY:'',STRIPE_LIVE:''}, stdio: ['ignore', 'pipe', 'pipe'] });
  server.log = ''; server.stdout.on('data', (d) => (server.log += d)); server.stderr.on('data', (d) => (server.log += d));
  await until(() => fetch(`${URL_}/salud`).then((r) => r.ok, () => false), 'arranque', 40000).catch((e) => { throw new Error(`${e.message}\n${server.log}`); });
  db = new DatabaseSync(path.join(DATA, 'app.db'));
  db.exec('PRAGMA busy_timeout = 5000');
});
after(async () => {
  db?.close(); smtp?.close();
  if (server) { server.kill(); await new Promise((r) => (server.exitCode != null ? r() : server.on('exit', r))); }
  fs.rmSync(TMP, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
});

const ana = new Visitor('1.1.1.1'), bea = new Visitor('2.2.2.2'), eva = new Visitor('3.3.3.3');
let car, listing, deal;

test('páginas públicas con la base vacía; las de trabajo no existen', async () => {
  car = db.prepare('SELECT id FROM cars LIMIT 1').get().id;
  const v = new Visitor();
  for (const p of ['/', '/descubrir', '/mercado', '/usuarios', '/novedades', '/tendencias', '/login', '/registro', '/recuperar', '/legal/privacidad', `/coche/${encodeURIComponent(car)}`, '/robots.txt', '/manifest.webmanifest']) assert.equal((await v.html(p)).status, 200, p);
  // El catálogo antiguo lleva a Descubrir sin perder la búsqueda.
  { const r = await v.html('/catalogo?q=skyline&year=2024'); assert.equal(r.status, 308); assert.match(r.to ?? '', /\/descubrir\?q=skyline&year=2024$/); }
  for (const p of ['/estilos', '/estilos/usar?e=pagani', '/dev/hero']) assert.equal((await v.html(p)).status, 404, p);
  for (const p of ['/garaje', '/cuenta', '/tratos', '/vender', '/admin/denuncias']) assert.match((await v.html(p)).to ?? '', /\/login/, p);
  assert.doesNotMatch((await v.html('/legal/privacidad')).text, /PENDIENTE|Borrador/);
  assert.doesNotMatch((await v.html('/login')).text, /cuenta demo/);
  const h = (await v.req('/')).headers;
  assert.match(h.get('content-security-policy'), /object-src 'none'/);
  assert.equal(h.get('x-powered-by'), null);
});

test('registro, con validación y correo opcional', async () => {
  assert.match(await join(new Visitor(), 'admin_falso'), /error=/);
  assert.match(await join(new Visitor(), 'corta', { password: '123' }), /error=/);
  assert.equal(await join(ana, 'ana_prueba', { email: 'ana@prueba.example' }), '/garaje');
  assert.equal(await join(bea, 'bea_prueba'), '/garaje');
  assert.equal(await join(eva, 'eva_prueba'), '/garaje');
  assert.match(await join(new Visitor(), 'ana_prueba'), /error=/);
  const m = await until(() => mails.find((x) => x.to === 'ana@prueba.example'), 'correo de confirmación');
  assert.match(await ana.send(m.body.match(/https:\/\/prueba\.example(\/cuenta\/verificar\?t=\w+)/)[1], 'name="t"'), /estado=ok/);
  // La sesión no se guarda tal cual: con la base en la mano no se puede entrar.
  assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions WHERE token = ?').get(ana.jar.get('g164_sid')).n, 0);
});

test('antes de publicar se aceptan las tarifas vigentes', async () => {
  const path='/vender?coche='+encodeURIComponent(car);
  const form=await ana.form(path,'name="price"');
  assert.ok(form.tariff && form.plan);
  assert.match(await ana.post(path,{...form,price:'10'}),/error=/);
  assert.match(await ana.post(path,{...form,price:'10',fees:'1',tariff:'0'}),/error=/);
  assert.match(await ana.post(path,{...form,price:'10',fees:'1',plan:'shop'}),/error=/);
  assert.match(await ana.post(path,{...form,price:'10',fees:'1',packaging:'Blíster',card_condition:'Sin cartón'}),/error=/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM listings').get().n,0);
});

test('anuncio y trato completo, con valoración', async () => {
  assert.match(await ana.send(`/vender?coche=${encodeURIComponent(car)}`, 'name="price"', { fees:'1', price: '12,50', condition: 'Como nuevo', packaging: 'Suelto',card_condition:'Impecable',description:'De prueba' }), /ok=pub/);
  listing = db.prepare('SELECT id FROM listings').get().id;
  assert.equal(db.prepare('SELECT card_condition FROM listings WHERE id=?').get(listing).card_condition,'Sin cartón');
  assert.equal((await new Visitor().html(`/anuncio/${listing}`)).status, 200);
  deal = Number((await bea.send(`/anuncio/${listing}`, 'name="listing"')).match(/\/tratos\/(\d+)/)[1]);
  const p = `/tratos/${deal}`;
  const step = (v, s) => v.send(p, `value="${s}"`);
  const status = () => db.prepare('SELECT status FROM deals WHERE id = ?').get(deal).status;
  // Un tercero ni ve el trato ni puede escribir en él o moverlo, aunque copie el formulario de otro.
  assert.equal((await eva.html(p)).status, 404);
  const accept = await ana.form(p, 'value="accept"');
  await eva.post(p, accept); await bea.post(p, accept);
  assert.equal(status(), 'open');
  await eva.post(p, { ...(await ana.form(p, 'name="body"')), body: 'intrusa' });
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM messages WHERE body = 'intrusa'`).get().n, 0);
  await bea.send(p, 'name="body"', { body: '#received|ana_prueba' });
  assert.doesNotMatch((await ana.html('/tratos')).text, /confirma que lo ha recibido/);
  await step(ana, 'accept'); await step(bea, 'paid');
  assert.equal(status(), 'paid');
  // «No me lo ha enviado» solo vale pasados 10 días.
  await bea.post(p, { ...(await bea.form(p, 'name="body"')), ...accept, step: 'noship' });
  assert.equal(status(), 'paid');
  await step(ana, 'shipped'); await step(bea, 'received');
  assert.equal(status(), 'received');
  assert.equal(db.prepare('SELECT status FROM listings WHERE id = ?').get(listing).status, 'sold');
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM garage g JOIN users u ON u.id = g.user_id WHERE u.username = 'bea_prueba'`).get().n, 1);
  await bea.send(p, 'name="stars"', { stars: '5', comment: 'Bien' });
  assert.equal(db.prepare('SELECT stars FROM ratings').get().stars, 5);
});

test('recuperar la contraseña: enlace de un solo uso y sesiones cerradas', async () => {
  const v = new Visitor('4.4.4.4');
  mails.length = 0;
  for (const who of ['ana_prueba', 'no_existe', 'bea_prueba']) assert.equal(await v.send('/recuperar', 'name="who"', { who }), '/recuperar?estado=enviado');
  const m = await until(() => mails.find((x) => x.to === 'ana@prueba.example'), 'correo de recuperación');
  const link = m.body.match(/https:\/\/prueba\.example(\/recuperar\?t=\w+)/)[1];
  const form = await v.form(link, 'name="new"');
  assert.equal(await v.post(link, { ...form, new: 'clave-nueva-2' }), '/cuenta?clave=ok#clave');
  assert.match(await v.post(link, { ...form, new: 'clave-robada-3' }), /estado=caducado/);
  assert.match((await ana.html('/cuenta')).to ?? '', /login/);
  assert.match(await ana.send('/login', 'name="password"', { username: 'ana_prueba', password: 'clave-larga-1' }), /error=/);
  assert.equal(await ana.send('/login', 'name="password"', { username: 'ana_prueba', password: 'clave-nueva-2' }), '/garaje');
  assert.equal(mails.filter((x) => x.to !== 'ana@prueba.example').length, 0);
});

test('cambiar el correo o la contraseña exige la contraseña actual', async () => {
  assert.match(await ana.send('/cuenta', 'name="email"', { email: 'otra@prueba.example', password: 'mala' }), /correo=pass/);
  assert.match(await ana.send('/cuenta', 'name="new"', { password: 'mala', new: 'clave-nueva-9' }), /clave=mal/);
  assert.match(await ana.send('/cuenta', 'name="new"', { password: 'clave-nueva-2', new: 'clave-nueva-3' }), /clave=ok/);
  assert.equal((await ana.html('/cuenta')).status, 200);
});

test('los fallos de otro no dejan fuera al dueño, ni se evita el tope inventando la IP', async () => {
  const bad = new Visitor('5.5.5.5');
  const form = await bad.form('/login', 'name="password"');
  let blocked = '';
  for (let i = 0; i < 12; i++) { bad.ip = `66.6.6.${i}, 5.5.5.5`; blocked = await bad.post('/login', { ...form, username: 'bea_prueba', password: 'mala' }); }
  assert.match(decodeURIComponent(blocked), /Demasiados intentos/);
  assert.equal(await new Visitor('2.2.2.2').send('/login', 'name="password"', { username: 'bea_prueba', password: 'clave-larga-1' }), '/garaje');
});

test('un ladrón no conserva la cuenta tras el cambio de contraseña, y la dueña recibe el aviso', async () => {
  mails.length = 0;
  const thief = new Visitor('6.6.6.6');
  db.exec(`UPDATE users SET email_sent_at = datetime('now', '-1 hour') WHERE id = 1`); // salta la espera de un minuto entre correos
  await thief.send('/login', 'name="password"', { username: 'ana_prueba', password: 'clave-nueva-3' });
  assert.match(await thief.send('/cuenta', 'name="email"', { email: 'ladron@prueba.example', password: 'clave-nueva-3' }), /correo=enviado/);
  const m = await until(() => mails.find((x) => x.to === 'ladron@prueba.example'), 'correo al ladrón');
  await until(() => mails.find((x) => x.to === 'ana@prueba.example'), 'aviso a la dueña');
  assert.match(await ana.send('/cuenta', 'name="new"', { password: 'clave-nueva-3', new: 'clave-nueva-4' }), /clave=ok/);
  const link = m.body.match(/https:\/\/prueba\.example(\/cuenta\/verificar\?t=\w+)/)[1];
  assert.match(await thief.send(link, 'name="t"'), /caducado/);
  assert.equal(db.prepare('SELECT email FROM users WHERE id = 1').get().email, 'ana@prueba.example');
  assert.match(await ana.send('/cuenta', 'Borrar mi correo', { password: 'mala' }), /correo=pass/);
  assert.match(await ana.send('/cuenta', 'name="email"', { email: 'x,ana@prueba.example', password: 'clave-nueva-4' }), /correo=mal/);
});

const publish = async (v, extra = {}) => {
  const to = await v.send(`/vender?coche=${encodeURIComponent(car)}`, 'name="price"', { fees:'1', price: '10', condition: 'Como nuevo', packaging: 'Suelto', ...extra });
  return /ok=pub/.test(to) ? db.prepare('SELECT MAX(id) i FROM listings').get().i : to;
};
const status = (d) => db.prepare('SELECT d.status, l.status l FROM deals d JOIN listings l ON l.id = d.listing_id WHERE d.id = ?').get(d);

test('volver a publicar no repite el aviso de deseos', async () => {
  db.prepare('INSERT INTO wishlist (user_id, car_id) VALUES (1, ?)').run(car);
  mails.length = 0;
  for (let i = 0; i < 4; i++) { const id = await publish(bea); await bea.send('/ventas', `name="id" value="${id}"`); }
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(mails.filter((x) => x.to === 'ana@prueba.example').length, 1);
});

test('cobrar y cancelar deja rastro: anuncio retirado, aviso a moderación y chat abierto', async () => {
  const l = await publish(bea);
  const d = Number((await ana.send(`/anuncio/${l}`, 'name="listing"')).match(/\/tratos\/(\d+)/)[1]);
  const p = `/tratos/${d}`;
  await bea.send(p, 'value="accept"'); await ana.send(p, 'value="paid"'); await bea.send(p, 'value="cancel"');
  assert.deepEqual({ ...status(d) }, { status: 'cancelled', l: 'cancelled' });
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM reports WHERE kind = 'deal' AND target_id = ? AND about_user_id = 2`).get(d).n, 1);
  await ana.send(p, 'name="body"', { body: 'Devuélveme el dinero' });
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM messages WHERE body = 'Devuélveme el dinero'`).get().n, 1);
});

test('con un trato pagado en revisión no se puede borrar la cuenta', async () => {
  const p = '/cuenta';
  assert.match((await bea.html(p)).text, /trato pagado en revisión/);
  const del = await ana.form(p, 'Tu contraseña, para confirmar');
  assert.match(await bea.post(p, { ...del, password: 'clave-larga-1' }), /error=revision/);
  assert.equal(db.prepare('SELECT deleted_at FROM users WHERE id = 2').get().deleted_at, null);
});

test('pedir enlaces con el nombre de otro no le deja sin recuperar su contraseña', async () => {
  mails.length = 0;
  for (const ip of ['71.0.0.1', '71.0.0.2']) { const v = new Visitor(ip); for (let i = 0; i < 5; i++) await v.send('/recuperar', 'name="who"', { who: 'ana_prueba' }); }
  await until(() => mails.length >= 6, 'enlaces pedidos por otros');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(mails.length, 6, 'tres por dirección');
  await new Visitor('72.0.0.1').send('/recuperar', 'name="who"', { who: 'ana_prueba' });
  await until(() => mails.length === 7, 'enlace para la dueña');
});

test('un usuario no puede gastar los avisos de toda la web', async () => {
  const n = (k) => db.prepare('SELECT COUNT(*) n FROM throttle WHERE key = ?').get(k).n;
  const u = db.prepare(`INSERT INTO users (username, pass_hash, email, unsub_token) VALUES (?, 'x', ?, 'x')`), w = db.prepare('INSERT INTO wishlist (user_id, car_id) VALUES (?, ?)');
  for (let i = 0; i < 30; i++) w.run(Number(u.run(`deseo_${i}`, `deseo${i}@prueba.example`).lastInsertRowid), car);
  mails.length = 0;
  const l = await publish(eva);
  await until(() => mails.filter((m) => /^deseo/.test(m.to)).length >= 10, 'avisos de deseos');
  await new Promise((r) => setTimeout(r, 500));
  assert.equal(mails.filter((m) => /^deseo/.test(m.to)).length, 10, 'una cuenta nueva provoca diez como mucho');
  assert.ok(n('avisos:deseos') < 20 && n('avisos:tratos') < 20);
  await eva.send('/ventas', `name="id" value="${l}"`);
  db.exec(`DELETE FROM wishlist WHERE user_id > 3; UPDATE users SET email = NULL WHERE id > 3`);
});

test('no se puede insistir abriendo tratos, y bloquear funciona', async () => {
  const l = await publish(bea);
  const form = await ana.form(`/anuncio/${l}`, 'name="listing"');
  for (let i = 0; i < 2; i++) { const to = await ana.post(`/anuncio/${l}`, form); await ana.send(to, 'value="cancel"'); }
  assert.match(await ana.post(`/anuncio/${l}`, form), /error=/);
  assert.doesNotMatch((await ana.html(`/anuncio/${l}`)).text,/name="listing"/);
  // La persona bloqueada deja de ver el formulario. Una pestaña que ya lo tenía abierto tampoco puede enviarlo.
  const beforeBlock=await eva.form(`/anuncio/${l}`, 'name="listing"');
  await bea.send('/u/eva_prueba', 'Bloquear a este usuario');
  assert.doesNotMatch((await eva.html(`/anuncio/${l}`)).text,/name="listing"/);
  assert.match(await eva.post(`/anuncio/${l}`,beforeBlock), /error=/);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM deals WHERE listing_id = ? AND buyer_id = 3').get(l).n, 0);
});

test('fotos: JPEG válido sí, imagen gigante o falsa no; suspender las oculta', async () => {
  const jpg = (w, h) => { const b = Buffer.alloc(600); b.set([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8]); b.writeUInt16BE(h, 13); b.writeUInt16BE(w, 15); return new Blob([b]); };
  assert.match(String(await publish(bea, { photo: jpg(16000, 16000) })), /error=/);
  assert.match(String(await publish(bea, { photo: new Blob(['<html>'.repeat(200)]) })), /error=/);
  const l = await publish(bea, { photo: jpg(1200, 900) });
  const r = await new Visitor().req(`/foto/anuncio/${l}`);
  assert.deepEqual([r.status, r.headers.get('content-type')], [200, 'image/jpeg']);
  db.exec('UPDATE users SET suspended = 1 WHERE id = 2');
  assert.equal((await new Visitor().req(`/foto/anuncio/${l}`)).status, 404);
  db.exec('UPDATE users SET suspended = 0 WHERE id = 2');
});

test('desestimar una denuncia devuelve al trato el tiempo en pausa', async () => {
  const l = await publish(ana);
  const d = Number((await bea.send(`/anuncio/${l}`, 'name="listing"')).match(/\/tratos\/(\d+)/)[1]);
  const id = Number(db.prepare(`INSERT INTO reports (kind, target_id, reporter_id, about_user_id, reason, details, created_at) VALUES ('deal', ?, 2, 1, 'Otro motivo', 'x', datetime('now', '-10 days'))`).run(d).lastInsertRowid);
  db.prepare(`UPDATE deals SET step_at = datetime('now', '-50 days') WHERE id = ?`).run(d);
  await eva.send('/admin/denuncias', `name="id" value="${id}"`, { action: 'dismiss' });
  assert.equal(db.prepare('SELECT status FROM reports WHERE id = ?').get(id).status, 'dismissed');
  assert.equal(db.prepare(`SELECT CAST(round(julianday('now') - julianday(step_at)) AS INTEGER) dias FROM deals WHERE id = ?`).get(d).dias, 40);
  await bea.send(`/tratos/${d}`, 'value="cancel"');
});

test('parámetros raros no rompen la web ni cuelan mensajes', async () => {
  const v = new Visitor();
  for (const p of ['/descubrir?color=constructor&sort=toString&tier=constructor&pais=valueOf&clase=constructor', '/descubrir?vista=versiones&clase=todo&page=100000', '/mercado?orden=constructor&tier=constructor&pack=x&estado=toString&marca=%25&max=1e999&pag=-4', '/mercado?q=a&q=b&max=5&pag=999', '/registro?error=a&error=b', '/novedades?anio=1&anio=2', '/usuarios?q=a&q=b', `/coche/${encodeURIComponent(car)}?ok=constructor&ok=a`]) assert.equal((await v.html(p)).status, 200, p);
  for (const p of ['/garaje?orden=constructor&q=a&q=b&pag=9999', '/vender?coche=a&coche=b', '/u/bea_prueba?tipo=constructor&pag=-3', '/cuenta?correo=constructor']) assert.equal((await ana.html(p)).status, 200, p);
  assert.doesNotMatch((await v.html('/login?error=Llama%20al%20900')).text, /class="flash err"[^>]*>Llama/);
  assert.equal(await new Visitor('7.7.7.7').send('/login?next=/.//malo.example', 'name="password"', { username: 'bea_prueba', password: 'clave-larga-1' }), '/garaje');
  assert.notEqual((await v.req('/_next/image?url=%2Ficons%2Ficon-512.png&w=640&q=75')).status, 200);
});

test('portada: una versión para visitantes, otra para cuentas vacías y otra con recomendaciones', async () => {
  assert.match((await new Visitor().html('/')).text, /Así funciona/);
  const v = new Visitor('8.8.8.8');
  await join(v, 'nueva_prueba');
  let text = (await v.html('/')).text;
  assert.match(text, /Tienes alguno de estos/);
  assert.match(text, /esperando el primer coche/);
  const id = db.prepare(`SELECT id FROM users WHERE username = 'nueva_prueba'`).get().id;
  const owned = db.prepare(`SELECT id, casting FROM cars WHERE casting = '''57 Chevy' AND image_url IS NOT NULL ORDER BY year DESC LIMIT 1`).get();
  db.prepare('INSERT INTO garage (user_id, car_id) VALUES (?, ?)').run(id, owned.id);
  text = (await v.html('/')).text;
  assert.match(text, /Te pueden gustar/);
  assert.match(text, /Porque te gustan los/);
  assert.doesNotMatch(text.slice(text.indexOf('Te pueden gustar')).split('</section>')[0], new RegExp(`href="/coche/${owned.id}"`));
});

test('añadir a mano un coche de una marca sin catálogo: ficha, garaje y precio «sin datos», nunca 0 €', async () => {
  const v = new Visitor('8.8.4.4');
  await join(v, 'kaido_prueba');
  const uid = db.prepare(`SELECT id FROM users WHERE username = 'kaido_prueba'`).get().id;
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM cars WHERE maker = 'Kaido House'`).get().n, 0, 'la marca no tiene catálogo');
  const fields = { marca: 'Kaido House', nombre: 'Datsun 510 Wagon', referencia: 'KHMG999', anio: '2021', escala: '1:64', condition: 'Como nuevo', packaging: 'Suelto' };
  const to = await v.send('/garaje/nuevo?marca=kaido-house', 'name="nombre"', fields);
  assert.match(to, /^\/coche\/[^?]+\?ok=add$/, to);
  const c = db.prepare(`SELECT id, maker, name, maker_ref, scale, added_by FROM cars WHERE maker = 'Kaido House'`).get();
  assert.deepEqual([c.maker, c.name, c.maker_ref, c.scale, c.added_by], ['Kaido House', 'Datsun 510 Wagon', 'KHMG999', '1:64', uid]);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM garage WHERE user_id = ? AND car_id = ?').get(uid, c.id).n, 1);
  // La misma referencia otra vez: va al garaje sin duplicar la ficha; y desde «vender» vuelve a /vender.
  assert.match(await v.send('/garaje/nuevo?marca=kaido-house&desde=vender', 'name="nombre"', fields), /^\/vender\?garaje=\d+$/);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM cars WHERE maker = 'Kaido House'`).get().n, 1);
  const { APP_UA } = await import('../../lib/codigo.mjs');
  for (const p of [to.split('?')[0], `/m${to.split('?')[0]}`]) {
    const r = await v.req(p, p.startsWith('/m/') ? { headers: { 'user-agent': `Mozilla/5.0 ${APP_UA}` } } : {});
    const status = r.status, text = await r.text();
    assert.equal(status, 200, p);
    assert.match(text, /Kaido House/, p);
    assert.match(text, /Sin datos suficientes/, p);
    assert.doesNotMatch(text, /eBay · precio pedido/, `${p}: sin el interruptor no sale eBay`);
    assert.doesNotMatch(text, />\s*0(,00)?\s*€|€\s*0(\.00)?\b/, `${p}: nunca 0 €`);
  }
  const g = (await v.html('/garaje')).text;
  assert.match(g, /Valor de referencia/);
  assert.match(g, /Datsun 510 Wagon/);
  // Una marca sin coches no rompe su página.
  for (const p of ['/marcas', '/descubrir?fab=tomica', '/descubrir?fab=kaido-house']) assert.equal((await v.html(p)).status, 200, p);
  // En el mercado no se escribe «sin datos» en cada tarjeta: eso queda en la ficha.
  assert.doesNotMatch((await v.html('/mercado')).text, /Referencia: sin datos suficientes/);
});

test('fichas de coleccionista: aviso de duplicado, denuncia, «Retirar la ficha» y tope de 10 por hora', async () => {
  const autor = new Visitor('8.8.2.2'), otro = new Visitor('8.8.2.3');
  await join(autor, 'fichas_prueba');
  await join(otro, 'denuncia_prueba');
  const uid = db.prepare(`SELECT id FROM users WHERE username = 'fichas_prueba'`).get().id;
  const base = { marca: 'Kaido House', anio: '2022', escala: '1:64', condition: 'Como nuevo', packaging: 'Suelto' };
  const nueva = (nombre, extra = {}) => autor.send('/garaje/nuevo?marca=kaido-house', 'name="nombre"', { ...base, nombre, ...extra });
  const to = await nueva('Nissan Sunny Truck');
  assert.match(to, /^\/coche\/[^?]+\?ok=add$/, to);
  const c = db.prepare(`SELECT id, rid FROM cars WHERE added_by = ? AND name = 'Nissan Sunny Truck'`).get(uid);
  // Sin referencia y con la misma marca, nombre y año: se ofrece la que hay en vez de crear otra.
  const dup = await nueva('nissan sunny truck');
  assert.equal(dup, `/garaje/nuevo?marca=kaido-house&existe=${encodeURIComponent(c.id)}`);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM cars WHERE added_by = ?`).get(uid).n, 1, 'no se duplica');
  const aviso = (await autor.html(dup)).text;
  assert.match(aviso, /Ya hay una ficha de Kaido House con ese nombre y año/);
  assert.match(aviso, new RegExp(`href="/coche/${c.id}"`));
  // Con referencia ya es otro coche y sí se crea.
  assert.match(await nueva('Nissan Sunny Truck', { referencia: 'KH-DUP-2' }), /\?ok=add$/);

  // La ficha dice de dónde sale; el enlace para denunciarla lo ve otro usuario, no su autor.
  const href = `/denunciar?tipo=car&amp;id=${c.rid}`;
  const propia = (await autor.html(`/coche/${c.id}`)).text;
  assert.match(propia, /Ficha añadida por un coleccionista, sin foto de catálogo\./);
  assert.ok(!propia.includes(href), 'el autor no se denuncia a sí mismo');
  assert.ok((await otro.html(`/coche/${c.id}`)).text.includes(href), 'otro usuario ve «Denunciar esta ficha»');
  assert.equal((await autor.html(`/denunciar?tipo=car&id=${c.rid}`)).status, 404);
  const ok = await otro.send(`/denunciar?tipo=car&id=${c.rid}`, 'name="reason"', { reason: 'Spam o publicidad', details: 'La ficha no corresponde a ningún coche real.', truth: '1' });
  assert.match(ok, /^\/denunciar\?ok=1/, ok);
  const rep = db.prepare(`SELECT id, kind, target_id, about_user_id, status FROM reports WHERE kind = 'car' AND target_id = ?`).get(c.rid);
  assert.deepEqual([rep.kind, rep.about_user_id, rep.status], ['car', uid, 'open']);

  // Moderación: «Retirar la ficha». Nadie más la usa, así que desaparece con su entrada del garaje.
  assert.match((await eva.html('/admin/denuncias')).text, /Retirar la ficha/);
  assert.equal(await eva.send('/admin/denuncias', `name="id" value="${rep.id}"`, { action: 'removecar', note: 'Ficha sin coche real' }), '/admin/denuncias?ok=1');
  assert.deepEqual({ ...db.prepare('SELECT status, action FROM reports WHERE id = ?').get(rep.id) }, { status: 'actioned', action: 'removecar' });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cars WHERE rid = ?').get(c.rid).n, 0);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM garage WHERE car_id = ?').get(c.id).n, 0);
  assert.equal((await otro.html(`/coche/${c.id}`)).status, 404);

  // Tope: 10 fichas nuevas por hora (ya lleva 2; la retirada también cuenta). La 11.ª no se crea.
  for (let i = 3; i <= 10; i++) assert.match(await nueva(`Coche de prueba ${i}`), /\?ok=add$/, `ficha ${i}`);
  const tope = await nueva('Coche de prueba 11');
  assert.equal(tope, '/garaje/nuevo?marca=kaido-house&error=tope');
  assert.match((await autor.html(tope)).text, /como mucho 10 por hora y 30 al día/);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM cars WHERE added_by = ?`).get(uid).n, 9);
  // Una referencia que ya está en el catálogo no crea ficha, así que no cuenta para el tope.
  assert.match(await nueva('Datsun 510 Wagon', { referencia: 'KHMG999', anio: '2021' }), /\?ok=add$/);
});

test('eBay con el interruptor encendido: la ficha con su bloque; las tarjetas del mercado y de Descubrir, solo la mediana marcada; el garaje, nada', async () => {
  // Segundo servidor sobre la misma base, con el interruptor encendido, claves de mentira y tope diario 0: si falta
  // la caché no se pide nada a eBay (no sale ninguna llamada). La caché lleva datos ficticios (mediana 77,77 €).
  const PORT2 = 3292, URL2 = `http://127.0.0.1:${PORT2}`;
  const s2 = spawn(process.execPath, [NEXT, 'start', '-H', '127.0.0.1', '-p', String(PORT2)], {
    cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...ENV, PRUEBA_LOCAL:'1', PRECIOS_EBAY_AGREGADOS: '1', EBAY_CLIENT_ID: 'prueba-ficticia', EBAY_CLIENT_SECRET: 'prueba-ficticia', PRECIOS_EBAY_TOPE_DIA: '0', PRECIOS_EBAY_MERCADO: 'EBAY_ES' },
  });
  s2.log = ''; s2.stdout.on('data', (d) => (s2.log += d)); s2.stderr.on('data', (d) => (s2.log += d));
  try {
    await until(() => fetch(`${URL2}/salud`).then((r) => r.ok, () => false), 'arranque del segundo servidor', 40000).catch((e) => { throw new Error(`${e.message}\n${s2.log}`); });
    const v = new Visitor('8.8.3.3', URL2);
    await join(v, 'ebay_prueba');
    const uid = db.prepare(`SELECT id FROM users WHERE username = 'ebay_prueba'`).get().id;
    const enVenta = db.prepare(`SELECT DISTINCT car_id id FROM listings WHERE status = 'active'`).all().map((r) => r.id);
    assert.ok(enVenta.length > 0, 'hay anuncios en el mercado');
    const coche = enVenta[0];
    const nombre = db.prepare('SELECT name FROM cars WHERE id = ?').get(coche).name;
    db.prepare('INSERT INTO garage (user_id, car_id) VALUES (?, ?)').run(uid, coche);
    const cache = db.prepare(`INSERT INTO price_cache (car_id, source, market, status, min, median, max, n, url, fetched_at) VALUES (?, 'ebay', 'EBAY_ES', 'ok', 66.66, 77.77, 88.88, 12, NULL, ?)
      ON CONFLICT (car_id, source, market) DO UPDATE SET status = 'ok', min = 66.66, median = 77.77, max = 88.88, n = 12, fetched_at = excluded.fetched_at`);
    const ahora = new Date().toISOString();
    for (const id of enVenta) cache.run(id, ahora);
    const { APP_UA } = await import('../../lib/codigo.mjs');
    const app = { headers: { 'user-agent': `Mozilla/5.0 ${APP_UA}` } };
    const get = async (p, init = {}) => { const r = await v.req(p, init); return { status: r.status, text: await r.text() }; };
    // La ficha (web y app) sí lleva su bloque de eBay, aparte.
    for (const [p, init] of [[`/coche/${encodeURIComponent(coche)}`, {}], [`/m/coche/${encodeURIComponent(coche)}`, app]]) {
      const { status, text } = await get(p, init);
      assert.equal(status, 200, p);
      assert.match(text, /pr-ebay/, `${p}: la ficha enseña el bloque de eBay`);
      assert.match(text, /77,77/, `${p}: con la mediana de la caché`);
    }
    // Tarjetas del mercado (web y app) y de Descubrir (por modelo y por versiones): solo la mediana de la caché, marcada
    // como precio pedido en eBay; ni mínimo ni máximo, y sin llamar a eBay (tope 0).
    const q = encodeURIComponent(nombre);
    for (const [p, init] of [['/mercado', {}], ['/m/mercado', app], [`/descubrir?q=${q}`, {}], [`/descubrir?q=${q}&vista=versiones`, {}]]) {
      const { status, text } = await get(p, init);
      assert.equal(status, 200, p);
      assert.match(text, /77,77/, `${p}: la mediana de la caché`);
      assert.match(text, /precio pedido/, `${p}: marcada como precio pedido en eBay`);
      assert.doesNotMatch(text, /pr-ebay|66,66|88,88/, `${p}: ni el bloque de la ficha ni mínimo/máximo`);
    }
    // Garaje, web y app: solo la fuente propia, aunque la caché tenga eBay.
    for (const [p, init] of [['/garaje', {}], ['/m/garaje', app]]) {
      const { status, text } = await get(p, init);
      assert.equal(status, 200, p);
      assert.ok(unesc(text).includes(nombre), `${p}: el coche está en el garaje`);
      assert.doesNotMatch(text, /pr-ebay|precio pedido|77,77|66,66|88,88/, `${p}: sin datos de eBay`);
    }
    assert.doesNotMatch(s2.log, /item_summary|oauth2/, 'no se ha llamado a eBay');
  } finally {
    s2.kill(); await new Promise((r) => (s2.exitCode != null ? r() : s2.on('exit', r)));
    db.exec(`DELETE FROM price_cache WHERE source = 'ebay'`);
  }
});

test('copia de seguridad con la web en marcha, y restauración', () => {
  const b = spawnSync(process.execPath, ['scripts/backup.mjs'], { cwd: ROOT, env: ENV, encoding: 'utf8' });
  assert.equal(b.status, 0, b.stderr);
  const [name] = fs.readdirSync(ENV.BACKUP_DIR);
  const to = path.join(TMP, 'restaurada');
  const run = () => spawnSync(process.execPath, ['scripts/restore.mjs', path.join(ENV.BACKUP_DIR, name), to], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run().status, 0);
  assert.notEqual(run().status, 0, 'no debe pisar una carpeta con datos');
  const r = new DatabaseSync(path.join(to, 'app.db'));
  assert.deepEqual([r.prepare('SELECT COUNT(*) n FROM users').get().n, r.prepare('SELECT COUNT(*) n FROM deals').get().n, r.prepare('SELECT COUNT(*) n FROM sessions').get().n], [db.prepare('SELECT COUNT(*) n FROM users').get().n, db.prepare('SELECT COUNT(*) n FROM deals').get().n, 0]);
  r.close();
});

test('borrar la cuenta quita los datos personales', async () => {
  assert.match(await ana.send('/cuenta', 'Tu contraseña, para confirmar', { password: 'clave-nueva-4' }), /ok=cuenta/);
  const u = db.prepare('SELECT username, email, deleted_at FROM users WHERE id = 1').get();
  assert.deepEqual([u.username, u.email, !!u.deleted_at], ['eliminado_1', null, true]);
  assert.equal((await new Visitor().html('/u/ana_prueba')).status, 404);
});
