// Copias de seguridad: dónde viven, cuál es la última y el cifrado opcional (solo node:crypto, sin dependencias).
// Lo usan scripts/backup.mjs, scripts/restore.mjs y /salud.
//
// Formato de una copia cifrada (NOMBRE.hwb):
//   "HWB1" (4) · sal de scrypt (16) · iv de AES-GCM (12) · datos cifrados · etiqueta GCM (16)
//   Los 32 bytes de cabecera van como datos autenticados: si alguien los toca, no se abre.
//   Dentro, comprimido con gzip, un archivo muy simple: por cada fichero
//   [u32 BE largo de la cabecera][cabecera JSON {p: ruta con /, n: bytes}][bytes], y un u32 0 al final.
// La clave sale de BACKUP_KEY con scrypt. Sin la clave la copia no se puede abrir: guárdala fuera del servidor.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { dataDir } from './paths.mjs';

export const COPY_RE = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d(\.hwb)?$/;
export const SENT_MARK = 'ultimo-envio';
export const MIN_KEY = 20;
const MAGIC = Buffer.from('HWB1');
const HEAD = 32;
const TAG = 16;

/** Carpeta de las copias: BACKUP_DIR o, si no, la carpeta de datos con «-copias» detrás. */
export function backupRoot() {
  return process.env.BACKUP_DIR ? path.resolve(/* turbopackIgnore: true */ process.env.BACKUP_DIR) : `${dataDir()}-copias`;
}

/** Fecha (UTC) de una copia a partir de su nombre. */
export function copyDate(name) {
  const t = Date.parse(`${name.slice(0, 10)}T${name.slice(11, 19).replaceAll('-', ':')}Z`);
  return Number.isFinite(t) ? new Date(t) : null;
}

/** La copia más reciente de la carpeta, o null si no hay ninguna. */
export function latestCopy(root = backupRoot()) {
  if (!fs.existsSync(root)) return null;
  const names = fs.readdirSync(root).filter((d) => COPY_RE.test(d)).sort();
  const name = names.at(-1);
  if (!name) return null;
  return { name, at: copyDate(name), encrypted: name.endsWith('.hwb'), count: names.length };
}

/** Cuándo se envió la última copia fuera del servidor (lo apunta deploy/enviar-copia.sh), o null. */
export function lastSent(root = backupRoot()) {
  try {
    const t = Date.parse(fs.readFileSync(path.join(root, SENT_MARK), 'utf8').trim());
    return Number.isFinite(t) ? new Date(t) : null;
  } catch {
    return null;
  }
}

function deriveKey(secret, salt) {
  if (!secret || secret.length < MIN_KEY) throw new Error(`BACKUP_KEY tiene que tener al menos ${MIN_KEY} caracteres.`);
  return crypto.scryptSync(secret, salt, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
}

function* walk(dir, rel = '') {
  for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) yield* walk(dir, r);
    else if (e.isFile()) yield r;
  }
}

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

/**
 * Empaqueta, comprime y cifra una carpeta en un solo fichero.
 * @returns {Promise<{files: number, bytes: number}>}
 */
export async function seal(dir, outFile, secret) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const head = Buffer.concat([MAGIC, salt, iv]);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(secret, salt), iv);
  cipher.setAAD(head);
  let files = 0;
  let bytes = 0;
  async function* records() {
    for (const p of walk(dir)) {
      const full = path.join(dir, ...p.split('/'));
      const n = fs.statSync(full).size;
      const meta = Buffer.from(JSON.stringify({ p, n }));
      yield Buffer.concat([u32(meta.length), meta]);
      let got = 0;
      for await (const chunk of fs.createReadStream(full)) {
        got += chunk.length;
        yield chunk;
      }
      if (got !== n) throw new Error(`${p} cambió mientras se copiaba.`);
      files++;
      bytes += n;
    }
    yield u32(0);
  }
  await pipeline(
    Readable.from(records()),
    zlib.createGzip({ level: 6 }),
    cipher,
    async function* (src) {
      yield head;
      for await (const c of src) yield c;
      yield cipher.getAuthTag();
    },
    fs.createWriteStream(outFile, { mode: 0o600 }),
  );
  return { files, bytes };
}

function safeTarget(root, p) {
  const parts = typeof p === 'string' ? p.split('/') : [];
  if (!parts.length || parts.some((s) => !s || s === '.' || s === '..' || /[\\:\0]/.test(s))) throw new Error(`Ruta no válida dentro de la copia: ${JSON.stringify(p)}`);
  const full = path.resolve(root, ...parts);
  if (!full.startsWith(root + path.sep)) throw new Error(`Ruta fuera de la carpeta: ${JSON.stringify(p)}`);
  return full;
}

/**
 * Descifra una copia. Con toDir la deja en esa carpeta; con null solo la comprueba entera.
 * Si la clave no es la buena o el fichero está tocado, lanza un error y no da nada por bueno.
 * Ojo: con toDir, los ficheros se escriben según se descifran; si al final falla, quien llama tiene que retirar la carpeta.
 * @returns {Promise<{files: string[], bytes: number}>}
 */
export async function unseal(file, toDir, secret) {
  const size = fs.statSync(file).size;
  if (size < HEAD + TAG) throw new Error('El fichero es demasiado corto para ser una copia.');
  const fd = fs.openSync(file, 'r');
  const head = Buffer.alloc(HEAD);
  const tag = Buffer.alloc(TAG);
  fs.readSync(fd, head, 0, HEAD, 0);
  fs.readSync(fd, tag, 0, TAG, size - TAG);
  fs.closeSync(fd);
  if (!head.subarray(0, 4).equals(MAGIC)) throw new Error('No es una copia cifrada de Mini Car Collection (falta la marca HWB1).');
  const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey(secret, head.subarray(4, 20)), head.subarray(20, 32));
  decipher.setAAD(head);
  decipher.setAuthTag(tag);
  const root = toDir ? path.resolve(toDir) : null;
  const files = [];
  let bytes = 0;
  let buf = Buffer.alloc(0);
  let cur = null; // { p, left, fd }
  let ended = false;

  async function parse(src) {
    for await (const chunk of src) {
      buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
      for (;;) {
        if (ended) {
          if (buf.length) throw new Error('Hay datos después del final de la copia.');
          break;
        }
        if (cur) {
          const take = Math.min(cur.left, buf.length);
          if (take && cur.fd !== null) fs.writeSync(cur.fd, buf, 0, take);
          cur.left -= take;
          bytes += take;
          buf = buf.subarray(take);
          if (cur.left === 0) {
            if (cur.fd !== null) fs.closeSync(cur.fd);
            files.push(cur.p);
            cur = null;
            continue;
          }
          break;
        }
        if (buf.length < 4) break;
        const len = buf.readUInt32BE(0);
        if (len === 0) {
          ended = true;
          buf = buf.subarray(4);
          continue;
        }
        if (len > 64 * 1024) throw new Error('Cabecera de fichero demasiado larga: la copia está dañada.');
        if (buf.length < 4 + len) break;
        const meta = JSON.parse(buf.subarray(4, 4 + len).toString('utf8'));
        buf = buf.subarray(4 + len);
        if (!Number.isSafeInteger(meta.n) || meta.n < 0) throw new Error('Tamaño no válido dentro de la copia.');
        let out = null;
        if (root) {
          const full = safeTarget(root, meta.p);
          fs.mkdirSync(path.dirname(full), { recursive: true, mode: 0o700 });
          out = fs.openSync(full, 'wx', 0o600);
        } else safeTarget(path.resolve('/comprobar'), meta.p);
        cur = { p: meta.p, left: meta.n, fd: out };
      }
    }
    if (cur) {
      if (cur.fd !== null) fs.closeSync(cur.fd);
      throw new Error(`La copia se corta a mitad de ${cur.p}.`);
    }
    if (!ended) throw new Error('La copia está incompleta: falta el final.');
  }

  try {
    await pipeline(fs.createReadStream(file, { start: HEAD, end: size - TAG - 1 }), decipher, zlib.createGunzip(), parse);
  } catch (e) {
    if (cur?.fd != null) try { fs.closeSync(cur.fd); } catch {}
    const msg = String(e?.message || e);
    if (/unable to authenticate|unsupported state|incorrect header check|invalid (block type|distance|stored)|unexpected end/i.test(msg) || e?.code?.startsWith?.('Z_')) {
      throw new Error('No se puede abrir la copia: la clave (BACKUP_KEY) no es la buena o el fichero está dañado.');
    }
    throw e;
  }
  return { files, bytes };
}
