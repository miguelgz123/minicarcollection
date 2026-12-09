// Crea la base de producción: esquema en la última versión y catálogo completo, sin cuentas de ejemplo.
//   node scripts/base-produccion.mjs <DATA_DIR nuevo>
// Se ejecuta desde la carpeta del proyecto (el catálogo está en data/catalog/versions.ndjson).
// No pisa nada: si en esa carpeta ya hay una base, se niega. Nunca carga los datos de ejemplo (db:seed).
// Al terminar comprueba: versión del esquema, 1.000 coches o más, 0 usuarios, buscador completo e integridad.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SCHEMA_VERSION } from '../lib/dbcore.mjs';

const target = process.argv[2] ? path.resolve(process.argv[2]) : '';
if (!target) throw new Error('Uso: node scripts/base-produccion.mjs <DATA_DIR nuevo>');
const root = path.resolve(import.meta.dirname, '..');
const catalog = path.join(root, 'data', 'catalog', 'versions.ndjson');
if (!fs.existsSync(catalog) || fs.statSync(catalog).size === 0) throw new Error(`Falta el catálogo completo en ${catalog}.`);
if (fs.existsSync(path.join(target, 'app.db'))) throw new Error(`${target} ya tiene una base: no se toca. Elige una carpeta nueva.`);

fs.mkdirSync(target, { recursive: true, mode: 0o700 });
// El DATA_DIR que se pasa aquí manda sobre el de .env.production.local (lib/env.mjs no pisa el entorno).
execFileSync(process.execPath, ['scripts/import-catalog.mjs', catalog], { cwd: root, stdio: 'inherit', env: { ...process.env, DATA_DIR: target } });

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
  integrity: one('PRAGMA integrity_check'),
};
db.close();
const bad = [];
if (facts.version !== SCHEMA_VERSION) bad.push(`esquema en la versión ${facts.version}, se esperaba la ${SCHEMA_VERSION}`);
if (facts.cars < 1000) bad.push(`solo ${facts.cars} coches`);
if (facts.fts !== facts.cars) bad.push(`el buscador tiene ${facts.fts} filas y hay ${facts.cars} coches`);
for (const k of ['users', 'sessions', 'listings', 'deals']) if (facts[k] !== 0) bad.push(`${k} no está vacía (${facts[k]})`);
if (facts.integrity !== 'ok') bad.push(`integridad: ${facts.integrity}`);
if (bad.length) throw new Error(`La base nueva no vale:\n  - ${bad.join('\n  - ')}`);
console.log(`Base de producción lista en ${target}: esquema v${facts.version}, ${facts.cars} coches, 0 usuarios, integridad ok.`);
