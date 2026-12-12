// Importa el catálogo (NDJSON) a SQLite. Re-ejecutable: actualiza por id y
// conserva garajes y anuncios. Uso: node scripts/import-catalog.mjs [fichero]
// Otras marcas (perfiles en scripts/catalog/marcas.mjs): node scripts/import-catalog.mjs --marca=matchbox
// Cada marca solo toca sus propias filas (columna maker); sus ids llevan delante «<clave>--» para no chocar
// con los de Hot Wheels. Las fichas creadas por usuarios (added_by) no se tocan nunca.
import '../lib/env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { openDb } from '../lib/dbcore.mjs';
import { estimate } from '../lib/pricing.mjs';
import { classify, monsterCastingsFrom } from '../lib/kind.mjs';
import { brandOf } from '../lib/brand.mjs';
import { MARCA_POR_DEFECTO, escalaValida } from '../lib/marcas.mjs';
import { MARCAS, LICENCIA_FANDOM } from './catalog/marcas.mjs';

const KEY = (process.argv.find((a) => a.startsWith('--marca=')) || '').slice(8) || null;
const PERFIL = KEY ? MARCAS[KEY] : null;
if (KEY && !PERFIL) throw new Error(`--marca=${KEY}: no hay perfil en scripts/catalog/marcas.mjs`);
const MAKER = PERFIL ? PERFIL.marca : MARCA_POR_DEFECTO;
const PREFIX = PERFIL ? `${KEY}--` : '';
const MIN_YEAR = PERFIL ? PERFIL.minYear : 1968;
const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
const full = PERFIL ? path.join('data', 'catalog', KEY, 'versions.ndjson') : path.join('data', 'catalog', 'versions.ndjson');
const sample = path.join('data', 'sample', 'versions.ndjson');
const file = arg || (PERFIL || (fs.existsSync(full) && fs.statSync(full).size > 0) ? full : sample);
console.log('Importando', file, '·', MAKER);

const db = openDb();
const clean = (v) => {
  if (v === null || v === undefined) return null;
  const s = String(v).replace(/\s+/g, ' ').trim();
  return s === '' || s === '-' || s === '?' ? null : s;
};

// La wiki usa imágenes genéricas de "sin foto": no cuentan como foto del coche.
const PLACEHOLDER = /image[_ %20]*not[_ %20]*available|\/INA\.|no[_ ]?image|placeholder|coming[_ ]soon/i;
const img = (v) => { const u = clean(v); return u && u.startsWith('https://') && !PLACEHOLDER.test(u) ? u : null; };

const upsert = db.prepare(`
INSERT INTO cars (id, casting, name, year, series, series_number, collector_number, toy_number,
  color, tampo, base_color, window_color, interior_color, wheel_type, country, notes,
  image_url, source_url, tier, est_price, trend_30d, maker, scale, licence)
VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
ON CONFLICT(id) DO UPDATE SET casting=excluded.casting, name=excluded.name, year=excluded.year,
  series=excluded.series, series_number=excluded.series_number,
  collector_number=excluded.collector_number, toy_number=excluded.toy_number, color=excluded.color,
  tampo=excluded.tampo, base_color=excluded.base_color, window_color=excluded.window_color,
  interior_color=excluded.interior_color, wheel_type=excluded.wheel_type, country=excluded.country,
  notes=excluded.notes, source_url=excluded.source_url,
  -- Fotos (migración 11): image_wiki guarda la imagen de la wiki; la que se enseña (image_url) sigue siendo la principal
  -- que eligió scripts/fotos-catalogo.mjs si la hay, para que reimportar no la pise.
  image_wiki=excluded.image_url,
  image_url=COALESCE((SELECT p.url FROM car_photos p WHERE p.car_id = excluded.id AND p.ord = 0 AND p.ok = 1
    AND p.kind IN ('blister', 'suelto')), excluded.image_url),
  tier=excluded.tier, est_price=excluded.est_price, trend_30d=excluded.trend_30d,
  maker=excluded.maker, scale=excluded.scale, licence=excluded.licence
WHERE cars.added_by IS NULL`);
// Licencia de cada fila según de dónde sale: las wikis de Fandom publican el texto con CC BY-SA 3.0.
const licenceOf = (url) => (url && /^https:\/\/[a-z0-9-]+\.fandom\.com\//.test(url) ? LICENCIA_FANDOM : null);

// Red de seguridad para lo que el extractor no haya resuelto (se prueba en pruebas/auto/marcas.test.mjs):
// - variables de plantilla sin expandir ({{PAGENAME}} y familia, restos de llaves): se sustituyen por el título de la
//   página (la última parte de sourceUrl); si no se puede, la fila no entra.
// - una referencia del fabricante como nombre o modelo (perfil.ref): la fila no entra; como serie, la serie se vacía.
// - una serie «List of …» es un índice de la wiki, no una serie: se vacía.
const PLANTILLA = /\{\{|\}\}|\b(?:FULL|BASE|SUB|ROOT)?PAGENAMEE?\b/;
const MAGIA = /\{\{\s*(?:FULL|BASE|SUB|ROOT)?PAGENAMEE?\s*\}\}|\b(?:FULL|BASE|SUB|ROOT)?PAGENAMEE?\b/g;
const tituloDe = (url) => {
  const m = /\/wiki\/([^?#]+)/.exec(url || '');
  if (!m) return null;
  try { return clean(decodeURIComponent(m[1]).replace(/_/g, ' ')); } catch { return null; }
};
/** Texto sin variables de plantilla, o undefined si no se puede resolver. */
const resuelve = (v, titulo) => {
  const s = clean(v);
  if (!s || !PLANTILLA.test(s)) return s;
  const r = titulo ? clean(s.replace(MAGIA, titulo)) : null;
  return r && !PLANTILLA.test(r) ? r : undefined;
};
const esRef = (v) => !!(v && PERFIL?.ref && PERFIL.ref.test(v));
const excluidas = { plantilla: 0, referencia: 0 };
const vaciadas = { plantilla: 0, referencia: 0, listOf: 0 };

const rl = readline.createInterface({ input: fs.createReadStream(file, 'utf8') });
let n = 0, bad = 0;
const seen = new Set();
db.exec('BEGIN');
for await (const line of rl) {
  if (!line.trim()) continue;
  let o;
  try { o = JSON.parse(line); } catch { bad++; continue; }
  const id = clean(o.id) && PREFIX + clean(o.id);
  const titulo = tituloDe(clean(o.sourceUrl));
  const rName = resuelve(o.name, titulo), rCasting = resuelve(o.casting, titulo);
  if (rName === undefined || rCasting === undefined) { bad++; excluidas.plantilla++; continue; }
  const name = rName || rCasting;
  if (!id || !name || seen.has(id)) { bad++; continue; }
  if (esRef(name) || esRef(rCasting)) { bad++; excluidas.referencia++; continue; }
  seen.add(id);
  let series = resuelve(o.series, titulo);
  if (series === undefined) { series = null; vaciadas.plantilla++; }
  else if (esRef(series)) { series = null; vaciadas.referencia++; }
  else if (series && /^list of\b/i.test(series)) { series = null; vaciadas.listOf++; }
  const year = Number.isInteger(o.year) && o.year >= MIN_YEAR && o.year <= 2030 ? o.year : null;
  const car = {
    id, name, year, casting: rCasting || name, series, notes: clean(o.notes),
  };
  // Los tipos (Treasure Hunt, Redline, RLC…) y el modelo de precio de demostración de lib/pricing.mjs son de Hot
  // Wheels: a otra marca no se le pone una etiqueta ni un precio inventado (precio 0 = sin estimación).
  const p = MAKER === MARCA_POR_DEFECTO ? estimate(car) : { tier: 'mainline', est_price: 0, trend_30d: 0 };
  upsert.run(id, car.casting, name, year, car.series, clean(o.seriesNumber), clean(o.collectorNumber),
    clean(o.toyNumber), clean(o.color), clean(o.tampo), clean(o.baseColor), clean(o.windowColor),
    clean(o.interiorColor), clean(o.wheelType), clean(o.country), car.notes,
    img(o.imageUrl), clean(o.sourceUrl), p.tier, p.est_price, p.trend_30d,
    MAKER, escalaValida(o.scale) || PERFIL?.escala || null, licenceOf(clean(o.sourceUrl)));
  if (++n % 5000 === 0) { db.exec('COMMIT; BEGIN'); console.log(' ', n); }
}
db.exec('COMMIT');
// Las filas nuevas: su imagen de la wiki es la que traen.
db.exec('UPDATE cars SET image_wiki = image_url WHERE image_wiki IS NULL AND image_url IS NOT NULL AND added_by IS NULL');
if (excluidas.plantilla || excluidas.referencia) console.log(`Excluidas: ${excluidas.plantilla} con variables de plantilla sin resolver, ${excluidas.referencia} con una referencia como nombre.`);
if (vaciadas.plantilla || vaciadas.referencia || vaciadas.listOf) console.log(`Series vaciadas: ${vaciadas.plantilla} con plantilla, ${vaciadas.referencia} con una referencia, ${vaciadas.listOf} «List of …».`);

// Si se importó el catálogo completo, retira los coches de muestra que nadie usa.
if (path.resolve(file) !== path.resolve(sample)) {
  db.exec(`DELETE FROM cars WHERE id LIKE 'sample-%'
    AND id NOT IN (SELECT car_id FROM garage) AND id NOT IN (SELECT car_id FROM listings) AND id NOT IN (SELECT car_id FROM posts WHERE car_id IS NOT NULL)`);
}

// Retira versiones que ya no están en el catálogo, salvo las que alguien tiene o vende.
if (path.resolve(file) !== path.resolve(sample)) {
  db.exec('CREATE TEMP TABLE seen (id TEXT PRIMARY KEY); BEGIN');
  const ins = db.prepare('INSERT INTO seen VALUES (?)');
  for (const id of seen) ins.run(id);
  db.exec('COMMIT');
  const r = db.prepare(`DELETE FROM cars WHERE maker = ? AND added_by IS NULL AND id NOT IN (SELECT id FROM seen)
    AND id NOT IN (SELECT car_id FROM garage) AND id NOT IN (SELECT car_id FROM listings) AND id NOT IN (SELECT car_id FROM posts WHERE car_id IS NOT NULL)`).run(MAKER);
  console.log(`Retiradas ${r.changes} versiones obsoletas.`);
}

// Separa los coches 1:64 de monster trucks y otros productos (skates, otras escalas, naves…).
{
  const cfile = path.join(path.dirname(file), 'castings.ndjson');
  const castings = fs.existsSync(cfile)
    ? fs.readFileSync(cfile, 'utf8').split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch { return {}; } })
    : [];
  const rows = db.prepare('SELECT id, casting, name, series, scale FROM cars WHERE maker = ? AND added_by IS NULL').all(MAKER);
  const kinds = classify(rows, monsterCastingsFrom(castings));
  // KIND_LABEL dice «Coches 1:64»: lo que la fuente da en una escala mayor (1:43, 1:24, 1:18…) va a «otros
  // productos». Las escalas de bolsillo cercanas (1:55, 1:60 de Tomica, 1:87…) se quedan como coches.
  const grande = (s) => { const n = Number(String(s).split(':')[1]); return n > 0 && n < 50; };
  for (const r of rows) if (r.scale && grande(r.scale) && kinds.get(r.id) === 'car') kinds.set(r.id, 'other');
  const set = db.prepare('UPDATE cars SET kind = ? WHERE id = ? AND kind != ?');
  const count = { car: 0, monster: 0, other: 0 };
  db.exec('BEGIN');
  for (const [id, k] of kinds) { set.run(k, id, k); count[k]++; }
  db.exec('COMMIT');
  console.log(`Clasificación: ${count.car} coches, ${count.monster} monster trucks, ${count.other} otros productos.`);
}

// Marca del coche real, para poder filtrar por Porsche, Ford, etc.
{
  const set = db.prepare('UPDATE cars SET brand = ? WHERE rid = ?');
  let withBrand = 0;
  db.exec('BEGIN');
  for (const r of db.prepare('SELECT rid, casting, name FROM cars WHERE maker = ? AND added_by IS NULL').all(MAKER)) {
    const b = brandOf(r.casting, r.name);
    if (b) withBrand++;
    set.run(b, r.rid);
  }
  db.exec('COMMIT');
  console.log(`Marca reconocida en ${withBrand} entradas.`);
}

// Referencia del fabricante: el código de la fuente cuando es limpio y único dentro de la marca (índice único
// cars_maker_ref). Si choca con una ficha de usuario, gana la de usuario y la importada queda sin referencia.
{
  db.exec('BEGIN');
  db.prepare('UPDATE cars SET maker_ref = NULL WHERE maker = ? AND added_by IS NULL').run(MAKER);
  const r = db.prepare(`UPDATE cars SET maker_ref = toy_number WHERE maker = ?1 AND added_by IS NULL AND toy_number IS NOT NULL
    AND length(toy_number) BETWEEN 3 AND 24 AND toy_number NOT GLOB '*[^A-Za-z0-9-]*'
    AND toy_number IN (SELECT toy_number FROM cars WHERE maker = ?1 AND added_by IS NULL AND toy_number IS NOT NULL GROUP BY toy_number HAVING COUNT(*) = 1)
    AND toy_number NOT IN (SELECT maker_ref FROM cars WHERE maker = ?1 AND added_by IS NOT NULL AND maker_ref IS NOT NULL)`).run(MAKER);
  db.exec('COMMIT');
  console.log(`Referencia del fabricante en ${r.changes} entradas.`);
}

console.log('Reconstruyendo índice de búsqueda…');
db.exec(`BEGIN; DELETE FROM cars_fts;
INSERT INTO cars_fts(rowid, name, casting, series, color, toy_number)
  SELECT rid, name, casting, series, color, toy_number FROM cars;
COMMIT;`);
const total = db.prepare('SELECT COUNT(*) c FROM cars').get().c;
const mine = db.prepare('SELECT COUNT(*) c FROM cars WHERE maker = ?').get(MAKER).c;
console.log(`Hecho: ${n} filas importadas, ${bad} descartadas, ${mine} de ${MAKER} y ${total} coches en la base.`);
