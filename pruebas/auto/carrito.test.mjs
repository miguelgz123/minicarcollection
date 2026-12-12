// Carrito y caja del mercado (lib/carrito.mjs): apartar y quitar, lo que no se puede apartar, la caja y la carrera
// entre dos compradores con conexiones distintas a la misma base (dos hilos, como dos peticiones del servidor).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { after, test } from 'node:test';

const dir = fs.mkdtempSync(path.join(import.meta.dirname, '../../trabajo/_pruebas/carrito-'));
process.env.DATA_DIR = dir;
const { openDb } = await import('../../lib/dbcore.mjs');
const C = await import('../../lib/carrito.mjs');
const db = openDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

db.exec(`INSERT INTO cars (id, name) VALUES ('c1', 'Coche uno'), ('c2', 'Coche dos');
  INSERT INTO users (id, username, pass_hash) VALUES (1, 'vende', 'x'), (2, 'compra', 'x'), (3, 'otro', 'x'), (4, 'tercero', 'x')`);
function listing(seller, price, status = 'active', car = 'c1') {
  const g = Number(db.prepare(`INSERT INTO garage (user_id, car_id) VALUES (?, ?)`).run(seller, car).lastInsertRowid);
  return Number(db.prepare(`INSERT INTO listings (seller_id, car_id, garage_id, price, condition, packaging, status) VALUES (?, ?, ?, ?, 'Como nuevo', 'Suelto', ?)`)
    .run(seller, car, g, price, status).lastInsertRowid);
}
const lst = (id) => db.prepare('SELECT status FROM listings WHERE id = ?').get(id).status;
const buyer = { id: 2, username: 'compra' };

test('apartar y quitar; el mismo anuncio no entra dos veces', () => {
  const a = listing(1, 5), b = listing(3, 7.5, 'active', 'c2');
  assert.equal(C.cartAdd(db, 2, a), null);
  assert.equal(C.cartAdd(db, 2, a), null);
  assert.equal(C.cartAdd(db, 2, b), null);
  assert.equal(C.cartCount(db, 2), 2);
  assert.deepEqual([...C.cartIds(db, 2)].sort(), [a, b].sort());
  const rows = C.cartRows(db, 2);
  assert.equal(C.bySeller(rows).length, 2, 'un grupo por vendedor');
  assert.equal(C.total(rows), 12.5);
  assert.ok(C.cartRemove(db, 2, a));
  assert.ok(!C.cartRemove(db, 2, a));
  assert.equal(C.cartCount(db, 2), 1);
  C.cartRemove(db, 2, b);
  assert.equal(lst(a), 'active', 'apartar no reserva');
});

test('no se puede apartar lo propio, lo vendido, lo reservado ni lo que no existe', () => {
  const mine = listing(2, 3), sold = listing(1, 3, 'sold'), res = listing(1, 3, 'reserved'), off = listing(1, 3, 'removed');
  assert.equal(C.cartAdd(db, 2, mine), 'mine');
  assert.equal(C.cartAdd(db, 2, sold), 'sold');
  assert.equal(C.cartAdd(db, 2, res), 'reserved');
  assert.equal(C.cartAdd(db, 2, off), 'off');
  assert.equal(C.cartAdd(db, 2, 999999), 'gone');
  assert.equal(C.cartCount(db, 2), 0);
});

test('un anuncio que se vende después queda marcado en el carrito', () => {
  const a = listing(1, 4);
  C.cartAdd(db, 2, a);
  db.prepare(`UPDATE listings SET status = 'sold' WHERE id = ?`).run(a);
  assert.equal(C.cartRows(db, 2).find((r) => r.id === a)?.block, 'sold');
  C.cartRemove(db, 2, a);
});

test('la caja crea un trato reservado por anuncio, reserva los anuncios y vacía el carrito', () => {
  const a = listing(1, 10), b = listing(3, 2.2, 'active', 'c2');
  C.cartAdd(db, 2, a); C.cartAdd(db, 2, b);
  const r = C.checkout(db, buyer, [a, b], 12.2);
  assert.ok(r.ok);
  assert.equal(r.deals.length, 2);
  for (const d of r.deals) {
    const deal = db.prepare('SELECT status, buyer_id, step_at FROM deals WHERE id = ?').get(d);
    assert.equal(deal.status, 'accepted');
    assert.equal(deal.buyer_id, 2);
    assert.ok(deal.step_at, 'arranca el plazo del trato');
    assert.ok(db.prepare(`SELECT 1 FROM messages WHERE deal_id = ? AND body = '#buynow|compra'`).get(d), 'aviso en el chat');
  }
  assert.deepEqual([lst(a), lst(b)], ['reserved', 'reserved']);
  assert.equal(C.cartCount(db, 2), 0);
  assert.equal(C.cartAdd(db, 4, a), 'reserved', 'otro comprador ya no puede apartarlo');
});

test('si el total cambió, la caja no hace nada', () => {
  const a = listing(1, 9);
  C.cartAdd(db, 2, a);
  const r = C.checkout(db, buyer, [a], 8);
  assert.ok(!r.ok);
  assert.ok(r.changed);
  assert.equal(lst(a), 'active');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM deals WHERE listing_id = ?').get(a).n, 0);
  assert.equal(C.cartCount(db, 2), 1, 'el carrito sigue igual');
  C.cartRemove(db, 2, a);
});

test('si un anuncio ya no está, la caja no reserva ninguno', () => {
  const a = listing(1, 1), b = listing(3, 1);
  db.prepare(`UPDATE listings SET status = 'sold' WHERE id = ?`).run(b);
  const r = C.checkout(db, buyer, [a, b], 2);
  assert.ok(!r.ok);
  assert.deepEqual(r.lost, [{ id: b, why: 'sold' }]);
  assert.equal(lst(a), 'active', 'todo o nada');
});

test('si ya había preguntado por el coche, su trato abierto pasa a reservado', () => {
  const a = listing(1, 6);
  const open = Number(db.prepare(`INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price, status) VALUES (?, 'c1', 1, 2, 5, 'open')`).run(a).lastInsertRowid);
  const r = C.checkout(db, buyer, [a], 6);
  assert.ok(r.ok);
  assert.deepEqual(r.deals, [open]);
  const d = db.prepare('SELECT status, price FROM deals WHERE id = ?').get(open);
  assert.deepEqual([d.status, d.price], ['accepted', 6]);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM deals WHERE listing_id = ?').get(a).n, 1);
});

test('carrera: dos compradores pasan por caja a la vez con el mismo anuncio y solo gana uno', async () => {
  for (let round = 0; round < 5; round++) {
    const a = listing(1, 3);
    C.cartAdd(db, 2, a); C.cartAdd(db, 4, a);
    const url = pathToFileURL(path.join(import.meta.dirname, '../../lib/')).href;
    // Cada hilo abre su propia conexión y espera la señal para pasar por caja a la vez que el otro.
    const code = `const { parentPort, workerData: w } = require('node:worker_threads');
      Promise.all([import(${JSON.stringify(url + 'dbcore.mjs')}), import(${JSON.stringify(url + 'carrito.mjs')})]).then(([D, C]) => {
        const db = D.openDb();
        parentPort.postMessage('ready');
        parentPort.once('message', () => {
          const r = C.checkout(db, w.buyer, [w.id], 3);
          db.close();
          parentPort.postMessage(r);
        });
      });`;
    const run = (b) => new Worker(code, { eval: true, workerData: { buyer: b, id: a }, env: { ...process.env, DATA_DIR: dir } });
    const ws = [run(buyer), run({ id: 4, username: 'tercero' })];
    await Promise.all(ws.map((w) => new Promise((ok) => w.once('message', ok))));
    const out = await Promise.all(ws.map((w) => { const p = new Promise((ok) => w.once('message', ok)); w.postMessage('go'); return p; }));
    await Promise.all(ws.map((w) => w.terminate()));
    assert.equal(out.filter((r) => r.ok).length, 1, `ronda ${round}: un solo ganador`);
    const lost = out.find((r) => !r.ok);
    assert.equal(lost.lost[0].why, 'reserved');
    assert.equal(lst(a), 'reserved');
    const deals = db.prepare('SELECT buyer_id FROM deals WHERE listing_id = ?').all(a);
    assert.equal(deals.length, 1, 'un solo trato');
    const winner = out[0].ok ? 2 : 4, loser = winner === 2 ? 4 : 2;
    assert.equal(deals[0].buyer_id, winner);
    assert.ok(C.cartIds(db, loser).has(a), 'al que pierde le queda en el carrito, marcado');
    assert.equal(C.cartRows(db, loser).find((r) => r.id === a).block, 'reserved');
    C.cartRemove(db, loser, a);
  }
});
