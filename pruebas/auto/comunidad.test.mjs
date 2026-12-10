// La comunidad de punta a punta y sin navegador: publicar (con y sin foto), feed con pestañas, comentarios,
// «me gusta», borrar lo propio y no lo ajeno, denunciar y retirar, y borrar la cuenta sin dejar restos.
// Arranca su propio servidor (puertos 3292/3293) sobre una base vacía. Necesita una compilación hecha (npm run build).
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { sniff, stripMeta } from '../../lib/photo.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const NEXT = path.join(ROOT, 'node_modules/next/dist/bin/next');
fs.mkdirSync(path.join(ROOT, 'trabajo/_pruebas'), { recursive: true });
const TMP = fs.mkdtempSync(path.join(ROOT, 'trabajo/_pruebas/comunidad-'));
const DATA = path.join(TMP, 'data');
const PORT = 3292, SMTP = 3293, URL_ = `http://127.0.0.1:${PORT}`;
const ENV = {
  ...process.env, NODE_ENV: 'production', DATA_DIR: DATA, BACKUP_DIR: path.join(TMP, 'copias'), SITE_URL: 'https://prueba.example', SMTP_URL: `smtp://127.0.0.1:${SMTP}`, MAIL_FROM: 'Prueba <avisos@prueba.example>',
  LEGAL_OWNER: 'Titular de prueba', LEGAL_TAX_ID: '00000000T', LEGAL_ADDRESS: 'Calle de prueba', LEGAL_EMAIL: 'hola@prueba.example', LEGAL_HOSTING: 'Prueba (España)', PRUEBA_LOCAL: '', ADMIN_USER_IDS: '3',
};
let server, smtp, db;

const until = async (fn, what, ms = 15000) => {
  for (const t0 = Date.now(); Date.now() - t0 < ms; await new Promise((r) => setTimeout(r, 100))) { const v = await fn(); if (v) return v; }
  throw new Error(`Sin respuesta: ${what}`);
};
const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Visitante con sus cookies; `send` rellena el formulario que contiene `mark` y lo envía como un navegador sin JavaScript. */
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
const join = async (v, username) => v.send('/registro', 'name="terms"', { username, password: 'clave-larga-1', terms: '1' });
/** JPEG mínimo que pasa la comprobación de cabecera (no se decodifica). */
const jpg = (w, h) => { const b = Buffer.alloc(600); b.set([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8]); b.writeUInt16BE(h, 13); b.writeUInt16BE(w, 15); return new Blob([b]); };
/** JPEG mínimo con lo que deja un móvil: EXIF con la posición (GPS) y un comentario con el nombre de la cámara. */
const jpgExif = (w, h) => {
  const seg = (m, data) => { const d = Buffer.from(data, 'latin1'); const x = Buffer.from([0xff, m, 0, 0]); x.writeUInt16BE(d.length + 2, 2); return Buffer.concat([x, d]); };
  const sof = Buffer.from([0xff, 0xc0, 0, 11, 8, 0, 0, 0, 0, 1, 1, 0x11, 0]); sof.writeUInt16BE(h, 5); sof.writeUInt16BE(w, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, 'JFIF\0\x01\x01'), seg(0xe1, 'Exif\0\0MM GPS-40.4168,-3.7038'), seg(0xfe, 'Camara de Bea'), sof, Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]), Buffer.alloc(600)]);
};
const n = (sql, ...a) => db.prepare(sql).get(...a).n;
const lastPost = () => db.prepare('SELECT id, photo FROM posts ORDER BY id DESC LIMIT 1').get();

// ---------- unidad: limpieza de metadatos de las fotos ----------
test('stripMeta quita EXIF, XMP y textos sin tocar la imagen', () => {
  const seg = (m, data) => { const d = Buffer.from(data, 'latin1'); const h = Buffer.from([0xff, m, 0, 0]); h.writeUInt16BE(d.length + 2, 2); return Buffer.concat([h, d]); };
  const sof = Buffer.from([0xff, 0xc0, 0, 11, 8, 0, 90, 0, 120, 1, 1, 0x11, 0]);
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, 'JFIF\0\x01\x01'), seg(0xe1, 'Exif\0\0GPS-40.4,-3.7'), seg(0xe2, 'ICC_PROFILE\0'), seg(0xfe, 'Camara de Ana'), sof, Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]), Buffer.alloc(200)]);
  const j = stripMeta(jpeg);
  assert.ok(!j.includes('GPS-40.4') && !j.includes('Camara de Ana'));
  assert.ok(j.includes('JFIF') && j.includes('ICC_PROFILE'));
  assert.deepEqual(sniff(j), { type: 'image/jpeg', w: 120, h: 90 });

  const crc = Buffer.alloc(4);
  const chunk = (k, data) => { const d = Buffer.from(data, 'latin1'); const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(k, 'latin1'), d, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(64, 0); ihdr.writeUInt32BE(32, 4);
  const png = Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', ihdr.toString('latin1')), chunk('tEXt', 'Author\0Ana Lopez'), chunk('eXIf', 'GPS'), chunk('IDAT', 'xxxx'), chunk('IEND', '')]);
  const p = stripMeta(png);
  assert.ok(!p.includes('Ana Lopez') && !p.includes('eXIf') && p.includes('IDAT'));
  assert.deepEqual(sniff(p), { type: 'image/png', w: 64, h: 32 });

  const wchunk = (k, data) => { const d = Buffer.from(data, 'latin1'); const l = Buffer.alloc(4); l.writeUInt32LE(d.length); return Buffer.concat([Buffer.from(k, 'latin1'), l, d, d.length & 1 ? Buffer.alloc(1) : Buffer.alloc(0)]); };
  const vp8x = Buffer.alloc(10); vp8x[0] = 0x0c; vp8x.writeUIntLE(99, 4, 3); vp8x.writeUIntLE(49, 7, 3);
  const body = Buffer.concat([wchunk('VP8X', vp8x.toString('latin1')), wchunk('VP8L', 'imagen'), wchunk('EXIF', 'GPS-40.4'), wchunk('XMP ', '<x>Ana</x>')]);
  const head = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]); head.writeUInt32LE(body.length + 4, 4);
  const w = stripMeta(Buffer.concat([head, body]));
  assert.ok(!w.includes('GPS-40.4') && !w.includes('<x>Ana'));
  assert.equal(w.readUInt32LE(4), w.length - 8);
  assert.equal(w[20] & 0x0c, 0, 'el VP8X ya no anuncia EXIF ni XMP');
  assert.deepEqual(sniff(w), { type: 'image/webp', w: 100, h: 50 });
});

// ---------- web ----------
before(async () => {
  fs.mkdirSync(DATA, { recursive: true });
  const imp = spawnSync(process.execPath, ['scripts/import-catalog.mjs'], { cwd: ROOT, env: ENV, encoding: 'utf8' });
  assert.equal(imp.status, 0, imp.stderr);
  smtp = net.createServer((s) => { s.on('error', () => {}); s.write('220 prueba\r\n'); s.on('data', () => s.write('250 ok\r\n')); }).listen(SMTP, '127.0.0.1');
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
let car, anaPost, beaPost, photoPost;

test('feed vacío: pestañas, invitación a entrar y lanzamientos intactos', async () => {
  car = db.prepare('SELECT id FROM cars LIMIT 1').get().id;
  const v = new Visitor();
  const todo = await v.html('/novedades');
  assert.equal(todo.status, 200);
  assert.match(todo.text, /Todavía no hay publicaciones/);
  assert.match(todo.text, /href="\/login\?next=%2Fnovedades"/);
  assert.doesNotMatch(todo.text, /name="body"/, 'sin sesión no hay formulario para publicar');
  assert.match((await v.html('/novedades?ver=siguiendo')).text, /Entra para ver lo que publican/);
  for (const p of ['/novedades?ver=lanzamientos', '/novedades?anio=2024', '/novedades?ver=lanzamientos&anio=2023']) {
    const r = await v.html(p);
    assert.equal(r.status, 200, p);
    assert.match(r.text, /ver=lanzamientos&amp;anio=/, p);
    assert.doesNotMatch(r.text, /cm-empty/, p);
  }
  assert.equal(await join(ana, 'ana_prueba'), '/garaje');
  assert.equal(await join(bea, 'bea_prueba'), '/garaje');
  assert.equal(await join(eva, 'eva_prueba'), '/garaje');
});

test('publicar exige sesión, texto y límites; el texto llega escapado', async () => {
  assert.equal((await new Visitor().html('/novedades/1')).status, 404); // aún no hay publicaciones
  // Sin sesión: el formulario no existe y la acción manda a entrar.
  const form = await ana.form('/novedades', 'name="body"');
  const anon = await new Visitor().post('/novedades', { ...form, body: 'hola' });
  assert.match(anon, /\/login/);
  assert.equal(n('SELECT COUNT(*) n FROM posts'), 0);
  assert.match(await ana.post('/novedades', { ...form, body: '   ' }), /error=vacio/);
  assert.match(await ana.post('/novedades', { ...form, body: 'x'.repeat(501) }), /error=largo/);
  assert.match(await ana.post('/novedades', { ...form, body: 'Con coche raro', car: 'https://otra.example/nada' }), /error=coche/);
  assert.match(await ana.post('/novedades', { ...form, body: '<script>alert(1)</script> Mi primer coche' }), /\/novedades\?ok=post#p\d+/);
  anaPost = lastPost().id;
  const html = (await new Visitor().html('/novedades')).text;
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt; Mi primer coche/);
  assert.doesNotMatch(html, /<script>alert\(1\)/);
  // Con coche del catálogo, por enlace a su ficha.
  assert.match(await bea.post('/novedades', { ...form, body: 'Este es el que busco', car: `${URL_}/coche/${encodeURIComponent(car)}` }), /ok=post/);
  beaPost = lastPost().id;
  assert.equal(db.prepare('SELECT car_id FROM posts WHERE id = ?').get(beaPost).car_id, car);
  assert.match((await new Visitor().html(`/novedades/${beaPost}`)).text, new RegExp(`href="/coche/${encodeURIComponent(car).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
});

test('foto: la buena se guarda sin metadatos y se sirve sin caché compartida; la falsa no', async () => {
  const form = await bea.form('/novedades', 'name="body"');
  assert.match(await bea.post('/novedades', { ...form, body: 'Foto falsa', photo: new Blob(['<html>'.repeat(200)]) }), /error=foto/);
  assert.match(await bea.post('/novedades', { ...form, body: 'Foto enorme', photo: jpg(16000, 16000) }), /error=foto/);
  const sent = jpgExif(1200, 900);
  assert.ok(sent.includes('GPS-40.4168') && sent.includes('Camara de Bea'), 'la foto de prueba lleva metadatos');
  assert.match(await bea.post('/novedades', { ...form, body: 'Con foto', photo: new Blob([sent]) }), /ok=post/);
  const p = lastPost();
  photoPost = p.id;
  assert.ok(p.photo, 'la publicación guarda la versión de la foto');
  const saved = fs.readFileSync(path.join(DATA, 'uploads', `post-${p.id}.webp`));
  assert.ok(!saved.includes('GPS-40.4168') && !saved.includes('Camara de Bea') && !saved.includes('Exif'), 'el archivo guardado no lleva los metadatos');
  assert.deepEqual(sniff(saved), { type: 'image/jpeg', w: 1200, h: 900 }, 'y sigue siendo la misma imagen');
  const r = await new Visitor().req(`/foto/post/${p.id}`);
  assert.deepEqual([r.status, r.headers.get('content-type'), r.headers.get('cache-control')], [200, 'image/jpeg', 'private, no-cache']);
  assert.ok(!Buffer.from(await r.arrayBuffer()).includes('GPS-40.4168'), 'ni lo que se sirve');
  assert.equal((await new Visitor().req(`/foto/post/${anaPost}`)).status, 404, 'sin foto no hay nada que servir');
  db.exec('UPDATE users SET suspended = 1 WHERE id = 2');
  assert.equal((await new Visitor().req(`/foto/post/${p.id}`)).status, 404);
  assert.doesNotMatch((await new Visitor().html('/novedades')).text, /Con foto/, 'lo de una cuenta suspendida no sale en el feed');
  db.exec('UPDATE users SET suspended = 0 WHERE id = 2');
});

test('comentar y dar «me gusta»; quitarlo; la pestaña Siguiendo', async () => {
  const p = `/novedades/${beaPost}`;
  assert.match(await new Visitor().post(p, { ...(await ana.form(p, 'Tu comentario')), body: 'anónimo' }), /\/login/);
  assert.match(await ana.send(p, 'Tu comentario', { body: '' }), /error=vacio/);
  assert.match(await ana.send(p, 'Tu comentario', { body: 'Yo tengo uno <b>igual</b>' }), new RegExp(`/novedades/${beaPost}#c\\d+`));
  const text = (await new Visitor().html(p)).text;
  assert.match(text, /Yo tengo uno &lt;b&gt;igual&lt;\/b&gt;/);
  // «Me gusta»: uno por persona; la segunda vez se quita.
  const like = () => ana.send(p, '♡');
  await like();
  assert.equal(n('SELECT COUNT(*) n FROM post_likes WHERE post_id = ? AND user_id = 1', beaPost), 1);
  assert.match((await ana.html(p)).text, /1 me gusta/);
  await ana.send(p, '♥');
  assert.equal(n('SELECT COUNT(*) n FROM post_likes WHERE post_id = ?', beaPost), 0);
  await like(); await eva.send(p, '♡');
  assert.equal(n('SELECT COUNT(*) n FROM post_likes WHERE post_id = ?', beaPost), 2);
  // Siguiendo: antes de seguir a nadie solo salen las propias; después, las de bea.
  assert.doesNotMatch((await ana.html('/novedades?ver=siguiendo')).text, /Este es el que busco/);
  await ana.send(p, 'cm-follow');
  assert.equal(n('SELECT COUNT(*) n FROM follows WHERE follower_id = 1 AND followed_id = 2'), 1);
  assert.match((await ana.html('/novedades?ver=siguiendo')).text, /Este es el que busco/);
  // Un bloqueado no puede comentar.
  db.exec('INSERT INTO blocks (user_id, blocked_id) VALUES (2, 3)');
  assert.match(await eva.post(p, { ...(await ana.form(p, 'Tu comentario')), body: 'hola' }), /error=bloqueo/);
  db.exec('DELETE FROM blocks WHERE user_id = 2 AND blocked_id = 3');
});

test('«me gusta»: no si el autor te ha bloqueado; los de cuentas suspendidas no cuentan', async () => {
  const p = `/novedades/${beaPost}`;
  db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = 3').run(beaPost);
  db.exec('INSERT INTO blocks (user_id, blocked_id) VALUES (2, 3)');
  assert.match(await eva.send(p, '♡'), new RegExp(`/novedades/${beaPost}\\?error=bloqueo_gusta`));
  assert.equal(n('SELECT COUNT(*) n FROM post_likes WHERE post_id = ? AND user_id = 3', beaPost), 0);
  assert.match((await eva.html(`${p}?error=bloqueo_gusta`)).text, /No puedes dar «me gusta» a esta publicación/);
  db.exec('DELETE FROM blocks WHERE user_id = 2 AND blocked_id = 3');
  // Queda el de ana; si se suspende su cuenta deja de contar, y vuelve a contar al levantarla.
  assert.match((await new Visitor().html(p)).text, /\b1 me gusta/);
  db.exec('UPDATE users SET suspended = 1 WHERE id = 1');
  assert.doesNotMatch((await new Visitor().html(p)).text, /\b1 me gusta/);
  db.exec('UPDATE users SET suspended = 0 WHERE id = 1');
  assert.match((await new Visitor().html(p)).text, /\b1 me gusta/);
});

test('cada uno borra lo suyo y no lo ajeno', async () => {
  // eva comenta en la de bea; ana intenta borrar ese comentario y la publicación de bea con sus propios formularios.
  const p = `/novedades/${beaPost}`;
  await eva.send(p, 'Tu comentario', { body: 'Comentario de eva' });
  const evaComment = db.prepare(`SELECT id FROM post_comments WHERE body = 'Comentario de eva'`).get().id;
  const anaComment = db.prepare('SELECT id FROM post_comments WHERE user_id = 1').get().id;
  const delComment = await ana.form(p, '¿Borrar este comentario?');
  assert.match(await ana.post(p, { ...delComment, id: String(evaComment) }), /error=1/);
  const delPost = await ana.form(`/novedades/${anaPost}`, '¿Borrar esta publicación?');
  assert.match(await ana.post('/novedades', { ...delPost, id: String(beaPost) }), /error=1/);
  assert.equal(n('SELECT COUNT(*) n FROM posts WHERE id = ?', beaPost), 1);
  assert.equal(n('SELECT COUNT(*) n FROM post_comments WHERE id = ?', evaComment), 1);
  // En lo ajeno solo se ofrece denunciar.
  const asAna = (await ana.html(p)).text;
  assert.match(asAna, new RegExp(`/denunciar\\?tipo=post&amp;id=${beaPost}`));
  assert.match(asAna, new RegExp(`/denunciar\\?tipo=comment&amp;id=${evaComment}`));
  // Lo propio sí.
  assert.match(await ana.post(p, { ...delComment, id: String(anaComment) }), /ok=comentario_borrado/);
  assert.equal(n('SELECT COUNT(*) n FROM post_comments WHERE id = ?', anaComment), 0);
  const tmp = await ana.post('/novedades', { ...(await ana.form('/novedades', 'name="body"')), body: 'Para borrar' });
  const id = Number(tmp.match(/#p(\d+)/)[1]);
  await bea.send(`/novedades/${id}`, '♡');
  await bea.send(`/novedades/${id}`, 'Tu comentario', { body: 'Se irá con ella' });
  assert.match(await ana.send(`/novedades/${id}`, '¿Borrar esta publicación?'), /\/novedades\?ok=borrada/);
  assert.deepEqual([n('SELECT COUNT(*) n FROM posts WHERE id = ?', id), n('SELECT COUNT(*) n FROM post_comments WHERE post_id = ?', id), n('SELECT COUNT(*) n FROM post_likes WHERE post_id = ?', id)], [0, 0, 0]);
  assert.equal((await new Visitor().html(`/novedades/${id}`)).status, 404);
});

test('denunciar una publicación y un comentario; el moderador los retira', async () => {
  const reason = 'Acoso, insultos o amenazas';
  const evaComment = db.prepare(`SELECT id FROM post_comments WHERE body = 'Comentario de eva'`).get().id;
  // No se denuncia lo propio.
  assert.match(await bea.send(`/denunciar?tipo=post&id=${anaPost}`, 'name="details"', { reason, details: 'Texto que no debería estar aquí', truth: '1', target: String(beaPost) }), /error=1/);
  assert.match(await bea.send(`/denunciar?tipo=post&id=${anaPost}`, 'name="details"', { reason, details: 'Texto que no debería estar aquí', truth: '1' }), /ok=1/);
  assert.match(await bea.send(`/denunciar?tipo=comment&id=${evaComment}`, 'name="details"', { reason, details: 'Comentario fuera de tono', truth: '1' }), /ok=1/);
  const rp = db.prepare(`SELECT id, about_user_id FROM reports WHERE kind = 'post' AND target_id = ?`).get(anaPost);
  const rc = db.prepare(`SELECT id, about_user_id FROM reports WHERE kind = 'comment' AND target_id = ?`).get(evaComment);
  assert.deepEqual([rp.about_user_id, rc.about_user_id], [1, 3]);
  const panel = (await eva.html('/admin/denuncias')).text;
  assert.match(panel, /Contenido denunciado/);
  assert.match(panel, /Retirar la publicación/);
  assert.match(panel, /Retirar el comentario/);
  // Sin motivo no se retira; con motivo, sí, y la denuncia queda resuelta.
  assert.match(await eva.send('/admin/denuncias', `name="id" value="${rp.id}"`, { action: 'removepost', note: '' }), /error=motivo/);
  await eva.send('/admin/denuncias', `name="id" value="${rp.id}"`, { action: 'removepost', note: 'Incumple las normas' });
  await eva.send('/admin/denuncias', `name="id" value="${rc.id}"`, { action: 'removepost', note: 'Incumple las normas' });
  assert.equal(n('SELECT COUNT(*) n FROM posts WHERE id = ?', anaPost), 0);
  assert.equal(n('SELECT COUNT(*) n FROM post_comments WHERE id = ?', evaComment), 0);
  assert.deepEqual(db.prepare(`SELECT status FROM reports WHERE id IN (?, ?)`).all(rp.id, rc.id).map((r) => r.status), ['actioned', 'actioned']);
  assert.equal(n(`SELECT COUNT(*) n FROM reports WHERE status = 'open'`), 0);
  // Quien no es moderador no entra al panel.
  assert.doesNotMatch((await ana.html('/admin/denuncias')).text, /Retirar la publicación/);
});

test('una denuncia no alcanza lo que otra persona publica después con el mismo número', async () => {
  // Sin AUTOINCREMENT, SQLite da a lo nuevo el número de lo último que se borró. La denuncia sigue apuntando a ese número.
  const reason = 'Acoso, insultos o amenazas';
  const pf = await ana.form('/novedades', 'name="body"');
  const x = Number((await ana.post('/novedades', { ...pf, body: 'Texto de ana denunciado' })).match(/#p(\d+)/)[1]);
  assert.match(await bea.send(`/denunciar?tipo=post&id=${x}`, 'name="details"', { reason, details: 'Texto que no debería estar aquí', truth: '1' }), /ok=1/);
  assert.match(await ana.send(`/novedades/${x}`, '¿Borrar esta publicación?'), /ok=borrada/);
  const y = Number((await bea.post('/novedades', { ...pf, body: 'Inocente de bea' })).match(/#p(\d+)/)[1]);
  assert.equal(y, x, 'la publicación nueva de bea tiene el número de la que se denunció');
  // Lo mismo con un comentario: eva comenta, ana lo denuncia, eva lo borra y ana comenta después.
  const p = `/novedades/${beaPost}`;
  await eva.send(p, 'Tu comentario', { body: 'Comentario de eva denunciado' });
  const c = db.prepare(`SELECT id FROM post_comments WHERE body = 'Comentario de eva denunciado'`).get().id;
  assert.match(await ana.send(`/denunciar?tipo=comment&id=${c}`, 'name="details"', { reason, details: 'Comentario fuera de tono', truth: '1' }), /ok=1/);
  assert.match(await eva.post(p, { ...(await eva.form(p, '¿Borrar este comentario?')), id: String(c) }), /ok=comentario_borrado/);
  await ana.send(p, 'Tu comentario', { body: 'Inocente de ana' });
  assert.equal(db.prepare(`SELECT id FROM post_comments WHERE body = 'Inocente de ana'`).get().id, c, 'el comentario nuevo de ana tiene el número del denunciado');
  const rp = db.prepare(`SELECT id FROM reports WHERE status = 'open' AND kind = 'post' AND target_id = ?`).get(x);
  const rc = db.prepare(`SELECT id FROM reports WHERE status = 'open' AND kind = 'comment' AND target_id = ?`).get(c);
  // El panel no enseña lo de otra persona como si fuera lo denunciado ni ofrece retirarlo.
  const panel = (await eva.html('/admin/denuncias')).text;
  assert.doesNotMatch(panel, /Inocente de (bea|ana)/);
  assert.match(panel, /El contenido ya no existe\./);
  assert.doesNotMatch(panel, /Retirar la publicación|Retirar el comentario/);
  // Y aunque se fuerce la acción, no se borra.
  await eva.send('/admin/denuncias', `name="id" value="${rp.id}"`, { action: 'removepost', note: 'Incumple las normas' });
  await eva.send('/admin/denuncias', `name="id" value="${rc.id}"`, { action: 'removepost', note: 'Incumple las normas' });
  assert.equal(n('SELECT COUNT(*) n FROM posts WHERE id = ? AND user_id = 2', y), 1);
  assert.equal(n('SELECT COUNT(*) n FROM post_comments WHERE id = ? AND user_id = 1', c), 1);
  assert.equal(n(`SELECT COUNT(*) n FROM reports WHERE status = 'open'`), 0);
});

test('denunciar no enseña lo que el feed esconde (cuentas suspendidas, personas bloqueadas)', async () => {
  const x = Number((await bea.post('/novedades', { ...(await bea.form('/novedades', 'name="body"')), body: 'Secreto de bea' })).match(/#p(\d+)/)[1]);
  await ana.send(`/novedades/${x}`, 'Tu comentario', { body: 'Comentario de ana en lo de bea' });
  const c = db.prepare(`SELECT id FROM post_comments WHERE body = 'Comentario de ana en lo de bea'`).get().id;
  const v = new Visitor();
  assert.match((await v.html(`/denunciar?tipo=post&id=${x}`)).text, /Secreto de bea/, 'con la cuenta activa se ve qué se denuncia');
  assert.match((await v.html(`/denunciar?tipo=comment&id=${c}`)).text, /Comentario de ana en lo de bea/);
  // Autor de la publicación suspendido: ni la publicación ni sus comentarios.
  db.exec('UPDATE users SET suspended = 1 WHERE id = 2');
  for (const q of [`tipo=post&id=${x}`, `tipo=comment&id=${c}`]) {
    const r = await v.html(`/denunciar?${q}`);
    assert.equal(r.status, 404, q);
    assert.doesNotMatch(r.text, /Secreto de bea|Comentario de ana en lo de bea|bea_prueba/, q);
  }
  db.exec('UPDATE users SET suspended = 0 WHERE id = 2');
  // Autor del comentario suspendido.
  db.exec('UPDATE users SET suspended = 1 WHERE id = 1');
  assert.equal((await v.html(`/denunciar?tipo=comment&id=${c}`)).status, 404);
  db.exec('UPDATE users SET suspended = 0 WHERE id = 1');
  // Quien mira ha bloqueado a la autora: tampoco, como en el feed.
  db.exec('INSERT INTO blocks (user_id, blocked_id) VALUES (3, 2)');
  assert.equal((await eva.html(`/denunciar?tipo=post&id=${x}`)).status, 404);
  assert.equal((await eva.html(`/denunciar?tipo=comment&id=${c}`)).status, 404);
  db.exec('DELETE FROM blocks WHERE user_id = 3 AND blocked_id = 2');
  assert.equal((await eva.html(`/denunciar?tipo=comment&id=${c}`)).status, 200);
});

test('perfil con sus publicaciones; paginación del feed', async () => {
  assert.match((await new Visitor().html('/u/bea_prueba')).text, /ver=publicaciones/);
  assert.match((await new Visitor().html('/u/bea_prueba?ver=publicaciones')).text, /Este es el que busco/);
  assert.match((await new Visitor().html('/u/bea_prueba?ppag=1')).text, /Con foto/);
  // Mis propias publicaciones: el perfil vacío de eva enseña la pestaña a ella sola.
  assert.match((await eva.html('/u/eva_prueba?ppag=1')).text, /Todavía no has publicado nada/);
  assert.doesNotMatch((await new Visitor().html('/u/eva_prueba')).text, /ver=publicaciones/);
  const ins = db.prepare(`INSERT INTO posts (user_id, body, created_at) VALUES (2, ?, datetime('now', ?))`);
  for (let i = 0; i < 25; i++) ins.run(`Relleno ${i}`, `-${i + 1} minutes`);
  const p1 = (await new Visitor().html('/novedades')).text;
  assert.equal((p1.match(/<article class="cm-post/g) ?? []).length, 20);
  assert.match(p1, /pag=2/);
  const p2 = (await new Visitor().html('/novedades?pag=2')).text;
  assert.ok((p2.match(/<article class="cm-post/g) ?? []).length >= 5);
  assert.equal((await new Visitor().html('/novedades?pag=9999&ver=constructor')).status, 200);
});

test('topes: publicaciones, comentarios y «me gusta»', async () => {
  const fer = new Visitor('4.4.4.4');
  assert.equal(await join(fer, 'fer_prueba'), '/garaje');
  const uid = db.prepare(`SELECT id FROM users WHERE username = 'fer_prueba'`).get().id;
  const pf = await fer.form('/novedades', 'name="body"');
  // 10 publicaciones por hora: la undécima no entra, y un intento que no pasa la validación sigue avisando de lo suyo.
  for (let i = 0; i < 10; i++) assert.match(await fer.post('/novedades', { ...pf, body: `Tope ${i}` }), /ok=post/, `publicación ${i + 1}`);
  assert.match(await fer.post('/novedades', { ...pf, body: 'Una de más' }), /error=limite/);
  assert.match(await fer.post('/novedades', { ...pf, body: '' }), /error=vacio/);
  assert.equal(n('SELECT COUNT(*) n FROM posts WHERE user_id = ?', uid), 10);
  // 30 al día: se vacía el cupo de la hora y se apunta uso de hace dos horas hasta llegar a 30.
  const used = db.prepare(`INSERT INTO throttle (key, at) VALUES (?, datetime('now', '-2 hours'))`);
  db.prepare('DELETE FROM throttle WHERE key = ?').run(`post:${uid}`);
  for (let i = 0; i < 20; i++) used.run(`postday:${uid}`);
  assert.match(await fer.post('/novedades', { ...pf, body: 'Otra más' }), /error=limite/);
  assert.equal(n('SELECT COUNT(*) n FROM posts WHERE user_id = ?', uid), 10);
  // 500 comentarios por publicación: aviso propio, distinto del de ir deprisa.
  const own = db.prepare(`SELECT id FROM posts WHERE user_id = ? AND body = 'Tope 0'`).get(uid).id;
  const ins = db.prepare('INSERT INTO post_comments (post_id, user_id, body) VALUES (?, ?, ?)');
  for (let i = 0; i < 500; i++) ins.run(own, uid, `Relleno ${i}`);
  const full = await fer.send(`/novedades/${own}`, 'Tu comentario', { body: 'El 501' });
  assert.match(full, /error=lleno/);
  assert.match((await fer.html(full)).text, /Esta publicación ya tiene el máximo de comentarios/);
  assert.equal(n('SELECT COUNT(*) n FROM post_comments WHERE post_id = ?', own), 500);
  // 30 comentarios por hora.
  for (let i = 0; i < 30; i++) used.run(`comment:${uid}`);
  db.prepare(`UPDATE throttle SET at = datetime('now', '-10 minutes') WHERE key = ?`).run(`comment:${uid}`);
  const fast = await fer.send(`/novedades/${beaPost}`, 'Tu comentario', { body: 'Uno de más' });
  assert.match(fast, /error=limite_comentarios/);
  assert.match((await fer.html(fast)).text, /Has comentado mucho en poco tiempo/);
  assert.equal(n(`SELECT COUNT(*) n FROM post_comments WHERE user_id = ? AND body = 'Uno de más'`, uid), 0);
  // 300 «me gusta» por hora.
  for (let i = 0; i < 300; i++) used.run(`like:${uid}`);
  db.prepare(`UPDATE throttle SET at = datetime('now', '-10 minutes') WHERE key = ?`).run(`like:${uid}`);
  await fer.send(`/novedades/${beaPost}`, '♡');
  assert.equal(n('SELECT COUNT(*) n FROM post_likes WHERE user_id = ?', uid), 0);
});

test('borrar la cuenta borra sus publicaciones, comentarios, «me gusta» y fotos', async () => {
  // bea tiene publicaciones (una con foto); comenta y da «me gusta» en una de eva.
  const ev = await eva.post('/novedades', { ...(await eva.form('/novedades', 'name="body"')), body: 'De eva' });
  const evaPost = Number(ev.match(/#p(\d+)/)[1]);
  await bea.send(`/novedades/${evaPost}`, '♡');
  await bea.send(`/novedades/${evaPost}`, 'Tu comentario', { body: 'De bea en la de eva' });
  assert.ok(n('SELECT COUNT(*) n FROM posts WHERE user_id = 2') > 0);
  const file = path.join(DATA, 'uploads', `post-${photoPost}.webp`);
  assert.ok(fs.existsSync(file));
  assert.match(await bea.send('/cuenta', 'Tu contraseña, para confirmar', { password: 'clave-larga-1' }), /ok=cuenta/);
  assert.deepEqual([
    n('SELECT COUNT(*) n FROM posts WHERE user_id = 2'),
    n('SELECT COUNT(*) n FROM post_comments WHERE user_id = 2'),
    n('SELECT COUNT(*) n FROM post_likes WHERE user_id = 2'),
    n('SELECT COUNT(*) n FROM post_comments WHERE post_id NOT IN (SELECT id FROM posts)'),
    n('SELECT COUNT(*) n FROM post_likes WHERE post_id NOT IN (SELECT id FROM posts)'),
  ], [0, 0, 0, 0, 0]);
  assert.ok(!fs.existsSync(file), 'la foto se borra del disco');
  assert.equal(n('SELECT COUNT(*) n FROM posts WHERE id = ?', evaPost), 1, 'lo de los demás se queda');
  assert.doesNotMatch((await new Visitor().html('/novedades')).text, /bea_prueba/);
  // El registro de errores no guarda textos de las publicaciones.
  assert.doesNotMatch(server.log, /Mi primer coche|De bea en la de eva/);
});
