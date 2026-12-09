// Lleva la base de DATA_DIR a la última versión del esquema (lib/dbcore.mjs) y dice en qué versión queda.
//   node scripts/migrar.mjs            → migra (la web también lo hace sola al arrancar)
//   node scripts/migrar.mjs --ver      → solo dice la versión, sin tocar nada
// Antes de migrar una base con datos de verdad: npm run backup.
import '../lib/env.mjs';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { dbPath, openDb, schemaVersion, SCHEMA_VERSION } from '../lib/dbcore.mjs';

const file = dbPath();
if (process.argv.includes('--ver')) {
  if (!fs.existsSync(file)) { console.log(`No hay base en ${file}. La última versión del esquema es la ${SCHEMA_VERSION}.`); process.exit(0); }
  const db = new DatabaseSync(file, { readOnly: true });
  const v = schemaVersion(db);
  db.close();
  console.log(`Base en la versión ${v} del esquema; la última es la ${SCHEMA_VERSION}.${v < SCHEMA_VERSION ? ' Falta migrar.' : ''}`);
  process.exit(0);
}
const db = openDb();
const v = schemaVersion(db);
const ok = Object.values(/** @type {object} */ (db.prepare('PRAGMA quick_check').get()))[0];
db.close();
if (ok !== 'ok') throw new Error(`La base no pasa la comprobación: ${ok}`);
console.log(`Base en la versión ${v} del esquema (la última es la ${SCHEMA_VERSION}). Comprobación: ok.`);
