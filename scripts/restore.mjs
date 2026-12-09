// Restaura una copia en una carpeta de datos nueva. No pisa nada: el destino tiene que estar vacío.
//   node scripts/restore.mjs <copia> <DATA_DIR nuevo>
// La copia puede ser una carpeta (sin cifrar) o un fichero .hwb (cifrado: hace falta la misma BACKUP_KEY con la que se hizo).
// Después se arranca la web con DATA_DIR apuntando a la carpeta nueva.
import '../lib/env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { unseal } from '../lib/copias.mjs';

const [from, to] = process.argv.slice(2).map((p) => path.resolve(p));
const sealed = !!from && from.endsWith('.hwb') && fs.existsSync(from) && fs.statSync(from).isFile();
if (!from || !to || (!sealed && !fs.existsSync(path.join(from, 'app.db')))) throw new Error('Uso: node scripts/restore.mjs <copia (carpeta o .hwb)> <carpeta nueva>');
if (fs.existsSync(to) && fs.readdirSync(to).length) throw new Error(`${to} no está vacía: elige otra carpeta.`);

const existed = fs.existsSync(to);
try {
  if (sealed) {
    if (!process.env.BACKUP_KEY) throw new Error('La copia está cifrada: define BACKUP_KEY con la clave con la que se hizo.');
    fs.mkdirSync(to, { recursive: true, mode: 0o700 });
    await unseal(from, to, process.env.BACKUP_KEY);
    if (!fs.existsSync(path.join(to, 'app.db'))) throw new Error('La copia no trae la base (app.db).');
  } else {
    fs.cpSync(from, to, { recursive: true });
  }
  const db = new DatabaseSync(path.join(to, 'app.db'));
  const check = Object.values(db.prepare('PRAGMA integrity_check').get())[0];
  // Una copia antigua puede traer sesiones y enlaces ya anulados: se empieza sin ellos.
  db.exec('DELETE FROM sessions; DELETE FROM resets;');
  db.close();
  if (check !== 'ok') throw new Error(`La base restaurada no pasa la comprobación: ${check}`);
} catch (e) {
  // No se deja a medias una carpeta con datos que no valen: se retira lo que se acaba de crear.
  if (existed) for (const d of fs.readdirSync(to)) fs.rmSync(path.join(to, d), { recursive: true, force: true });
  else fs.rmSync(to, { recursive: true, force: true });
  throw e;
}
console.log(`Restaurada en ${to}. Arranca la web con DATA_DIR=${to}`);
