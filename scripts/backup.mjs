// Copia de seguridad de la base y de los archivos de los usuarios, con la web en marcha.
//   npm run backup   → BACKUP_DIR/AAAA-MM-DDTHH-MM-SS.hwb (cifrada, si hay BACKUP_KEY)
//                    → BACKUP_DIR/AAAA-MM-DDTHH-MM-SS/     (en claro, si no la hay: solo para local)
// BACKUP_DIR, por defecto, es la carpeta de datos con «-copias» detrás. Conserva las últimas BACKUP_KEEP copias (14).
// Comprueba la copia antes de darla por buena y antes de rotar; la cifrada se descifra entera y se compara fichero a fichero (sha256) con la original.
// Ojo: una copia en el mismo servidor no protege si se pierde el servidor. Hay que llevarla también fuera (deploy/enviar-copia.sh).
import '../lib/env.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dataDir } from '../lib/paths.mjs';
import { backupRoot, COPY_RE, seal, unseal } from '../lib/copias.mjs';

/** Huella sha256 de cada fichero de una carpeta, por ruta relativa. */
function hashes(dir, rel = '', out = new Map()) {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) hashes(dir, r, out);
    else if (e.isFile()) out.set(r, crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, r))).digest('hex'));
  }
  return out;
}

const src = dataDir();
const root = backupRoot();
const keep = Math.max(1, Number(process.env.BACKUP_KEEP) || 14);
const key = process.env.BACKUP_KEY || '';
if (root === src || root.startsWith(src + path.sep)) throw new Error('BACKUP_DIR no puede estar dentro de DATA_DIR.');
if (!fs.existsSync(path.join(src, 'app.db'))) throw new Error(`No hay base en ${src}`);
if (!key) console.warn('Aviso: no hay BACKUP_KEY y la copia queda sin cifrar. En el servidor, define BACKUP_KEY.');

// Restos de una copia que se cortó a medias: llevan datos personales y no sirven.
fs.mkdirSync(root, { recursive: true, mode: 0o700 });
for (const d of fs.readdirSync(root)) if (d.endsWith('.parcial')) fs.rmSync(path.join(root, d), { recursive: true, force: true });

const name = new Date().toISOString().slice(0, 19).replaceAll(':', '-');
const tmp = path.join(root, `${name}.parcial`);
fs.mkdirSync(tmp, { recursive: true, mode: 0o700 });

// VACUUM INTO saca una foto coherente de la base aunque alguien esté escribiendo.
const db = new DatabaseSync(path.join(src, 'app.db'));
db.exec('PRAGMA busy_timeout = 10000');
db.prepare('VACUUM INTO ?').run(path.join(tmp, 'app.db'));
db.close();
for (const dir of ['uploads', '3d/models']) {
  if (fs.existsSync(path.join(src, dir))) fs.cpSync(path.join(src, dir), path.join(tmp, dir), { recursive: true });
}

const copy = new DatabaseSync(path.join(tmp, 'app.db'), { readOnly: true });
const check = Object.values(copy.prepare('PRAGMA integrity_check').get())[0];
const n = copy.prepare('SELECT (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM cars) cars, (SELECT COUNT(*) FROM deals) deals').get();
copy.close();
if (check !== 'ok') throw new Error(`La copia no pasa la comprobación: ${check}`);

let final = path.join(root, name);
let extra = 'sin cifrar';
if (key) {
  // Se cifra, se descifra entera para comprobarla y solo entonces se retira la carpeta en claro.
  const sealed = path.join(root, `${name}.hwb.parcial`);
  const made = await seal(tmp, sealed, key);
  // Se descifra entera en una carpeta de prueba y se compara fichero a fichero (sha256) con la copia en claro.
  const back = path.join(root, `${name}.verif.parcial`);
  try {
    await unseal(sealed, back, key);
    const a = hashes(tmp), b = hashes(back);
    if (a.size !== made.files || a.size !== b.size || [...a].some(([f, h]) => b.get(f) !== h)) throw new Error('La copia cifrada no coincide con la original.');
  } finally {
    fs.rmSync(back, { recursive: true, force: true });
  }
  fs.rmSync(tmp, { recursive: true, force: true });
  final = path.join(root, `${name}.hwb`);
  fs.renameSync(sealed, final);
  extra = `cifrada, ${made.files} ficheros, ${(fs.statSync(final).size / 1048576).toFixed(1)} MB`;
} else {
  fs.renameSync(tmp, final);
}

const old = fs.readdirSync(root).filter((d) => COPY_RE.test(d)).sort().slice(0, -keep);
for (const d of old) fs.rmSync(path.join(root, d), { recursive: true, force: true });
console.log(`Copia lista: ${final} (${extra}) · ${n.users} usuarios, ${n.deals} tratos, ${n.cars} coches · retiradas ${old.length} antiguas`);
