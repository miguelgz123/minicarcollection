// Varias marcas: esquema v5 (maker, escala, referencia, licencia, fichas de usuario), funciones de lib/marcas.mjs y
// lib/ficha-usuario.mjs, el importador por marca (scripts/import-catalog.mjs --marca=) y el escáner con marca.
// Sin red: el importador lee un NDJSON escrito aquí, sobre una base temporal.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';

const root = path.join(import.meta.dirname, '../..');
const dir = fs.mkdtempSync(path.join(root, 'trabajo/_pruebas/marcas-'));
process.env.DATA_DIR = dir;
const { openDb, schemaVersion, SCHEMA_VERSION } = await import('../../lib/dbcore.mjs');
const m = await import('../../lib/marcas.mjs');
const { fichaUsuario, escalaGrande, linea, retirarFicha } = await import('../../lib/ficha-usuario.mjs');
const { rankCars } = await import('../../lib/escaner.mjs');
const db = openDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

db.exec(`INSERT INTO users (id, username, pass_hash) VALUES (1, 'uno', 'x')`);
const car = (id, extra = {}) => {
  const c = { id, casting: 'Prueba', name: 'Prueba', tier: 'mainline', est_price: 1, trend_30d: 0, ...extra };
  const k = Object.keys(c);
  db.prepare(`INSERT INTO cars (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...Object.values(c));
};

// ---------------------------------------------------------------- esquema

test('la v5 añade maker, scale, maker_ref, licence y added_by; maker vale Hot Wheels por defecto', () => {
  assert.ok(SCHEMA_VERSION >= 5);
  assert.equal(schemaVersion(db), SCHEMA_VERSION);
  const cols = new Map(db.prepare('PRAGMA table_info(cars)').all().map((c) => [c.name, c]));
  for (const k of ['maker', 'scale', 'maker_ref', 'licence', 'added_by']) assert.ok(cols.has(k), k);
  assert.equal(cols.get('maker').notnull, 1);
  car('viejo-1');
  assert.equal(db.prepare(`SELECT maker FROM cars WHERE id = 'viejo-1'`).get().maker, 'Hot Wheels');
  const idx = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'cars'`).all().map((r) => r.name);
  for (const k of ['cars_maker', 'cars_maker_ref', 'cars_added_by']) assert.ok(idx.includes(k), k);
});

test('la referencia es única dentro de una marca, se repite entre marcas y puede faltar en muchas', () => {
  car('u-a', { maker: 'Matchbox', maker_ref: 'ABC12' });
  car('u-b', { maker: 'Tomica', maker_ref: 'ABC12' });   // otra marca: vale
  assert.throws(() => car('u-c', { maker: 'Matchbox', maker_ref: 'ABC12' }), /UNIQUE/);
  car('u-d', { maker: 'Matchbox' });
  car('u-e', { maker: 'Matchbox' });                       // varias sin referencia: vale
  db.exec(`DELETE FROM cars WHERE id LIKE 'u-%'`);
});

// ---------------------------------------------------------------- funciones

test('la marca escrita en la búsqueda se convierte en filtro y deja el resto del texto', () => {
  assert.deepEqual(m.marcaEnTexto('matchbox mustang'), { marca: 'Matchbox', resto: 'mustang' });
  assert.deepEqual(m.marcaEnTexto('Porsche Mini GT'), { marca: 'Mini GT', resto: 'Porsche' });
  assert.deepEqual(m.marcaEnTexto('hot-wheels'), { marca: 'Hot Wheels', resto: '' });
  assert.deepEqual(m.marcaEnTexto('tarmac gtr'), { marca: 'Tarmac Works', resto: 'gtr' });
  assert.equal(m.marcaEnTexto('m2 machines chevy').marca, 'M2 Machines');   // gana la forma más larga
  assert.equal(m.marcaEnTexto('tomicaland'), null);                        // solo palabras enteras
  assert.equal(m.marcaEnTexto('ford'), null);
  assert.equal(m.marcaEnTexto(''), null);
});

test('marcaValida, slugs, wikis y escalas', () => {
  assert.equal(m.marcaValida(' matchbox '), 'Matchbox');
  assert.equal(m.marcaValida('kaido-house'), 'Kaido House');
  assert.equal(m.marcaValida('Mattel'), null);
  assert.equal(m.marcaValida(3), null);
  assert.equal(m.marcaPorSlug('MINI-GT').name, 'Mini GT');
  assert.equal(m.slugDeMarca('Tarmac Works'), 'tarmac-works');
  assert.equal(m.MARCAS_JUGUETE.length, 17);
  assert.equal(new Set(m.MARCAS_JUGUETE.map((x) => x.slug)).size, 17);
  assert.equal(m.wikiDeUrl('https://matchbox.fandom.com/wiki/Ford'), 'Matchbox Wiki');
  assert.equal(m.wikiDeUrl('https://example.com/x'), null);
  assert.equal(m.wikiDeUrl('no es una url'), null);
  assert.equal(m.escalaValida('1/64'), '1:64');
  assert.equal(m.escalaValida('1 : 43'), '1:43');
  assert.equal(m.escalaValida(18), '1:18');
  assert.equal(m.escalaValida('1:2'), null);
  assert.equal(m.escalaValida('grande'), null);
  assert.equal(m.escalaEnTexto('A 1/43 scale model'), '1:43');
  assert.equal(m.escalaEnTexto('Mustang 1964'), null);
});

test('ficha mínima de usuario: valida, normaliza y clasifica por escala', () => {
  const ok = fichaUsuario({ marca: 'kaido house', nombre: '  Datsun   510 ', referencia: 'khmg001', anio: '2021', escala: '1/64' }, 2026);
  assert.deepEqual(ok, { marca: 'Kaido House', nombre: 'Datsun 510', referencia: 'khmg001', ref: 'KHMG001', anio: 2021, escala: '1:64', kind: 'car' });
  const big = fichaUsuario({ marca: 'Bburago', nombre: 'Ferrari F40', escala: '1:18' }, 2026);
  assert.equal(big.kind, 'other');
  assert.equal(big.ref, null);
  assert.equal(big.anio, null);
  // Una referencia con espacios se guarda como texto, pero no cuenta como clave única.
  assert.equal(fichaUsuario({ marca: 'Jada', nombre: 'Charger', referencia: 'ref 12 (caja)' }, 2026).ref, null);
  assert.deepEqual(fichaUsuario({ marca: 'Mattel', nombre: 'X1' }), { error: 'marca' });
  assert.deepEqual(fichaUsuario({ marca: 'Jada', nombre: 'X' }), { error: 'nombre' });
  assert.deepEqual(fichaUsuario({ marca: 'Jada', nombre: 'Charger', referencia: 'x'.repeat(41) }), { error: 'referencia' });
  assert.deepEqual(fichaUsuario({ marca: 'Jada', nombre: 'Charger', anio: '2029' }, 2026), { error: 'anio' });
  assert.deepEqual(fichaUsuario({ marca: 'Jada', nombre: 'Charger', anio: '1899' }, 2026), { error: 'anio' });
  assert.deepEqual(fichaUsuario({ marca: 'Jada', nombre: 'Charger', escala: 'enorme' }), { error: 'escala' });
  assert.equal(escalaGrande('1:43'), true);
  assert.equal(escalaGrande('1:64'), false);
  assert.equal(escalaGrande(null), false);
});

// ---------------------------------------------------------------- importador

const nd = path.join(dir, 'tarmac.ndjson');
const fila = (o) => JSON.stringify({ casting: 'Nissan Skyline GT-R', sourceUrl: 'https://tarmacworks.fandom.com/wiki/X', ...o });
const importa = (lineas) => {
  fs.writeFileSync(nd, lineas.join('\n') + '\n');
  return execFileSync(process.execPath, ['scripts/import-catalog.mjs', '--marca=tarmac', nd], { cwd: root, env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8' });
};

test('el importador de una marca solo toca sus filas y respeta las fichas de usuario', () => {
  db.exec(`DELETE FROM cars; DELETE FROM cars_fts`);
  car('hw-1', { casting: 'Bone Shaker', name: 'Bone Shaker', est_price: 3.5, tier: 'treasure-hunt' });
  car('usr--abc', { maker: 'Tarmac Works', casting: 'Mío', name: 'Mío', maker_ref: 'T64-999', added_by: 1, est_price: 0 });
  const out = importa([
    fila({ id: 'a1', name: 'Skyline azul', year: 2020, toyNumber: 'T64-001', color: 'Blue', imageUrl: 'https://static.wikia.nocookie.net/x.jpg' }),
    fila({ id: 'a2', name: 'Skyline 1:43', year: 2021, toyNumber: 'T43-002', scale: '1/43' }),
    fila({ id: 'a3', name: 'Choca con la del usuario', year: 2022, toyNumber: 'T64-999' }),
    fila({ id: 'a1', name: 'Repetida' }),
    'esto no es json',
  ]);
  assert.match(out, /3 filas importadas, 2 descartadas/);
  const rows = db.prepare(`SELECT * FROM cars WHERE id LIKE 'tarmac--%' ORDER BY id`).all();
  assert.deepEqual(rows.map((r) => r.id), ['tarmac--a1', 'tarmac--a2', 'tarmac--a3']);
  for (const r of rows) {
    assert.equal(r.maker, 'Tarmac Works');
    assert.equal(r.licence, 'CC BY-SA 3.0');
    assert.equal(r.tier, 'mainline');           // los tipos y el precio de demostración son solo de Hot Wheels
    assert.equal(r.est_price, 0);
    assert.equal(r.added_by, null);
  }
  const [a1, a2, a3] = rows;
  assert.equal(a1.name, 'Skyline azul');        // la repetida se descarta, no pisa
  assert.equal(a1.maker_ref, 'T64-001');
  assert.equal(a1.image_url, 'https://static.wikia.nocookie.net/x.jpg');
  assert.equal(a1.kind, 'car');
  assert.equal(a2.scale, '1:43');
  assert.equal(a2.kind, 'other');               // escala grande: fuera de «Coches 1:64»
  assert.equal(a3.maker_ref, null);             // la referencia ya es de una ficha de usuario
  const hw = db.prepare(`SELECT * FROM cars WHERE id = 'hw-1'`).get();
  assert.deepEqual([hw.maker, hw.tier, hw.est_price], ['Hot Wheels', 'treasure-hunt', 3.5]);
  const usr = db.prepare(`SELECT * FROM cars WHERE id = 'usr--abc'`).get();
  assert.deepEqual([usr.name, usr.maker_ref, usr.added_by], ['Mío', 'T64-999', 1]);
  const fts = db.prepare('SELECT COUNT(*) n FROM cars_fts').get().n;
  assert.equal(fts, db.prepare('SELECT COUNT(*) n FROM cars').get().n);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM cars_fts WHERE cars_fts MATCH 'skyline'`).get().n, 3);
});

test('al reimportar, lo que ya no está en la fuente se retira, salvo lo que es de un usuario o está en un garaje', () => {
  db.prepare(`INSERT INTO garage (user_id, car_id, qty) VALUES (1, 'tarmac--a2', 1)`).run();
  const out = importa([fila({ id: 'a1', name: 'Skyline azul (corregido)', year: 2020, toyNumber: 'T64-001' })]);
  assert.match(out, /Retiradas 1 versiones obsoletas/);
  const ids = db.prepare(`SELECT id FROM cars ORDER BY id`).all().map((r) => r.id);
  assert.deepEqual(ids, ['hw-1', 'tarmac--a1', 'tarmac--a2', 'usr--abc']);
  assert.equal(db.prepare(`SELECT name FROM cars WHERE id = 'tarmac--a1'`).get().name, 'Skyline azul (corregido)');
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cars_fts').get().n, 4);
});

test('el importador resuelve {{PAGENAME}} con el título de la página o excluye la fila; vacía las series «List of …» y las que son una referencia', () => {
  const url = 'https://tarmacworks.fandom.com/wiki/Porsche_911_GT3_RS';
  const out = importa([
    fila({ id: 'p1', name: '{{PAGENAME}}', casting: 'PAGENAME', sourceUrl: url, toyNumber: 'T64-010', series: 'Hobby64' }),
    fila({ id: 'p2', name: '{{PAGENAME}} (azul)', sourceUrl: url, series: 'List of 2021 Tarmac Works' }),
    fila({ id: 'p3', name: '{{PAGENAME}}', sourceUrl: null }),                       // sin título: no entra
    fila({ id: 'p4', name: 'Resto {{#if:x|y}}', sourceUrl: url }),                    // plantilla que no es el título
    fila({ id: 'p5', name: 'T64-011', casting: 'T64-011' }),                           // la referencia como nombre
    fila({ id: 'p6', name: 'Skyline con serie mala', series: 'T64-012' }),             // la referencia de otra como serie
  ]);
  assert.match(out, /3 filas importadas, 3 descartadas/);
  assert.match(out, /Excluidas: 2 con variables de plantilla sin resolver, 1 con una referencia como nombre/);
  assert.match(out, /Series vaciadas: 0 con plantilla, 1 con una referencia, 1 «List of …»/);
  const r = Object.fromEntries(db.prepare(`SELECT id, name, casting, series FROM cars WHERE id LIKE 'tarmac--p%'`).all().map((x) => [x.id, x]));
  assert.deepEqual(Object.keys(r).sort(), ['tarmac--p1', 'tarmac--p2', 'tarmac--p6']);
  assert.deepEqual([r['tarmac--p1'].name, r['tarmac--p1'].casting, r['tarmac--p1'].series], ['Porsche 911 GT3 RS', 'Porsche 911 GT3 RS', 'Hobby64']);
  assert.deepEqual([r['tarmac--p2'].name, r['tarmac--p2'].series], ['Porsche 911 GT3 RS (azul)', null]);
  assert.equal(r['tarmac--p6'].series, null);
});

test('ninguna fuente de ninguna marca trae variables de plantilla sin expandir ni series «List of …» fuera de Hot Wheels', () => {
  // Las fuentes extraídas (data/catalog/<marca>/versions.ndjson y la de Hot Wheels) tal como las lee el importador.
  const PLANTILLA = /\{\{|\}\}|\b(?:FULL|BASE|SUB|ROOT)?PAGENAMEE?\b/;
  const base = path.join(root, 'data/catalog');
  const ficheros = [path.join(base, 'versions.ndjson'),
    ...fs.readdirSync(base, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => path.join(base, d.name, 'versions.ndjson'))]
    .filter((f) => fs.existsSync(f));
  if (!ficheros.length) return;                      // copia sin datos extraídos: no hay nada que mirar
  for (const f of ficheros) {
    const hw = path.dirname(f) === base;
    let malas = 0, listOf = 0;
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const o = JSON.parse(line);
      if ([o.name, o.casting, o.series].some((v) => v && PLANTILLA.test(String(v)))) malas++;
      if (!hw && o.series && /^list of\b/i.test(o.series)) listOf++;
    }
    assert.equal(malas, 0, `${path.relative(root, f)}: ${malas} filas con variables de plantilla`);
    assert.equal(listOf, 0, `${path.relative(root, f)}: ${listOf} series «List of …»`);
  }
});

test('el texto de una ficha de usuario pierde los caracteres de control y de cambio de dirección', () => {
  assert.equal(linea('  Sky‮line​  GT-R\u0007\n R34 '), 'Skyline GT-R R34');
  const f = fichaUsuario({ marca: 'Jada', nombre: '⁦Charger⁩', referencia: 'ab‍12' }, 2026);
  assert.deepEqual([f.nombre, f.referencia, f.ref], ['Charger', 'ab12', 'AB12']);
});

test('retirar una ficha de usuario: solo si sigue siendo suya; desaparece si nadie más la usa, si no queda vacía', () => {
  db.exec(`DELETE FROM garage; DELETE FROM cars; DELETE FROM cars_fts`);
  db.exec(`INSERT OR IGNORE INTO users (id, username, pass_hash) VALUES (2, 'dos', 'x')`);
  car('usr--sola', { maker: 'Jada', casting: 'Insulto', name: 'Insulto', added_by: 1, est_price: 0 });
  car('usr--usada', { maker: 'Jada', casting: 'Otro', name: 'Otro', maker_ref: 'J-1', toy_number: 'J-1', added_by: 1, est_price: 0 });
  car('jada--imp', { maker: 'Jada', casting: 'Importada', name: 'Importada' });
  db.exec(`INSERT INTO cars_fts(rowid, name, casting, series, color, toy_number) SELECT rid, name, casting, series, color, toy_number FROM cars`);
  db.exec(`INSERT INTO garage (user_id, car_id, qty, photo) VALUES (1, 'usr--sola', 1, 'x'), (1, 'usr--usada', 1, NULL), (2, 'usr--usada', 1, NULL)`);
  const rid = (id) => db.prepare('SELECT rid FROM cars WHERE id = ?').get(id).rid;
  const [sola, usada, imp] = [rid('usr--sola'), rid('usr--usada'), rid('jada--imp')];
  db.exec('BEGIN');
  // Otro autor o una ficha importada: no se toca.
  assert.equal(retirarFicha(db, sola, 2).hecho, null);
  assert.equal(retirarFicha(db, imp, 1).hecho, null);
  const a = retirarFicha(db, sola, 1);
  const b = retirarFicha(db, usada, 1);
  db.exec('COMMIT');
  assert.equal(a.hecho, 'borrada');
  assert.equal(a.fotos.length, 1);                   // la foto del garaje del autor, para quitar el archivo
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM cars WHERE id = 'usr--sola'`).get().n, 0);
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM garage WHERE car_id = 'usr--sola'`).get().n, 0);
  assert.equal(b.hecho, 'vaciada');                  // está en el garaje de otro usuario: se vacía, no se borra
  const v = db.prepare(`SELECT name, casting, maker_ref, toy_number FROM cars WHERE id = 'usr--usada'`).get();
  assert.deepEqual({ ...v }, { name: 'Ficha retirada', casting: 'Ficha retirada', maker_ref: null, toy_number: null });
  assert.equal(db.prepare(`SELECT COUNT(*) n FROM garage WHERE car_id = 'usr--usada'`).get().n, 2);
  assert.deepEqual(db.prepare('SELECT rowid FROM cars_fts ORDER BY rowid').all().map((x) => x.rowid), [imp]);   // fuera del buscador
});

// ---------------------------------------------------------------- escáner

test('el escáner usa la marca y la referencia leídas; sin coincidencia, vuelve a buscar en todas', () => {
  db.exec(`DELETE FROM garage; DELETE FROM cars; DELETE FROM cars_fts`);
  car('hw-gtr', { casting: 'Nissan Skyline GT-R', name: 'Nissan Skyline GT-R', toy_number: 'HKG10' });
  car('mgt--1', { maker: 'Mini GT', casting: 'Nissan Skyline GT-R R34', name: 'Nissan Skyline GT-R R34', maker_ref: 'MGT00123', toy_number: 'MGT00123' });
  car('mgt--2', { maker: 'Mini GT', casting: 'Nissan Skyline GT-R R33', name: 'Nissan Skyline GT-R R33', toy_number: 'mgt00999' });
  db.exec(`INSERT INTO cars_fts(rowid, name, casting, series, color, toy_number) SELECT rid, name, casting, series, color, toy_number FROM cars`);
  globalThis.__hwIdf = undefined;
  const visto = (o) => ({ names: ['Nissan Skyline GT-R'], text: [], color: '', wheels: '', toy_number: '', ...o });
  assert.deepEqual(rankCars(db, visto({ maker: 'Mini GT', toy_number: 'mgt00123' })), ['mgt--1']);
  assert.deepEqual(rankCars(db, visto({ maker: 'mini gt', toy_number: 'MGT00999' })), ['mgt--2']);   // por toy_number, sin distinguir mayúsculas
  // Marca conocida sin referencia: solo sus coches.
  assert.deepEqual(rankCars(db, visto({ maker: 'Mini GT' })).sort(), ['mgt--1', 'mgt--2']);
  // Marca sin coches que encajen: se busca en todo el catálogo.
  assert.ok(rankCars(db, visto({ maker: 'Jada' })).includes('hw-gtr'));
  // Hot Wheels sigue yendo por su código de cartón.
  assert.deepEqual(rankCars(db, visto({ maker: 'Hot Wheels', toy_number: 'HKG10-N521' })), ['hw-gtr']);
});
