// Crea la base de producción: esquema en la última versión y catálogo completo, sin cuentas de ejemplo.
//   node scripts/base-produccion.mjs <DATA_DIR nuevo>
// Se ejecuta desde la carpeta del proyecto (el catálogo está en data/catalog/versions.ndjson).
// No pisa nada: si en esa carpeta ya hay una base, se niega. Nunca carga los datos de ejemplo (db:seed).
// Importa Hot Wheels y después cada marca con fuente abierta (scripts/catalog/marcas.mjs, data/catalog/<clave>/versions.ndjson).
// Al terminar comprueba: versión del esquema, 1.000 coches o más, todas las marcas (Hot Wheels + una por clave), 0 usuarios,
// 0 publicaciones, 0 fichas de usuario, buscador completo e integridad.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA_VERSION } from '../lib/dbcore.mjs';
import { MARCAS } from './catalog/marcas.mjs';

const target = process.argv[2] ? path.resolve(process.argv[2]) : '';
if (!target) throw new Error('Uso: node scripts/base-produccion.mjs <DATA_DIR nuevo>');
const root = path.resolve(import.meta.dirname, '..');
const catalog = path.join(root, 'data', 'catalog', 'versions.ndjson');
if (!fs.existsSync(catalog) || fs.statSync(catalog).size === 0) throw new Error(`Falta el catálogo completo en ${catalog}.`);
const claves = Object.keys(MARCAS);
for (const k of claves) {
  const f = path.join(root, 'data', 'catalog', k, 'versions.ndjson');
  if (!fs.existsSync(f) || fs.statSync(f).size === 0) throw new Error(`Falta el catálogo de ${MARCAS[k].marca} en ${f}.`);
}
if (fs.existsSync(path.join(target, 'app.db'))) throw new Error(`${target} ya tiene una base: no se toca. Elige una carpeta nueva.`);

fs.mkdirSync(target, { recursive: true, mode: 0o700 });
// El DATA_DIR que se pasa aquí manda sobre el de .env.production.local (lib/env.mjs no pisa el entorno).
const env = { ...process.env, DATA_DIR: target };
execFileSync(process.execPath, ['scripts/import-catalog.mjs', catalog], { cwd: root, stdio: 'inherit', env });
for (const k of claves) execFileSync(process.execPath, ['scripts/import-catalog.mjs', `--marca=${k}`], { cwd: root, stdio: 'inherit', env });

const db = new DatabaseSync(path.join(target, 'app.db'), { readOnly: true });
const one = (sql) => Object.values(db.prepare(sql).get())[0];
const facts = {
  version: one('PRAGMA user_version'),
  cars: one('SELECT COUNT(*) FROM cars'),
  fts: one('SELECT COUNT(*) FROM cars_fts'),
  users: one('SELECT COUNT(*) FROM users'),
  sessions: one('SELECT COUNT(*) FROM sessions'),
  listings: one('SELECT COUNT(*) FROM listings'),
  deals: one('SELECT COUNT(*) FROM deals'),
  posts: one('SELECT COUNT(*) FROM posts'),
  post_comments: one('SELECT COUNT(*) FROM post_comments'),
  post_likes: one('SELECT COUNT(*) FROM post_likes'),
  makers: db.prepare('SELECT maker, COUNT(*) n FROM cars GROUP BY maker').all(),
  user_cars: one('SELECT COUNT(*) FROM cars WHERE added_by IS NOT NULL'),
  garage: one('SELECT COUNT(*) FROM garage'),
  integrity: one('PRAGMA integrity_check'),
};
db.close();
const bad = [];
if (facts.version !== SCHEMA_VERSION) bad.push(`esquema en la versión ${facts.version}, se esperaba la ${SCHEMA_VERSION}`);
if (facts.cars < 1000) bad.push(`solo ${facts.cars} coches`);
if (facts.fts !== facts.cars) bad.push(`el buscador tiene ${facts.fts} filas y hay ${facts.cars} coches`);
const esperadas = ['Hot Wheels', ...claves.map((k) => MARCAS[k].marca)];
const hay = new Set(facts.makers.map((r) => r.maker));
for (const m of esperadas) if (!hay.has(m)) bad.push(`falta la marca ${m}`);
for (const r of facts.makers) if (!esperadas.includes(r.maker)) bad.push(`marca inesperada ${r.maker} (${r.n})`);
for (const k of ['users', 'sessions', 'listings', 'deals', 'posts', 'post_comments', 'post_likes', 'user_cars', 'garage']) if (facts[k] !== 0) bad.push(`${k} no está vacía (${facts[k]})`);
if (facts.integrity !== 'ok') bad.push(`integridad: ${facts.integrity}`);
if (bad.length) throw new Error(`La base nueva no vale:\n  - ${bad.join('\n  - ')}`);
const porMarca = facts.makers.map((r) => `${r.maker} ${r.n}`).join(', ');
console.log(`Base de producción lista en ${target}: esquema v${facts.version}, ${facts.cars} coches de ${facts.makers.length} marcas (${porMarca}), 0 usuarios, integridad ok.`);
