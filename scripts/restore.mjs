// Restaura una copia en una carpeta de datos nueva. No pisa nada: el destino tiene que estar vacío.
//   node scripts/restore.mjs <carpeta de la copia> <DATA_DIR nuevo>
// Después se arranca la web con DATA_DIR apuntando a la carpeta nueva.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const [from, to] = process.argv.slice(2).map((p) => path.resolve(p));
if (!from || !to || !fs.existsSync(path.join(from, 'app.db'))) throw new Error('Uso: node scripts/restore.mjs <copia> <carpeta nueva>');
if (fs.existsSync(to) && fs.readdirSync(to).length) throw new Error(`${to} no está vacía: elige otra carpeta.`);
fs.cpSync(from, to, { recursive: true });
const db = new DatabaseSync(path.join(to, 'app.db'));
const check = Object.values(db.prepare('PRAGMA integrity_check').get())[0];
// Una copia antigua puede traer sesiones y enlaces ya anulados: se empieza sin ellos.
db.exec('DELETE FROM sessions; DELETE FROM resets;');
db.close();
if (check !== 'ok') throw new Error(`La base restaurada no pasa la comprobación: ${check}`);
console.log(`Restaurada en ${to}. Arranca la web con DATA_DIR=${to}`);
