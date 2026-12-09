// Servidor sin web: migraciones numeradas, copias cifradas y restauración, /salud y registro de errores sin datos personales.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { after, test } from 'node:test';

const ROOT = path.join(import.meta.dirname, '../..');
const base = fs.mkdtempSync(path.join(ROOT, 'trabajo/_pruebas/servidor-'));
const dataDir = path.join(base, 'data');
process.env.DATA_DIR = dataDir;
const { openDb, migrate, schemaVersion, SCHEMA, SCHEMA_VERSION } = await import('../../lib/dbcore.mjs');
const { seal, unseal, latestCopy } = await import('../../lib/copias.mjs');
const { healthReport } = await import('../../lib/salud.mjs');
const { scrub, logError, errorLogPath, LOG_MAX } = await import('../../lib/errlog.mjs');
const { warnings } = await import('../../lib/config.mjs');
after(() => fs.rmSync(base, { recursive: true, force: true }));

const KEY = 'clave-de-prueba-solo-para-los-tests-1234';
const node = (args, env = {}) => execFileSync(process.execPath, args, { cwd: ROOT, env: { ...process.env, ...env }, encoding: 'utf8', stdio: 'pipe' });

test('una base vacía se crea sola en la última versión y reabrirla no cambia nada', () => {
  const db = openDb();
  assert.equal(schemaVersion(db), SCHEMA_VERSION);
  assert.deepEqual(migrate(db), { from: SCHEMA_VERSION, to: SCHEMA_VERSION });
  const idx = db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'cars_kind_%'").all().map((r) => r.name);
  assert.ok(idx.includes('cars_kind_casting') && idx.includes('cars_kind_order'));
  db.exec(`INSERT INTO cars (id, name) VALUES ('c1', 'Coche'); INSERT INTO users (id, username, pass_hash) VALUES (1, 'ana', 'x');
    INSERT INTO sessions (token, user_id) VALUES ('h:abc', 1)`);
  db.close();
  fs.mkdirSync(path.join(dataDir, 'uploads'), { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'uploads', '1.webp'), Buffer.from([1, 2, 3, 4, 5]));
});

test('una base anterior a las migraciones (versión 0) sube a la última sin perder filas', () => {
  const file = path.join(base, 'v0.db');
  const db = new DatabaseSync(file);
  db.exec(SCHEMA);
  db.exec(`INSERT INTO cars (id, name) VALUES ('c1', 'Coche'), ('c2', 'Otro')`);
  assert.equal(schemaVersion(db), 0);
  assert.deepEqual(migrate(db), { from: 0, to: SCHEMA_VERSION });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM cars').get().n, 2);
  db.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 1}`);
  assert.throws(() => migrate(db), /más nueva|versión/);
  db.close();
});

test('cifrar y descifrar devuelve lo mismo; con otra clave o tocado, no se abre', async () => {
  const src = path.join(base, 'sellar');
  fs.mkdirSync(path.join(src, 'a/b'), { recursive: true });
  fs.writeFileSync(path.join(src, 'uno.txt'), 'hola');
  fs.writeFileSync(path.join(src, 'a/b/dos.bin'), Buffer.alloc(200_000, 7));
  fs.writeFileSync(path.join(src, 'vacio'), '');
  const out = path.join(base, 'sellado.hwb');
  const made = await seal(src, out, KEY);
  assert.equal(made.files, 3);
  assert.ok(!fs.readFileSync(out).includes(Buffer.from('hola')));
  const dst = path.join(base, 'abierto');
  fs.mkdirSync(dst);
  const back = await unseal(out, dst, KEY);
  assert.deepEqual(back.files.sort(), ['a/b/dos.bin', 'uno.txt', 'vacio']);
  assert.equal(fs.readFileSync(path.join(dst, 'uno.txt'), 'utf8'), 'hola');
  assert.ok(fs.readFileSync(path.join(dst, 'a/b/dos.bin')).equals(Buffer.alloc(200_000, 7)));

  await assert.rejects(unseal(out, null, 'otra-clave-que-no-es-la-buena-000'), /clave|dañado/);
  await assert.rejects(unseal(out, null, 'corta'), /20 caracteres/);
  const bytes = fs.readFileSync(out);
  for (const at of [10, 40, bytes.length - 40, bytes.length - 3]) {
    const bad = Buffer.from(bytes);
    bad[at] ^= 1;
    const f = path.join(base, `tocado-${at}.hwb`);
    fs.writeFileSync(f, bad);
    await assert.rejects(unseal(f, null, KEY), /clave|dañado|marca/, `byte ${at}`);
  }
  const cut = path.join(base, 'cortado.hwb');
  fs.writeFileSync(cut, bytes.subarray(0, bytes.length - 100));
  await assert.rejects(unseal(cut, null, KEY));
});

test('npm run backup con BACKUP_KEY deja solo la copia cifrada, y se restaura con la misma clave', () => {
  const copies = path.join(base, 'copias');
  const outp = node(['scripts/backup.mjs'], { DATA_DIR: dataDir, BACKUP_DIR: copies, BACKUP_KEY: KEY });
  assert.match(outp, /cifrada/);
  const names = fs.readdirSync(copies);
  assert.equal(names.length, 1);
  assert.match(names[0], /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.hwb$/);
  assert.equal(latestCopy(copies).encrypted, true);
  const file = path.join(copies, names[0]);

  const wrong = path.join(base, 'restaurar-mal');
  assert.throws(() => node(['scripts/restore.mjs', file, wrong], { BACKUP_KEY: 'otra-clave-que-no-es-la-buena-000' }), /clave|dañado/);
  assert.equal(fs.existsSync(wrong), false, 'si falla no deja la carpeta a medias');
  assert.throws(() => node(['scripts/restore.mjs', file, wrong], { BACKUP_KEY: '' }), /BACKUP_KEY/);

  const good = path.join(base, 'restaurada');
  node(['scripts/restore.mjs', file, good], { BACKUP_KEY: KEY });
  const db = new DatabaseSync(path.join(good, 'app.db'), { readOnly: true });
  assert.equal(db.prepare('SELECT COUNT(*) n FROM users').get().n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM sessions').get().n, 0, 'las sesiones viejas no vuelven');
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, SCHEMA_VERSION);
  db.close();
  assert.ok(fs.readFileSync(path.join(good, 'uploads', '1.webp')).equals(Buffer.from([1, 2, 3, 4, 5])));
});

test('/salud avisa del disco lleno, de la falta de copias y de las copias o envíos viejos, sin rutas', () => {
  const root = path.join(base, 'salud');
  fs.mkdirSync(root);
  const now = new Date('2026-12-10T12:00:00Z');
  let r = healthReport({ backupRoot: root, now, disk: 0.5 });
  assert.equal(r.status, 'aviso');
  assert.deepEqual(r.checks.filter((c) => !c.ok).map((c) => c.name), ['copia']);
  fs.mkdirSync(path.join(root, '2026-12-10T03-30-00'));
  assert.equal(healthReport({ backupRoot: root, now, disk: 0.5 }).status, 'ok');
  r = healthReport({ backupRoot: root, now, disk: 0.85 });
  assert.deepEqual(r.checks.filter((c) => !c.ok).map((c) => c.name), ['disco']);
  assert.equal(healthReport({ backupRoot: root, now: new Date('2026-12-11T06:00:00Z'), disk: 0.5 }).status, 'aviso', '26 h y media sin copia');
  fs.writeFileSync(path.join(root, 'ultimo-envio'), '2026-12-08T03:35:00Z\n');
  r = healthReport({ backupRoot: root, now, disk: 0.5 });
  assert.deepEqual(r.checks.filter((c) => !c.ok).map((c) => c.name), ['envío']);
  assert.ok(!JSON.stringify(r).includes(root) && !JSON.stringify(r).includes(base), 'sin rutas');
  assert.equal(typeof healthReport({ backupRoot: root, now }).checks[0].text, 'string', 'mide el disco de verdad');
});

test('el registro de errores quita correos, IP, claves y fichas', () => {
  const s = scrub('ana.perez+x@correo.es desde 83.45.120.7 y 2a01:4f8:c17:1234::1 password=hunter2 smtps://u:Secreta99@smtp.x.com token 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822c a las 12:34:56');
  for (const leak of ['ana.perez', '120.7', 'c17:1234', 'hunter2', 'Secreta99', '9f86d0818']) assert.ok(!s.includes(leak), `${leak} en «${s}»`);
  assert.match(s, /83\.45\.x\.x/);
  assert.match(s, /12:34:56/, 'las horas no se tocan');
  logError('prueba', new Error('no llegó a luis@ejemplo.com'), { ruta: '/coche/[id]' });
  const text = fs.readFileSync(errorLogPath(), 'utf8');
  assert.match(text, /\[prueba\] Error: no llegó a \[correo\] · ruta=\/coche\/\[id\]/);
  assert.ok(!text.includes('luis@'));
});

test('el registro rota al pasar de 1 MB y guarda como mucho 5 ficheros', () => {
  const file = errorLogPath();
  for (let i = 0; i < 7; i++) {
    fs.writeFileSync(file, 'x'.repeat(LOG_MAX + 10));
    logError('rotar', `vuelta ${i}`);
  }
  const files = fs.readdirSync(path.dirname(file)).sort();
  assert.deepEqual(files, ['errores.1.log', 'errores.2.log', 'errores.3.log', 'errores.4.log', 'errores.log']);
  assert.match(fs.readFileSync(file, 'utf8'), /vuelta 6/);
});

test('la comprobación de arranque avisa si falta BACKUP_KEY o es corta', () => {
  assert.equal(warnings({}).length, 1);
  assert.match(warnings({ BACKUP_KEY: 'corta' })[0], /corta/);
  assert.deepEqual(warnings({ BACKUP_KEY: KEY }), []);
});
