// Historial de ventas por modelo (lib/historial-ventas.mjs): consulta, línea, velas por periodo, sin ventas y una sola venta.
// Base temporal propia; no toca data/app.db.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';

const dir = fs.mkdtempSync(path.join(import.meta.dirname, '../../trabajo/_pruebas/historial-'));
process.env.DATA_DIR = dir;
const { openDb } = await import('../../lib/dbcore.mjs');
const H = await import('../../lib/historial-ventas.mjs');
const db = openDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

// Modelos y usuarios ficticios: u1/u2 «reales», redline_rafa es de la semilla de demostración.
db.exec(`INSERT INTO cars (id, name) VALUES ('a', 'Modelo A'), ('b', 'Modelo B'), ('c', 'Modelo C'), ('d', 'Modelo D');
         INSERT INTO users (id, username, pass_hash) VALUES (1, 'u1', 'x'), (2, 'u2', 'x'), (3, 'redline_rafa', 'x')`);
const venta = (car, price, at, status = 'sold', seller = 1, buyer = 2) => db.prepare(
  `INSERT INTO listings (seller_id, car_id, price, condition, packaging, status, buyer_id, sold_at) VALUES (?, ?, ?, 'Nuevo', 'Suelto', ?, ?, ?)`,
).run(seller, car, price, status, buyer, status === 'sold' ? at : null);

// Modelo A: varias ventas en noviembre de 2026 (lunes 2, miércoles 4, lunes 9…), insertadas desordenadas.
venta('a', 12, '2026-11-04 10:00:00');
venta('a', 10, '2026-11-02 09:00:00');
venta('a', 15, '2026-11-04 18:00:00');
venta('a', 8, '2026-11-09 12:00:00');
venta('a', 20, '2026-10-15 12:00:00');
venta('a', 99, '2026-11-05 12:00:00', 'active'); // anuncio activo: no es una venta
venta('a', 77, '2026-11-06 12:00:00', 'cancelled'); // retirado: tampoco
// Modelo B: una sola venta. Modelo C: ninguna. Modelo D: venta de una cuenta de ejemplo.
venta('b', 5.5, '2026-11-20 08:00:00');
venta('d', 3, '2026-11-20 08:00:00', 'sold', 3, 1);

const AHORA = new Date('2026-12-11T12:00:00Z');

test('consulta: solo ventas cerradas del modelo, en orden de fecha', () => {
  const v = H.ventasDeModelo(db, 'a');
  assert.deepEqual(v.map((x) => x.price), [20, 10, 12, 15, 8]);
  assert.ok(v.every((x) => x.ejemplo === false));
  assert.deepEqual(H.ventasDeModelo(db, 'c'), []);
  assert.equal(H.ventasDeModelo(db, 'd')[0].ejemplo, true, 'vendedor de la semilla → datos de ejemplo');
});

test('línea: un punto por venta, sin inventar puntos', () => {
  const p = H.puntosLinea(H.ventasDeModelo(db, 'a'));
  assert.equal(p.length, 5);
  assert.deepEqual(p.map((x) => x.precio), [20, 10, 12, 15, 8]);
  assert.ok(p.every((x, i) => i === 0 || x.t >= p[i - 1].t));
});

test('velas por día: apertura, máximo, mínimo y cierre; días sin ventas no tienen vela', () => {
  const v = H.velas(H.ventasDeModelo(db, 'a'), 'dia');
  assert.deepEqual(v.map((x) => x.clave), ['2026-10-15', '2026-11-02', '2026-11-04', '2026-11-09']);
  const d4 = v[2];
  assert.deepEqual([d4.o, d4.h, d4.l, d4.c, d4.n], [12, 15, 12, 15, 2]);
});

test('velas por semana (lunes) y por mes', () => {
  const ventas = H.ventasDeModelo(db, 'a');
  const s = H.velas(ventas, 'semana');
  assert.deepEqual(s.map((x) => x.clave), ['2026-10-12', '2026-11-02', '2026-11-09']);
  assert.deepEqual([s[1].o, s[1].h, s[1].l, s[1].c, s[1].n], [10, 15, 10, 15, 3]);
  assert.equal(s[1].fin - s[1].t, 7 * 86_400_000);
  const m = H.velas(ventas, 'mes');
  assert.deepEqual(m.map((x) => x.clave), ['2026-10-01', '2026-11-01']);
  assert.deepEqual([m[1].o, m[1].h, m[1].l, m[1].c, m[1].n], [10, 15, 8, 8, 4]);
  assert.equal(new Date(m[1].fin).toISOString().slice(0, 10), '2026-12-01');
});

test('una sola venta: un punto y una vela-raya (o = h = l = c)', () => {
  const v = H.ventasDeModelo(db, 'b');
  assert.equal(H.puntosLinea(v).length, 1);
  const [vela] = H.velas(v, 'mes');
  assert.deepEqual([vela.o, vela.h, vela.l, vela.c, vela.n], [5.5, 5.5, 5.5, 5.5, 1]);
  assert.deepEqual(H.resumenVentas(v), { n: 1, ultimo: 5.5, min: 5.5, max: 5.5, mediana: 5.5 });
});

test('sin ventas: nada que pintar y resumen vacío', () => {
  const v = H.ventasDeModelo(db, 'c');
  assert.deepEqual(H.puntosLinea(v), []);
  assert.deepEqual(H.velas(v, 'dia'), []);
  assert.deepEqual(H.resumenVentas(v), { n: 0, ultimo: null, min: null, max: null, mediana: null });
});

test('resumen: último precio es el de la venta más reciente; mediana par e impar', () => {
  const v = H.ventasDeModelo(db, 'a');
  assert.deepEqual(H.resumenVentas(v), { n: 5, ultimo: 8, min: 8, max: 20, mediana: 12 });
  assert.equal(H.resumenVentas(v.slice(0, 4)).mediana, 13.5);
});

test('rangos: 30 días deja fuera lo anterior; valores raros caen en «todo» y «linea»', () => {
  const v = H.ventasDeModelo(db, 'a');
  assert.deepEqual(H.enRango(v, '30d', AHORA).map((x) => x.price), []); // la última es del 9 nov, hace 32 días
  assert.deepEqual(H.enRango(v, '90d', AHORA).map((x) => x.price), [20, 10, 12, 15, 8]);
  assert.equal(H.enRango(v, 'todo', AHORA).length, 5);
  assert.equal(H.rangoDe('x'), 'todo');
  assert.equal(H.rangoDe('90d'), '90d');
  assert.equal(H.vistaDe('velas'), 'velas');
  assert.equal(H.vistaDe('<script>'), 'linea');
});

test('eje de precios: marcas redondas que cubren el rango', () => {
  const e = H.escalaPrecios(8, 20);
  assert.ok(e.lo <= 8 && e.hi >= 20 && e.ticks.length >= 3 && e.ticks.length <= 6, JSON.stringify(e));
  const u = H.escalaPrecios(5.5, 5.5);
  assert.ok(u.lo < 5.5 && u.hi > 5.5, 'con un solo precio el eje no se aplasta');
});
