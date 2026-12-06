// Copia de seguridad de la base y de los archivos de los usuarios, con la web en marcha.
//   npm run backup                 → BACKUP_DIR/AAAA-MM-DDTHH-MM-SS/ (por defecto, data-copias/ junto al proyecto de datos)
// Conserva las últimas BACKUP_KEEP copias (14). Comprueba la copia antes de darla por buena y antes de rotar.
// Ojo: una copia en el mismo servidor no protege si se pierde el servidor. Hay que llevarla también fuera.
import '../lib/env.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dataDir } from '../lib/paths.mjs';

const src = dataDir();
const root = path.resolve(process.env.BACKUP_DIR || `${src}-copias`);
const keep = Math.max(1, Number(process.env.BACKUP_KEEP) || 14);
if (root === src || root.startsWith(src + path.sep)) throw new Error('BACKUP_DIR no puede estar dentro de DATA_DIR.');
if (!fs.existsSync(path.join(src, 'app.db'))) throw new Error(`No hay base en ${src}`);

// Restos de una copia que se cortó a medias: llevan datos personales y no sirven.
if (fs.existsSync(root)) for (const d of fs.readdirSync(root)) if (d.endsWith('.parcial')) fs.rmSync(path.join(root, d), { recursive: true, force: true });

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
fs.renameSync(tmp, path.join(root, name));

const old = fs.readdirSync(root).filter((d) => /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d$/.test(d)).sort().slice(0, -keep);
for (const d of old) fs.rmSync(path.join(root, d), { recursive: true, force: true });
console.log(`Copia lista: ${path.join(root, name)} · ${n.users} usuarios, ${n.deals} tratos, ${n.cars} coches · retiradas ${old.length} antiguas`);
