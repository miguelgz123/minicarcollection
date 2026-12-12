// Mercado de valores (/tendencias, lib/mercado-valores.mjs): agregado de ventas por modelo, órdenes, paginación en dos
// tramos (con ventas y resto del catálogo), «Solo con ventas», ventas de una página, últimas ventas y minigráfico.
// Base temporal propia; no toca data/app.db.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';

const dir = fs.mkdtempSync(path.join(import.meta.dirname, '../../trabajo/_pruebas/valores-'));
process.env.DATA_DIR = dir;
const { openDb } = await import('../../lib/dbcore.mjs');
const M = await import('../../lib/mercado-valores.mjs');
const db = openDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// Siete modelos: a, b, c, d con ventas; e, f, g sin ninguna (g es un monster truck, fuera del alcance «car»).
db.exec(`INSERT INTO cars (id, name, year, kind, image_url) VALUES
  ('a', 'Alfa', 2020, 'car', 'x'), ('b', 'Bravo', 2021, 'car', 'x'), ('c', 'Charlie', 2019, 'car', 'x'),
  ('d', 'Delta', 2018, 'car', 'x'), ('e', 'Echo', 2024, 'car', 'x'), ('f', 'Foxtrot', 2023, 'car', NULL),
  ('g', 'Golf', 2025, 'monster', 'x');
  INSERT INTO users (id, username, pass_hash) VALUES (1, 'u1', 'x'), (2, 'u2', 'x'), (3, 'redline_rafa', 'x')`);
const venta = (car, price, at, status = 'sold', seller = 1, buyer = 2) => db.prepare(
  `INSERT INTO listings (seller_id, car_id, price, condition, packaging, status, buyer_id, sold_at) VALUES (?, ?, ?, 'Nuevo', 'Suelto', ?, ?, ?)`,
).run(seller, car, price, status, buyer, status === 'sold' ? at : null);

// a: 3 ventas, la última (12 €) el 10 nov. b: 1 venta (30 €) el 20 nov, la más reciente de todas.
// c: 2 ventas, última (4 €) el 1 nov. d: 1 venta (8 €) el 5 nov, de una cuenta de la semilla (datos de ejemplo).
venta('a', 10, '2026-10-01 10:00:00');
venta('a', 20, '2026-10-20 10:00:00');
venta('a', 12, '2026-11-10 10:00:00');
venta('b', 30, '2026-11-20 10:00:00');
venta('c', 6, '2026-09-01 10:00:00');
venta('c', 4, '2026-11-01 10:00:00');
venta('d', 8, '2026-11-05 10:00:00', 'sold', 3, 1);
// No son ventas: un anuncio activo de e y uno retirado de f.
venta('e', 99, '2026-11-30 10:00:00', 'active');
venta('f', 77, '2026-11-30 10:00:00', 'cancelled');

const coches = { from: 'cars c', w: 'WHERE c.kind = ?', params: ['car'] };
const todo = { from: 'cars c', w: '', params: [] };
const ids = (r) => r.rids.map((rid) => db.prepare('SELECT id FROM cars WHERE rid = ?').get(rid).id);

test('agregado: una fila por modelo vendido, con nº de ventas, última fecha y último precio; usa el índice parcial', () => {
  M.asegurarIndice(db);
  const filas = Object.fromEntries(db.prepare(M.AGREGADO).all().map((r) => [r.car_id, { n: r.n, ult: r.ult, precio: r.precio }]));
  assert.deepEqual(Object.keys(filas).sort(), ['a', 'b', 'c', 'd'], 'ni el activo ni el retirado cuentan');
  assert.deepEqual(filas.a, { n: 3, ult: '2026-11-10 10:00:00', precio: 12 }, 'el precio es el de la venta más reciente, no el máximo');
  assert.deepEqual(filas.c, { n: 2, ult: '2026-11-01 10:00:00', precio: 4 });
  const plan = db.prepare(`EXPLAIN QUERY PLAN ${M.AGREGADO}`).all().map((r) => r.detail).join(' | ');
  assert.match(plan, /listings_vendidas/);
  assert.doesNotMatch(plan, /TEMP B-TREE/, 'sin ordenar a mano');
});

test('orden por defecto: vendidos recientemente y después el resto del catálogo', () => {
  assert.equal(M.ordenDe(undefined), 'recientes');
  assert.equal(M.ordenDe('raro'), 'recientes');
  assert.equal(M.ordenDe('constructor'), 'recientes', 'solo claves propias');
  const r = M.paginaValores(db, coches, { size: 10 });
  assert.deepEqual(ids(r), ['b', 'a', 'd', 'c', 'e', 'f'], 'con ventas por fecha; sin ventas, con foto primero');
  assert.equal(r.total, 6);
  assert.equal(r.conVentas, 4);
  assert.equal(r.pages, 1);
});

test('otros órdenes: más ventas, último precio ↑↓ y nombre', () => {
  assert.deepEqual(ids(M.paginaValores(db, coches, { orden: 'ventas', size: 10 })), ['a', 'c', 'b', 'd', 'e', 'f']);
  assert.deepEqual(ids(M.paginaValores(db, coches, { orden: 'precio_asc', size: 10 })), ['c', 'd', 'a', 'b', 'e', 'f']);
  assert.deepEqual(ids(M.paginaValores(db, coches, { orden: 'precio_desc', size: 10 })), ['b', 'a', 'd', 'c', 'e', 'f']);
  assert.deepEqual(ids(M.paginaValores(db, coches, { orden: 'nombre', size: 10 })), ['a', 'b', 'c', 'd', 'e', 'f'], 'por nombre, con y sin ventas juntos');
});

test('paginación: el paso del tramo con ventas al resto no repite ni salta modelos', () => {
  for (const orden of Object.keys(M.ORDENES)) {
    for (const size of [2, 3, 4, 5]) {
      const vistos = [];
      const pages = M.paginaValores(db, coches, { orden, size }).pages;
      for (let page = 1; page <= pages; page++) vistos.push(...ids(M.paginaValores(db, coches, { orden, page, size })));
      assert.deepEqual(vistos, ids(M.paginaValores(db, coches, { orden, size: 10 })), `${orden}, de ${size} en ${size}`);
    }
  }
  const p2 = M.paginaValores(db, coches, { page: 2, size: 3 });
  assert.deepEqual(ids(p2), ['c', 'e', 'f']);
  assert.equal(M.paginaValores(db, coches, { page: 99, size: 3 }).page, 2, 'una página que no existe va a la última');
});

test('«Solo con ventas» y alcance: los filtros del catálogo se aplican a las dos partes', () => {
  const r = M.paginaValores(db, coches, { soloVentas: true, size: 10 });
  assert.deepEqual(ids(r), ['b', 'a', 'd', 'c']);
  assert.equal(r.total, 4);
  const anio = { from: 'cars c', w: 'WHERE c.kind = ? AND c.year >= ?', params: ['car', 2020] };
  const s = M.paginaValores(db, anio, { size: 10 });
  assert.deepEqual(ids(s), ['b', 'a', 'e', 'f']);
  assert.equal(s.conVentas, 2);
  assert.equal(M.paginaValores(db, todo, { size: 10 }).total, 7, 'todo el catálogo, también el monster truck');
});

test('ventas de una página: una consulta para todas las tarjetas, solo los modelos con ventas', () => {
  const v = M.ventasDePagina(db, ['a', 'b', 'd', 'e', 'zz']);
  assert.deepEqual([...v.keys()].sort(), ['a', 'b', 'd']);
  assert.equal(v.get('a').n, 3);
  assert.equal(v.get('a').ultimo, 12);
  assert.equal(v.get('a').fecha, '2026-11-10 10:00:00');
  assert.deepEqual(v.get('a').puntos.map((p) => p.precio), [10, 20, 12], 'en orden de fecha');
  assert.equal(v.get('a').ejemplo, false);
  assert.equal(v.get('d').ejemplo, true, 'cuenta de la semilla → datos de ejemplo');
  assert.equal(M.ventasDePagina(db, []).size, 0);
});

test('últimas ventas: de la más reciente a la más antigua, con el modelo', () => {
  const u = M.ultimasVentas(db, 3);
  assert.deepEqual(u.map((x) => [x.car.id, x.price]), [['b', 30], ['a', 12], ['d', 8]]);
  assert.equal(u[2].ejemplo, true);
  assert.equal(M.ultimasVentas(db, 50).length, 7);
  assert.equal(M.contarVentas(db), 7, 'ni el activo ni el retirado');
});

test('minigráfico: nada con menos de 2 ventas; eje de fechas real; precios iguales en el centro', () => {
  assert.equal(M.lineaMini([]), null);
  assert.equal(M.lineaMini([{ t: 0, precio: 5 }]), null);
  assert.equal(M.lineaMini([{ t: 0, precio: 10 }, { t: 1, precio: 20 }, { t: 3, precio: 10 }], 100, 28, 2), '2,26 34,2 98,26');
  assert.equal(M.lineaMini([{ t: 0, precio: 7 }, { t: 5, precio: 7 }], 100, 28, 2), '2,14 98,14');
  assert.equal(M.lineaMini([{ t: 4, precio: 1 }, { t: 4, precio: 2 }], 100, 28, 2), '2,26 98,2', 'mismo día: repartidas a lo ancho');
});
