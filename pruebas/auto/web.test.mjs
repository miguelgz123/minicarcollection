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
  LEGAL_OWNER: 'Titular de prueba', LEGAL_TAX_ID: '00000000T', LEGAL_ADDRESS: 'Calle de prueba', LEGAL_EMAIL: 'hola@prueba.example', LEGAL_HOSTING: 'Prueba (España)', PRUEBA_LOCAL: '', ADMIN_USER_IDS: '',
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
  constructor(ip = '9.9.9.9') { this.jar = new Map(); this.ip = ip; }
  async req(p, init = {}) {
    const r = await fetch(URL_ + p, { redirect: 'manual', ...init, headers: { 'accept-language': 'es', 'x-forwarded-for': this.ip, cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers } });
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
    const r = await this.req(p, { method: 'POST', body: fd, headers: { origin: URL_ } });
    return (r.headers.get('location') ?? `(${r.status})`).replace(URL_, '');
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
  server = spawn(process.execPath, [NEXT, 'start', '-p', String(PORT)], { cwd: ROOT, env: ENV, stdio: ['ignore', 'pipe', 'pipe'] });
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
  for (const p of ['/', '/catalogo', '/mercado', '/usuarios', '/novedades', '/login', '/registro', '/recuperar', '/legal/privacidad', `/coche/${encodeURIComponent(car)}`, '/robots.txt', '/manifest.webmanifest']) assert.equal((await v.html(p)).status, 200, p);
  for (const p of ['/estilos', '/estilos/usar?e=pagani', '/dev/hero', '/tendencias']) assert.equal((await v.html(p)).status, 404, p);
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

test('anuncio y trato completo, con valoración', async () => {
  assert.match(await ana.send(`/vender?coche=${encodeURIComponent(car)}`, 'name="price"', { price: '12,50', condition: 'Como nuevo', packaging: 'Suelto', description: 'De prueba' }), /ok=pub/);
  listing = db.prepare('SELECT id FROM listings').get().id;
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
  assert.equal(await v.post(link, { ...form, new: 'clave-nueva-2' }), '/login?clave=1');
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

test('copia de seguridad con la web en marcha, y restauración', () => {
  const b = spawnSync(process.execPath, ['scripts/backup.mjs'], { cwd: ROOT, env: ENV, encoding: 'utf8' });
  assert.equal(b.status, 0, b.stderr);
  const [name] = fs.readdirSync(ENV.BACKUP_DIR);
  const to = path.join(TMP, 'restaurada');
  const run = () => spawnSync(process.execPath, ['scripts/restore.mjs', path.join(ENV.BACKUP_DIR, name), to], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(run().status, 0);
  assert.notEqual(run().status, 0, 'no debe pisar una carpeta con datos');
  const r = new DatabaseSync(path.join(to, 'app.db'));
  assert.deepEqual([r.prepare('SELECT COUNT(*) n FROM users').get().n, r.prepare('SELECT COUNT(*) n FROM deals').get().n, r.prepare('SELECT COUNT(*) n FROM sessions').get().n], [3, 1, 0]);
  r.close();
});

test('borrar la cuenta quita los datos personales', async () => {
  assert.match(await ana.send('/cuenta', 'Tu contraseña, para confirmar', { password: 'clave-nueva-3' }), /ok=cuenta/);
  const u = db.prepare('SELECT username, email, deleted_at FROM users WHERE id = 1').get();
  assert.deepEqual([u.username, u.email, !!u.deleted_at], ['eliminado_1', null, true]);
  assert.equal((await new Visitor().html('/u/ana_prueba')).status, 404);
});
