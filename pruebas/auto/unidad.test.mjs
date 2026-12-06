// Reglas sin servidor: plazos de los tratos, IP fiable y comprobación de arranque.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';

const dir = fs.mkdtempSync(path.join(import.meta.dirname, '../../trabajo/_pruebas/unidad-'));
process.env.DATA_DIR = dir;
const { openDb } = await import('../../lib/dbcore.mjs');
const { sweepDeals } = await import('../../lib/dealcore.mjs');
const { ipFrom } = await import('../../lib/ip.mjs');
const { problems } = await import('../../lib/config.mjs');
const { safePath } = await import('../../lib/safepath.mjs');
const { sniff } = await import('../../lib/photo.mjs');
const db = openDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

db.exec(`INSERT INTO cars (id, name) VALUES ('c1', 'Coche'); INSERT INTO users (id, username, pass_hash) VALUES (1, 'vende', 'x'), (2, 'compra', 'x'), (3, 'otro', 'x')`);
function deal(status, days, { qty = 1 } = {}) {
  const g = Number(db.prepare(`INSERT INTO garage (user_id, car_id, qty) VALUES (1, 'c1', ?)`).run(qty).lastInsertRowid);
  const l = Number(db.prepare(`INSERT INTO listings (seller_id, car_id, garage_id, price, condition, packaging, status) VALUES (1, 'c1', ?, 10, 'Como nuevo', 'Suelto', ?)`).run(g, status === 'open' ? 'active' : 'reserved').lastInsertRowid);
  // updated_at reciente: los mensajes no deben alargar el plazo.
  const d = Number(db.prepare(`INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price, status, step_at) VALUES (?, 'c1', 1, 2, 10, ?, datetime('now', ?))`).run(l, status, `-${days} days`).lastInsertRowid);
  return { d, l, g };
}
const st = ({ d, l }) => [db.prepare('SELECT status FROM deals WHERE id = ?').get(d).status, db.prepare('SELECT status FROM listings WHERE id = ?').get(l).status];

test('dentro del plazo no cambia nada', () => {
  const all = [deal('open', 13), deal('accepted', 6), deal('paid', 29), deal('shipped', 44)];
  assert.equal(sweepDeals(db).length, 0);
  assert.deepEqual(all.map((x) => st(x)[0]), ['open', 'accepted', 'paid', 'shipped']);
});
test('interesado y reservado se cancelan; el coche vuelve a la venta', () => {
  const a = deal('open', 15), b = deal('accepted', 8);
  sweepDeals(db);
  assert.deepEqual(st(a), ['cancelled', 'active']);
  assert.deepEqual(st(b), ['cancelled', 'active']);
});
test('pagado sin enviar se cierra, retira el anuncio y avisa a moderación', () => {
  const a = deal('paid', 31);
  sweepDeals(db);
  assert.deepEqual(st(a), ['cancelled', 'cancelled']);
  assert.equal(db.prepare(`SELECT about_user_id u FROM reports WHERE kind = 'deal' AND target_id = ? AND status = 'open'`).get(a.d).u, 1);
});
test('enviado sin noticias se da por recibido y mueve una sola unidad', () => {
  const a = deal('shipped', 46, { qty: 2 });
  const b = deal('shipped', 46);
  const rival = Number(db.prepare(`INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price) VALUES (?, 'c1', 1, 3, 10)`).run(a.l).lastInsertRowid);
  const freed = sweepDeals(db).map((x) => x.freed);
  assert.deepEqual(st(a), ['received', 'sold']);
  assert.equal(db.prepare('SELECT qty FROM garage WHERE id = ?').get(a.g).qty, 1);
  assert.deepEqual(freed, [null, b.g]);
  assert.equal(db.prepare('SELECT status FROM deals WHERE id = ?').get(rival).status, 'declined');
});
test('una denuncia abierta pausa el plazo', () => {
  const a = deal('shipped', 90);
  db.prepare(`INSERT INTO reports (kind, target_id, reporter_id, reason) VALUES ('deal', ?, 2, 'x')`).run(a.d);
  sweepDeals(db);
  assert.equal(st(a)[0], 'shipped');
});
test('la IP se cuenta desde la derecha: lo que inventa el visitante no vale', () => {
  assert.equal(ipFrom('6.6.6.6, 1.2.3.4'), '1.2.3.4');
  assert.equal(ipFrom('6.6.6.6, 1.2.3.4, 10.0.0.1', '2'), '1.2.3.4');
  assert.equal(ipFrom('::ffff:1.2.3.4'), '1.2.3.4');
  assert.equal(ipFrom(null), 'local');
  assert.equal(ipFrom('2001:db8:1:2:aaaa::1'), ipFrom('2001:0db8:1:2:bbbb:cccc:dddd:eeee'));
  assert.notEqual(ipFrom('2001:db8:1:2::1'), ipFrom('2001:db8:1:3::1'));
});
test('sin configuración no se abre; con todo, sí', () => {
  assert.ok(problems({}, { demoUsers: 1, cars: 0 }).length >= 11);
  const env = { SITE_URL: 'https://x.es', SMTP_URL: 'smtps://a:b@c:465', MAIL_FROM: 'P <a@x.es>', DATA_DIR: '/d', LEGAL_OWNER: 'a', LEGAL_TAX_ID: 'a', LEGAL_ADDRESS: 'a', LEGAL_EMAIL: 'a', LEGAL_HOSTING: 'a' };
  assert.deepEqual(problems(env, { demoUsers: 0, cars: 30000 }), []);
  assert.equal(problems({ ...env, SITE_URL: 'http://x.es' }, { demoUsers: 0, cars: 30000 }).length, 1);
});
test('redirecciones: nunca a otra web', () => {
  for (const bad of ['//x.es', '/.//x.es', '/a/..//x.es', '/%2e//x.es', '/\\x.es', 'https://x.es', '/\t/x.es', '', undefined]) assert.equal(safePath(bad, '/garaje'), '/garaje', String(bad));
  assert.equal(safePath('/coche/a%20b?x=1#y'), '/coche/a%20b?x=1#y');
});
test('fotos: tipo y tamaño reales', () => {
  const png = Buffer.alloc(40); png.write('\x89PNG\r\n\x1a\n', 0, 'latin1'); png.write('IHDR', 12); png.writeUInt32BE(640, 16); png.writeUInt32BE(300, 20);
  assert.deepEqual(sniff(png), { type: 'image/png', w: 640, h: 300 });
  const jpg = Buffer.alloc(40); jpg.set([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8]); jpg.writeUInt16BE(900, 13); jpg.writeUInt16BE(1200, 15);
  assert.deepEqual(sniff(jpg), { type: 'image/jpeg', w: 1200, h: 900 });
  assert.equal(sniff(Buffer.from('<html><script>alert(1)</script></html>')), null);
});
