// Fotos del catálogo: clasificador blíster/suelto, filtro de calidad, orden y principal (lib/fotos.mjs), lectura y
// reparto de las fotos de una página (scripts/catalog/lib-fotos.mjs), migración 11 (car_photos) y el importador, que
// respeta la principal elegida. Sin red: wikitexto escrito aquí y base temporal.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';

const root = path.join(import.meta.dirname, '../..');
fs.mkdirSync(path.join(root, 'trabajo/_pruebas'), { recursive: true });
const dir = fs.mkdtempSync(path.join(root, 'trabajo/_pruebas/fotos-'));
process.env.DATA_DIR = dir;
const { openDb, schemaVersion, SCHEMA_VERSION } = await import('../../lib/dbcore.mjs');
const F = await import('../../lib/fotos.mjs');
const P = await import('../../scripts/catalog/lib-fotos.mjs');
const db = openDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const car = (id, extra = {}) => {
  const c = { id, casting: 'Prueba', name: 'Prueba', tier: 'mainline', est_price: 1, trend_30d: 0, ...extra };
  const k = Object.keys(c);
  db.prepare(`INSERT INTO cars (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...Object.values(c));
};
const foto = (car_id, url, kind, ord, extra = {}) => {
  const f = { car_id, url, kind, ord, source: 'hotwheels.fandom.com', ok: 1, width: 600, height: 400, origin: 'catalogo', fetched_at: '2026-12-12', ...extra };
  const k = Object.keys(f);
  db.prepare(`INSERT INTO car_photos (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...Object.values(f));
};
const tipo = (p, r) => F.clasificar(p, r).kind;

// ---------------------------------------------------------------- clasificador

test('regla 1: trasera, base, bocetos y packs son «otro» aunque el nombre diga card o la proporción sea vertical', () => {
  assert.equal(tipo({ file: 'Bone Shaker card back.jpg', width: 400, height: 600 }), 'otro');
  assert.equal(F.clasificar({ file: 'BoneShakerCardBack.jpg' }).why, 'trasera del cartón');
  assert.equal(tipo({ file: 'Bone Shaker base.jpg', width: 600, height: 400 }), 'otro');
  assert.equal(tipo({ file: 'X.jpg', caption: 'Underside', width: 600, height: 400 }), 'otro');
  assert.equal(tipo({ file: 'M2 Overview 2019.jpg', width: 400, height: 900 }), 'otro');
  assert.equal(tipo({ file: 'Twin Mill sketch.jpg', width: 600, height: 400 }), 'otro');
  assert.equal(F.clasificar({ file: 'Car Culture 5 pack.jpg', width: 400, height: 600 }).why, 'paquete de varios');
});

test('regla 2: la cabecera de la columna manda sobre la proporción', () => {
  assert.equal(tipo({ file: 'A.jpg', label: 'photo loose', width: 400, height: 600 }), 'suelto');
  assert.equal(tipo({ file: 'A.jpg', label: 'photo carded', width: 800, height: 400 }), 'blister');
  assert.equal(F.clasificar({ file: 'A.jpg', label: 'photo carded' }).why, 'columna: photo carded');
  // «Base Color» como cabecera no es una foto de la base (la regla 1 solo mira nombre y pie)
  assert.equal(tipo({ file: 'A.jpg', label: 'photo set', width: 800, height: 400 }), 'otro');
});

test('regla 3: palabras del nombre o del pie, también pegadas al final del nombre', () => {
  assert.equal(tipo({ file: 'Bone Shaker carded.jpg' }), 'blister');
  assert.equal(tipo({ file: 'X.jpg', caption: 'Still in package' }), 'blister');
  assert.equal(tipo({ file: 'Toyotavoxybox.jpg' }), 'blister');
  assert.equal(tipo({ file: 'bonecarded2.jpg' }), 'blister');
  assert.equal(tipo({ file: 'Bone Shaker loose.jpg', width: 400, height: 600 }), 'suelto');
  assert.equal(tipo({ file: 'X.jpg', caption: 'Out of the package' }), 'suelto');
  assert.equal(F.clasificar({ file: 'X carded loose.jpg' }).why, 'el texto dice blíster y suelto');
});

test('regla 3: los nombres de serie o de modelo con esas palabras no cuentan como envase', () => {
  // «Matchbox», «Box Truck», «Packard», «Back to the Future» no dicen nada del envase: decide la proporción
  assert.equal(F.clasificar({ file: 'Matchbox Ford.jpg', width: 800, height: 500 }).why, 'proporción apaisada');
  assert.equal(F.clasificar({ file: 'Box Truck.jpg', width: 800, height: 500 }).why, 'proporción apaisada');
  assert.equal(F.clasificar({ file: '1937 Packard.jpg', width: 800, height: 500 }).why, 'proporción apaisada');
  assert.equal(F.clasificar({ file: 'Back to the Future Time Machine.jpg', width: 800, height: 500 }).why, 'proporción apaisada');
  assert.equal(F.clasificar({ file: 'Superfastmatchbox.jpg', width: 800, height: 500 }).why, 'proporción apaisada');
});

test('regla 4: proporción vertical → blíster, apaisada → suelto, casi cuadrada → otro; se puede apagar por marca', () => {
  assert.equal(tipo({ file: 'A.jpg', width: 400, height: 600 }), 'blister');
  assert.equal(tipo({ file: 'A.jpg', width: 600, height: 400 }), 'suelto');
  assert.equal(F.clasificar({ file: 'A.jpg', width: 500, height: 520 }).why, 'casi cuadrada, sin pistas');
  assert.equal(F.clasificar({ file: 'A.jpg' }).why, 'sin medidas');
  assert.equal(tipo({ file: 'A.jpg', width: 400, height: 600 }, { proporcion: false }), 'otro');
  assert.equal(tipo({ file: 'A boxed.jpg' }, { proporcion: false }), 'blister');
});

test('caja cerrada (Tomica): la foto de la caja no vale como blíster porque no deja ver el coche', () => {
  assert.deepEqual(F.clasificar({ file: 'Toyota Voxy box.jpg' }, { proporcion: false, cajaCerrada: true }),
    { kind: 'otro', why: 'caja cerrada: no se ve el coche' });
  assert.equal(tipo({ file: 'Toyota Voxy.jpg', width: 600, height: 400 }, { proporcion: false, cajaCerrada: true }), 'otro');
});

test('porTexto distingue lo decidido por texto de lo decidido por proporción', () => {
  assert.equal(F.porTexto('texto: carded'), true);
  assert.equal(F.porTexto('columna: photo loose'), true);
  assert.equal(F.porTexto('proporción vertical'), false);
  assert.equal(F.porTexto('casi cuadrada, sin pistas'), false);
  assert.equal(F.porTexto(null), false);
});

// ---------------------------------------------------------------- filtro de calidad

test('el filtro descarta genéricas, pequeñas, formatos raros, tiras y blísteres ilegibles', () => {
  assert.deepEqual(F.calidad({ file: 'A.jpg', mime: 'image/jpeg', width: 600, height: 400, kind: 'suelto' }), { ok: true, why: null });
  assert.equal(F.calidad({ file: 'Image Not Available.jpg', width: 600, height: 400 }).ok, false);
  assert.equal(F.calidad({ file: 'Wiki logo.png', width: 600, height: 400 }).ok, false);
  assert.equal(F.calidad({ file: 'A.gif', mime: 'image/gif', width: 600, height: 400 }).ok, false);
  assert.equal(F.calidad({ file: 'A.jpg' }).why, 'sin medidas');
  assert.match(F.calidad({ file: 'A.jpg', width: 250, height: 150 }).why, /^pequeña/);
  assert.match(F.calidad({ file: 'A.jpg', width: 1600, height: 400 }).why, /^proporción rara/);
  assert.match(F.calidad({ file: 'A.jpg', width: 220, height: 300, kind: 'blister' }).why, /^(pequeña|blíster pequeño)/);
  assert.match(F.calidad({ file: 'A.jpg', width: 230, height: 420, kind: 'blister' }).why, /^blíster pequeño/);
  assert.equal(F.calidad({ file: 'A.jpg', width: 230, height: 420, kind: 'suelto' }).ok, true);
});

// ---------------------------------------------------------------- orden y principal

test('orden: blíster que pasa, suelta que pasa, otras y descartadas; texto antes que proporción; grande antes', () => {
  const fotos = [
    { n: 'mala-blister', kind: 'blister', ok: false, why: 'texto: carded', width: 2000, height: 3000 },
    { n: 'suelta', kind: 'suelto', ok: true, why: 'proporción apaisada', width: 800, height: 500 },
    { n: 'otro', kind: 'otro', ok: true, why: 'casi cuadrada, sin pistas', width: 900, height: 900 },
    { n: 'blister-prop', kind: 'blister', ok: true, why: 'proporción vertical', width: 1000, height: 1500 },
    { n: 'blister-texto', kind: 'blister', ok: true, why: 'texto: carded', width: 400, height: 600 },
    { n: 'suelta-grande', kind: 'suelto', ok: true, why: 'proporción apaisada', width: 1600, height: 1000 },
  ];
  assert.deepEqual(F.ordenar(fotos).map((f) => f.n), ['blister-texto', 'blister-prop', 'suelta-grande', 'suelta', 'otro', 'mala-blister']);
  assert.equal(F.principal(F.ordenar(fotos)).n, 'blister-texto');
  // sin blíster bueno, la principal es la suelta; si solo hay «otro» o descartadas, ninguna (se queda la de siempre)
  assert.equal(F.principal(F.ordenar(fotos.filter((f) => f.kind !== 'blister' || !f.ok))).n, 'suelta-grande');
  assert.equal(F.principal(F.ordenar([fotos[0], fotos[2]])), null);
  assert.equal(F.principal([]), null);
});

test('archivoDeUrl saca el nombre del archivo de una URL de Fandom', () => {
  assert.equal(F.archivoDeUrl('https://static.wikia.nocookie.net/hotwheels/images/a/ab/Bone_Shaker_%28carded%29.jpg/revision/latest?cb=1'), 'Bone Shaker (carded).jpg');
  assert.equal(F.archivoDeUrl('https://example.com/x.jpg'), null);
  assert.equal(F.archivoDeUrl(null), null);
});

// ---------------------------------------------------------------- página de la wiki

const WIKI = `{{casting|image=Bone Shaker main.jpg}}
== Versions ==
{| class="wikitable"
! Col # !! Year !! Series !! Toy # !! Photo Loose !! Photo Carded
|-
| 001 || 2006 || First Editions || K6612 || [[File:Bone Shaker loose.jpg|100px]] || [[File:Bone Shaker card.jpg|100px]]
|-
| 045 || 2010 || Mainline || R0123 || [[File:BS 2010.jpg|100px]] ||
|}
== Gallery ==
<gallery>
File:Bone Shaker FYC34 carded.jpg|FYC34 on card
Bone Shaker base.jpg|Base
</gallery>
`;

test('fotosDePagina lee las filas con su cabecera, la galería con su pie y la plantilla', () => {
  const pag = P.fotosDePagina(WIKI);
  assert.equal(pag.filas.length, 2);
  assert.deepEqual(pag.filas[0].files.map((f) => [f.file, f.label]), [['Bone Shaker loose.jpg', 'photo loose'], ['Bone Shaker card.jpg', 'photo carded']]);
  assert.match(pag.filas[0].toy, /K6612/);
  const sueltas = new Map(pag.sueltas.map((f) => [f.file, f]));
  assert.equal(sueltas.get('Bone Shaker FYC34 carded.jpg').caption, 'FYC34 on card');
  assert.equal(sueltas.get('Bone Shaker FYC34 carded.jpg').where, 'galeria');
  assert.equal(sueltas.get('Bone Shaker main.jpg').where, 'plantilla');
  assert.ok(sueltas.has('Bone Shaker base.jpg'));
});

test('repartir da a cada modelo su fila, sus fotos por código y nada de las filas ajenas', () => {
  const pag = P.fotosDePagina(WIKI);
  const url = (f) => `https://static.wikia.nocookie.net/hotwheels/images/1/12/${f.replace(/ /g, '_')}/revision/latest`;
  const r = P.repartir(pag, [
    { id: 'a', image_wiki: url('Bone Shaker loose.jpg'), toy_number: 'K6612' },
    { id: 'b', image_wiki: null, toy_number: 'R0123' },
    { id: 'c', image_wiki: null, toy_number: 'FYC34' },
  ]);
  assert.deepEqual(r.get('a').map((f) => [f.file, f.origin]), [['Bone Shaker loose.jpg', 'catalogo'], ['Bone Shaker card.jpg', 'fila']]);
  assert.deepEqual(r.get('b').map((f) => f.file), ['BS 2010.jpg']);
  assert.deepEqual(r.get('c').map((f) => [f.file, f.origin]), [['Bone Shaker FYC34 carded.jpg', 'codigo']]);
  // con un solo modelo y una sola fila, toda la página es suya
  const uno = P.repartir(P.fotosDePagina('[[File:Solo.jpg|thumb|Loose]]\n<gallery>\nSolo box.jpg\n</gallery>'), [{ id: 'u', image_wiki: null, toy_number: null }]);
  assert.deepEqual(uno.get('u').map((f) => [f.file, f.origin]), [['Solo box.jpg', 'pagina'], ['Solo.jpg', 'pagina']]);
  assert.equal(P.tituloDeUrl('https://hotwheels.fandom.com/wiki/Bone_Shaker'), 'Bone Shaker');
});

// ---------------------------------------------------------------- base de datos

test('la migración 11 crea car_photos y photo_pages y guarda la imagen original en image_wiki', () => {
  assert.ok(SCHEMA_VERSION >= 11);
  assert.equal(schemaVersion(db), SCHEMA_VERSION);
  const cols = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  for (const k of ['car_id', 'url', 'kind', 'file', 'source', 'page_url', 'author', 'licence', 'width', 'height', 'ord', 'ok', 'why', 'origin', 'fetched_at']) {
    assert.ok(cols('car_photos').includes(k), k);
  }
  for (const k of ['source_url', 'done_at', 'cars', 'photos', 'status']) assert.ok(cols('photo_pages').includes(k), k);
  for (const k of ['image_wiki', 'image_kind']) assert.ok(cols('cars').includes(k), k);
  car('m-1', { image_url: 'https://x/a.jpg' });
  assert.throws(() => foto('m-1', 'https://x/b.jpg', 'raro', 0), /CHECK/);
});

test('fotosFicha: una en blíster y una suelta con la principal delante; sin filas, la imagen de siempre', () => {
  car('f-1', { image_url: 'https://x/blister.jpg', image_wiki: 'https://x/vieja.jpg' });
  foto('f-1', 'https://x/blister.jpg', 'blister', 0, { width: 400, height: 600 });
  foto('f-1', 'https://x/blister2.jpg', 'blister', 1, { width: 400, height: 600 });
  foto('f-1', 'https://x/suelta.jpg', 'suelto', 2);
  foto('f-1', 'https://x/mala.jpg', 'suelto', 3, { ok: 0 });
  foto('f-1', 'https://x/otro.jpg', 'otro', 4);
  const c1 = db.prepare(`SELECT * FROM cars WHERE id = 'f-1'`).get();
  assert.deepEqual(F.fotosFicha(db, c1).map((f) => f.url), ['https://x/blister.jpg', 'https://x/suelta.jpg']);
  car('f-2', { image_url: 'https://x/vieja2.jpg' });
  assert.deepEqual(F.fotosFicha(db, db.prepare(`SELECT * FROM cars WHERE id = 'f-2'`).get()),
    [{ url: 'https://x/vieja2.jpg', kind: 'otro', source: '', page_url: null, author: null, licence: null, width: null, height: null }]);
  car('f-3');
  assert.deepEqual(F.fotosFicha(db, db.prepare(`SELECT * FROM cars WHERE id = 'f-3'`).get()), []);
});

test('reimportar el catálogo guarda la imagen de la wiki en image_wiki y no pisa la principal elegida', () => {
  const nd = path.join(dir, 'tarmac.ndjson');
  const fila = (o) => JSON.stringify({ casting: 'Nissan Skyline GT-R', sourceUrl: 'https://tarmacworks.fandom.com/wiki/X', ...o });
  const importa = (lineas) => {
    fs.writeFileSync(nd, lineas.join('\n') + '\n');
    execFileSync(process.execPath, ['scripts/import-catalog.mjs', '--marca=tarmac', nd], { cwd: root, env: { ...process.env, DATA_DIR: dir }, encoding: 'utf8' });
  };
  importa([fila({ id: 'p1', name: 'Uno', year: 2020, imageUrl: 'https://x/wiki-1.jpg' }), fila({ id: 'p2', name: 'Dos', year: 2020, imageUrl: 'https://x/wiki-2.jpg' })]);
  const get = (id) => db.prepare('SELECT image_url, image_wiki FROM cars WHERE id = ?').get(id);
  assert.deepEqual({ ...get('tarmac--p1') }, { image_url: 'https://x/wiki-1.jpg', image_wiki: 'https://x/wiki-1.jpg' });
  // el script de fotos elige un blíster para p1; p2 solo tiene una «otro» y se queda con la suya
  foto('tarmac--p1', 'https://x/pkg-1.jpg', 'blister', 0, { width: 400, height: 600 });
  db.exec(`UPDATE cars SET image_url = 'https://x/pkg-1.jpg', image_kind = 'blister' WHERE id = 'tarmac--p1'`);
  foto('tarmac--p2', 'https://x/otro-2.jpg', 'otro', 0);
  importa([fila({ id: 'p1', name: 'Uno', year: 2020, imageUrl: 'https://x/wiki-1b.jpg' }), fila({ id: 'p2', name: 'Dos', year: 2020, imageUrl: 'https://x/wiki-2b.jpg' })]);
  assert.deepEqual({ ...get('tarmac--p1') }, { image_url: 'https://x/pkg-1.jpg', image_wiki: 'https://x/wiki-1b.jpg' });
  assert.deepEqual({ ...get('tarmac--p2') }, { image_url: 'https://x/wiki-2b.jpg', image_wiki: 'https://x/wiki-2b.jpg' });
});
