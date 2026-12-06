// Importa el catálogo (NDJSON) a SQLite. Re-ejecutable: actualiza por id y
// conserva garajes y anuncios. Uso: node scripts/import-catalog.mjs [fichero]
import '../lib/env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { openDb } from '../lib/dbcore.mjs';
import { estimate } from '../lib/pricing.mjs';
import { classify, monsterCastingsFrom } from '../lib/kind.mjs';
import { brandOf } from '../lib/brand.mjs';

const full = path.join('data', 'catalog', 'versions.ndjson');
const sample = path.join('data', 'sample', 'versions.ndjson');
const file = process.argv[2] || (fs.existsSync(full) && fs.statSync(full).size > 0 ? full : sample);
console.log('Importando', file);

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
  image_url, source_url, tier, est_price, trend_30d)
VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
ON CONFLICT(id) DO UPDATE SET casting=excluded.casting, name=excluded.name, year=excluded.year,
  series=excluded.series, series_number=excluded.series_number,
  collector_number=excluded.collector_number, toy_number=excluded.toy_number, color=excluded.color,
  tampo=excluded.tampo, base_color=excluded.base_color, window_color=excluded.window_color,
  interior_color=excluded.interior_color, wheel_type=excluded.wheel_type, country=excluded.country,
  notes=excluded.notes, image_url=excluded.image_url, source_url=excluded.source_url,
  tier=excluded.tier, est_price=excluded.est_price, trend_30d=excluded.trend_30d`);

const rl = readline.createInterface({ input: fs.createReadStream(file, 'utf8') });
let n = 0, bad = 0;
const seen = new Set();
db.exec('BEGIN');
for await (const line of rl) {
  if (!line.trim()) continue;
  let o;
  try { o = JSON.parse(line); } catch { bad++; continue; }
  const id = clean(o.id);
  const name = clean(o.name) || clean(o.casting);
  if (!id || !name || seen.has(id)) { bad++; continue; }
  seen.add(id);
  const year = Number.isInteger(o.year) && o.year >= 1968 && o.year <= 2030 ? o.year : null;
  const car = {
    id, name, year, casting: clean(o.casting) || name, series: clean(o.series), notes: clean(o.notes),
  };
  const p = estimate(car);
  upsert.run(id, car.casting, name, year, car.series, clean(o.seriesNumber), clean(o.collectorNumber),
    clean(o.toyNumber), clean(o.color), clean(o.tampo), clean(o.baseColor), clean(o.windowColor),
    clean(o.interiorColor), clean(o.wheelType), clean(o.country), car.notes,
    img(o.imageUrl), clean(o.sourceUrl), p.tier, p.est_price, p.trend_30d);
  if (++n % 5000 === 0) { db.exec('COMMIT; BEGIN'); console.log(' ', n); }
}
db.exec('COMMIT');

// Si se importó el catálogo completo, retira los coches de muestra que nadie usa.
if (path.resolve(file) !== path.resolve(sample)) {
  db.exec(`DELETE FROM cars WHERE id LIKE 'sample-%'
    AND id NOT IN (SELECT car_id FROM garage) AND id NOT IN (SELECT car_id FROM listings)`);
}

// Retira versiones que ya no están en el catálogo, salvo las que alguien tiene o vende.
if (path.resolve(file) !== path.resolve(sample)) {
  db.exec('CREATE TEMP TABLE seen (id TEXT PRIMARY KEY); BEGIN');
  const ins = db.prepare('INSERT INTO seen VALUES (?)');
  for (const id of seen) ins.run(id);
  db.exec('COMMIT');
  const r = db.prepare(`DELETE FROM cars WHERE id NOT IN (SELECT id FROM seen)
    AND id NOT IN (SELECT car_id FROM garage) AND id NOT IN (SELECT car_id FROM listings)`).run();
  console.log(`Retiradas ${r.changes} versiones obsoletas.`);
}

// Separa los coches 1:64 de monster trucks y otros productos (skates, otras escalas, naves…).
{
  const cfile = path.join(path.dirname(file), 'castings.ndjson');
  const castings = fs.existsSync(cfile)
    ? fs.readFileSync(cfile, 'utf8').split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch { return {}; } })
    : [];
  const kinds = classify(db.prepare('SELECT id, casting, name, series FROM cars').all(), monsterCastingsFrom(castings));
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
  for (const r of db.prepare('SELECT rid, casting, name FROM cars').all()) {
    const b = brandOf(r.casting, r.name);
    if (b) withBrand++;
    set.run(b, r.rid);
  }
  db.exec('COMMIT');
  console.log(`Marca reconocida en ${withBrand} entradas.`);
}

console.log('Reconstruyendo índice de búsqueda…');
db.exec(`BEGIN; DELETE FROM cars_fts;
INSERT INTO cars_fts(rowid, name, casting, series, color, toy_number)
  SELECT rid, name, casting, series, color, toy_number FROM cars;
COMMIT;`);
const total = db.prepare('SELECT COUNT(*) c FROM cars').get().c;
console.log(`Hecho: ${n} filas importadas, ${bad} descartadas, ${total} coches en la base.`);
