// Reconocimiento por foto del coche suelto (arquitectura §4.6). Sin Next: lo usan la ruta /escaner/foto y las pruebas.
//
//   foto (JPEG ya reducido en el móvil) → se le quitan los datos ocultos → Claude Haiku la describe con una
//   herramienta obligatoria → se buscan 5 coches del catálogo con esa descripción.
//
// La foto no se guarda en ningún sitio ni se registra. A Claude solo le llega la imagen: ni usuario ni ubicación.
// Misma idea que tools/foto/probar.py (mismo texto, mismo esquema y misma forma de puntuar).
import { toyCodeMatch } from './codigo.mjs';
import { MARCAS_JUGUETE, MARCA_POR_DEFECTO, marcaValida } from './marcas.mjs';

/** Topes por defecto (arquitectura §6, n.º 6). Se cambian con FOTO_DIA_USUARIO, FOTO_MES_USUARIO y FOTO_DIA_WEB. */
export const LIMITES = { dia: 20, mes: 120, web: 500 };
export const MODELO = 'claude-haiku-5-5';
/** Lo más grande que se acepta: el móvil la manda a 1.000 px como mucho. */
export const MAX_BYTES = 1_500_000;
export const MAX_LADO = 1600;

// La tabla scan_usage (fotos enviadas a Claude por día; scope = «u:<id>» o «web») la crea la migración 3 de lib/dbcore.mjs.

/** @param {Record<string, string | undefined>} env */
export function limitsFrom(env) {
  const n = (v, d) => { const x = Math.floor(Number(v)); return Number.isFinite(x) && x >= 0 ? x : d; };
  return { dia: n(env.FOTO_DIA_USUARIO, LIMITES.dia), mes: n(env.FOTO_MES_USUARIO, LIMITES.mes), web: n(env.FOTO_DIA_WEB, LIMITES.web) };
}

/**
 * Cuenta una foto si cabe en los tres topes. Todo en una transacción, para que dos fotos a la vez no se cuelen.
 * Los días son UTC (los de SQLite). Devuelve lo que le queda al usuario o qué tope ha saltado.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} userId
 * @param {{ dia: number, mes: number, web: number }} lim
 * @returns {{ ok: true, quedan: { dia: number, mes: number } } | { ok: false, tope: 'dia' | 'mes' | 'web' }}
 */
export function takeQuota(db, userId, lim) {
  const u = `u:${userId}`;
  const today = /** @type {{ d: string }} */ (db.prepare(`SELECT date('now') d`).get()).d;
  const cnt = (scope, from) => Number(/** @type {{ n: number | null }} */ (db.prepare('SELECT SUM(n) n FROM scan_usage WHERE scope = ? AND day >= ?').get(scope, from)).n ?? 0);
  const month = today.slice(0, 8) + '01';
  db.exec('BEGIN IMMEDIATE');
  try {
    const web = cnt('web', today), dia = cnt(u, today), mes = cnt(u, month);
    /** @type {'dia' | 'mes' | 'web' | null} */
    const tope = web >= lim.web ? 'web' : dia >= lim.dia ? 'dia' : mes >= lim.mes ? 'mes' : null;
    if (!tope) {
      const up = db.prepare('INSERT INTO scan_usage (scope, day, n) VALUES (?, ?, 1) ON CONFLICT (scope, day) DO UPDATE SET n = n + 1');
      up.run(u, today); up.run('web', today);
    }
    if (Math.random() < 0.02) db.prepare(`DELETE FROM scan_usage WHERE day < date('now', '-40 days')`).run();
    db.exec('COMMIT');
    return tope ? { ok: false, tope } : { ok: true, quedan: { dia: lim.dia - dia - 1, mes: lim.mes - mes - 1 } };
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/**
 * Devuelve la foto al tope si Claude no ha llegado a responder (no ha costado nada).
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {number} userId
 */
export function giveBack(db, userId) {
  const st = db.prepare(`UPDATE scan_usage SET n = MAX(0, n - 1) WHERE scope = ? AND day = date('now')`);
  st.run(`u:${userId}`); st.run('web');
}

/**
 * Lee el cuerpo de la petición por trozos y corta al pasar de `max` bytes (sin fiarse de content-length).
 * Devuelve null si se pasa o si no hay cuerpo.
 * @param {ReadableStream<Uint8Array> | null} stream
 * @param {number} max
 * @returns {Promise<Uint8Array | null>}
 */
export async function readLimited(stream, max) {
  if (!stream) return null;
  const reader = stream.getReader();
  /** @type {Uint8Array[]} */
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > max) { await reader.cancel().catch(() => {}); return null; }
      chunks.push(value);
    }
  } catch {
    return null;
  }
  return total ? new Uint8Array(Buffer.concat(chunks)) : null;
}

/**
 * Comprueba que es un JPEG entero, lee su tamaño y lo vuelve a montar sin los bloques de datos ocultos: EXIF (donde va
 * el GPS), XMP, perfiles y comentarios (APP1–APP15 y COM), también los que vengan entre las pasadas de un JPEG
 * progresivo. Detrás de cada SOS solo se copian los datos de la imagen (hasta el siguiente marcador) y se corta en
 * el EOI: lo que haya después, no pasa. Solo quedan los píxeles. El móvil ya la redibuja en un lienzo, que también
 * los quita: esto es la segunda barrera, en el servidor.
 * @param {Uint8Array} buf
 * @returns {{ jpeg: Buffer, width: number, height: number } | null}
 */
export function cleanJpeg(buf) {
  const b = Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const parts = [b.subarray(0, 2)];
  let i = 2, width = 0, height = 0, ended = false;
  while (i + 2 <= b.length) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; }                                    // relleno
    if (m === 0xd9) { parts.push(b.subarray(i, i + 2)); ended = true; break; }   // EOI: lo de detrás no pasa
    if (m === 0xd8 || m === 0x00) return null;
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { parts.push(b.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > b.length) return null;
    const len = b.readUInt16BE(i + 2);
    if (len < 2 || i + 2 + len > b.length) return null;
    const seg = b.subarray(i, i + 2 + len);
    const sof = (m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf);
    if (sof) {
      if (width || len < 8) return null;                                  // dos cabeceras de imagen o una rota
      height = b.readUInt16BE(i + 5); width = b.readUInt16BE(i + 7);
    }
    const hidden = (m >= 0xe1 && m <= 0xef) || m === 0xfe;
    if (!hidden) parts.push(seg);
    i += 2 + len;
    if (m === 0xda) {
      // Datos de la imagen: hasta el siguiente marcador de verdad (los 0xFF00 y los RSTn forman parte de los datos).
      let j = i;
      while (j + 1 < b.length) {
        if (b[j] !== 0xff) { j++; continue; }
        const n = b[j + 1];
        if (n === 0x00 || (n >= 0xd0 && n <= 0xd7)) { j += 2; continue; }
        if (n === 0xff) { j++; continue; }
        break;
      }
      parts.push(b.subarray(i, j));
      i = j;
    }
  }
  if (!ended || !width || !height) return null;
  return { jpeg: Buffer.concat(parts), width, height };
}

// ---------------------------------------------------------------- Claude

export const PROMPT = `This is a photo of a diecast toy car, loose or in its package. Report only what you can see.
- maker: the toy brand printed on the package or the base, one of: ${MARCAS_JUGUETE.map((m) => m.name).join(', ')}; or "" if you cannot see it. Never guess it.
- toy_number: the product code printed on the package (Hot Wheels uses 5 characters like HKC43; other brands use their own reference like MGT00123 or T64-001), or "" if you cannot read it. Never guess it.
- names: up to 3 model names it could be, best first, with make and model (like "Porsche 911 GT3", "Bone Shaker").
- color: main body color in plain English. wheels: color of the wheels.
- text: words and numbers you can read on the car or the package.`;
const TXT = { type: 'string' };
export const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['maker', 'toy_number', 'names', 'color', 'wheels', 'text'], properties: {
    maker: TXT, toy_number: TXT, names: { type: 'array', items: TXT, minItems: 1, maxItems: 3 }, color: TXT, wheels: TXT,
    text: { type: 'array', items: TXT, maxItems: 12 },
  },
};

/** @typedef {{ maker?: string, toy_number: string, names: string[], color: string, wheels: string, text: string[] }} Visto */

/** Error con un código corto que la ruta traduce a un aviso para la persona. */
export class FotoError extends Error {
  /** @param {string} code @param {string} [detail] */
  constructor(code, detail = '') { super(`${code}${detail ? `: ${detail}` : ''}`); this.code = code; }
}

/**
 * Pregunta a Claude qué se ve. Herramienta obligatoria: la respuesta llega siempre como JSON completo.
 * Respuesta corta (max_tokens 400): con la foto a 1.000 px, unas 1.800 fichas de entrada y 230–370 de salida (medido el 2026-12-09).
 * @param {Buffer} jpeg
 * @param {{ key: string, model?: string, fetch?: typeof fetch, timeoutMs?: number }} o
 * @returns {Promise<{ visto: Visto, usage: { input: number, output: number } }>}
 */
export async function askClaude(jpeg, { key, model = MODELO, fetch: f = fetch, timeoutMs = 30000 }) {
  const body = {
    model, max_tokens: 400,
    tools: [{ name: 'report', description: 'Report what is visible in the photo.', input_schema: SCHEMA }],
    tool_choice: { type: 'tool', name: 'report' },
    messages: [{ role: 'user', content: [
      { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: jpeg.toString('base64') } },
      { type: 'text', text: PROMPT },
    ] }],
  };
  let r;
  try {
    r = await f('https://api.anthropic.com/v1/messages', {
      method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs),
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    });
  } catch (e) {
    throw new FotoError('red', e instanceof Error ? e.name : '');
  }
  if (!r.ok) {
    // Solo el código y el tipo de error: nunca la petición ni la clave.
    let type = '';
    try { type = String((await r.json())?.error?.type ?? ''); } catch { /* sin cuerpo */ }
    throw new FotoError(r.status === 429 || r.status === 529 ? 'ocupado' : r.status === 401 || r.status === 403 ? 'clave' : r.status === 400 && /credit|billing/i.test(type) ? 'saldo' : 'api', `${r.status} ${type}`);
  }
  const j = await r.json();
  const use = j?.content?.find?.((c) => c?.type === 'tool_use')?.input;
  if (!use || typeof use !== 'object') throw new FotoError('respuesta', String(j?.stop_reason ?? ''));
  const s = (v, n = 120) => String(v ?? '').slice(0, n);
  const list = (v, max) => (Array.isArray(v) ? v : []).slice(0, max).map((x) => s(x));
  return {
    visto: { maker: s(use.maker, 40), toy_number: s(use.toy_number, 24), names: list(use.names, 3), color: s(use.color, 40), wheels: s(use.wheels, 40), text: list(use.text, 12) },
    usage: { input: Number(j?.usage?.input_tokens ?? 0), output: Number(j?.usage?.output_tokens ?? 0) },
  };
}

// ---------------------------------------------------------------- catálogo

/** Palabras sin tildes ni mayúsculas, como en probar.py. @param {unknown} s */
export const words = (s) => String(s ?? '').normalize('NFD').toLowerCase().replace(/[̀-ͯ]/g, '').match(/[a-z]+|\d+/g) ?? [];

// Nombres de fábrica que no llevan el color en inglés corriente.
const FAMILY = {
  red: 'red rosso rojo maroon burgundy', orange: 'orange arancio', yellow: 'yellow giallo gold', green: 'green verde lime olive',
  blue: 'blue blu teal turquoise aqua navy', purple: 'purple violet magenta plum', pink: 'pink magenta rose', white: 'white bianco ivory pearl',
  black: 'black nero', gray: 'gray grey grigio silver slate zamac gunmetal argento', silver: 'silver gray grey grigio zamac chrome argento',
  brown: 'brown tan bronze copper', gold: 'gold yellow champagne',
};

/** Peso de cada palabra de nombre según lo rara que es en el catálogo. Se calcula una vez por proceso. */
const g = /** @type {{ __hwIdf?: { n: number, idf: Map<string, number> } }} */ (globalThis);
/** @param {import('node:sqlite').DatabaseSync} db */
export function idfOf(db) {
  const n = Number(/** @type {{ n: number }} */ (db.prepare('SELECT COUNT(*) n FROM cars').get()).n);
  if (g.__hwIdf?.n === n) return g.__hwIdf.idf;
  const df = new Map();
  for (const c of /** @type {{ name: string, casting: string | null }[]} */ (db.prepare('SELECT name, casting FROM cars').all())) {
    for (const w of new Set([...words(c.name), ...words(c.casting)])) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const idf = new Map([...df].map(([w, k]) => [w, Math.log(n / k)]));
  g.__hwIdf = { n, idf };
  return idf;
}

const COLS = 'c.id, c.maker, c.name, c.casting, c.year, c.series, c.color, c.tampo, c.wheel_type, c.toy_number, c.image_url';
const normCode = (s) => String(s ?? '').toUpperCase().split('-')[0].replace(/[^A-Z0-9]/g, '');

/**
 * Hasta `n` coches del catálogo para lo que ha visto Claude, el mejor primero. Si ha leído un código que existe,
 * manda el código; si no, se buscan los nombres en el índice del catálogo y se puntúa como en probar.py.
 * Como mucho 2 versiones de un mismo modelo, para que un modelo equivocado no tape a los demás.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {Visto} seen
 * @returns {string[]} ids
 */
export function rankCars(db, seen, n = 5) {
  const idf = idfOf(db);
  const code = normCode(seen.toy_number);
  /** @type {any[]} */
  let pool = [];
  // Marca leída en la caja o la base: si es una de la lista, acota la búsqueda (sin ella, se busca en todas).
  const maker = marcaValida(seen.maker ?? '');
  if (maker && maker !== MARCA_POR_DEFECTO) {
    // Las otras marcas tienen su propia referencia (MGT00123, T64-001…), guardada en maker_ref o toy_number.
    const ref = String(seen.toy_number ?? '').toUpperCase().replace(/\s+/g, '');
    if (/^[A-Z0-9-]{3,24}$/.test(ref)) pool = db.prepare(`SELECT ${COLS} FROM cars c WHERE c.maker = ?1 AND (c.maker_ref = ?2 COLLATE NOCASE OR c.toy_number = ?2 COLLATE NOCASE)`).all(maker, ref);
  }
  if (!pool.length && code.length >= 4 && code.length <= 6) {
    // Un coche puede llevar dos códigos en toy_number: se busca cada uno por separado (lib/codigo.mjs > toyCodeMatch).
    const m = toyCodeMatch('c.toy_number', [code]);
    pool = db.prepare(`SELECT ${COLS} FROM cars c WHERE ${m.sql}`).all(...m.params);
  }
  const fromCode = pool.length > 0;
  const names = seen.names.map((x) => new Set(words(x)));
  if (!fromCode) {
    const terms = [...new Set(names.flatMap((s) => [...s]))].filter((w) => w.length > 1 || /\d/.test(w)).slice(0, 24);
    if (!terms.length) return [];
    const match = `{name casting} : (${terms.map((w) => `"${w}"`).join(' OR ')})`;
    const q = (extra) => `SELECT ${COLS} FROM cars_fts JOIN cars c ON c.rid = cars_fts.rowid WHERE cars_fts MATCH ? AND c.kind = 'car'${extra} ORDER BY cars_fts.rank LIMIT 3000`;
    if (maker) pool = db.prepare(q(' AND c.maker = ?')).all(match, maker);
    if (!pool.length) pool = db.prepare(q('')).all(match);
  }
  const col = new Set(words(seen.color));
  for (const k of [...col]) for (const w of (FAMILY[k] ?? '').split(' ').filter(Boolean)) col.add(w);
  const text = new Set(seen.text.flatMap((x) => words(x)).filter((w) => w.length > 1));
  const wheels = new Set(words(seen.wheels));
  const score = (c) => {
    const cn = new Set([...words(c.name), ...words(c.casting)]);
    let best = 0;
    names.forEach((q, i) => {
      let hit = 0, total = 0;
      for (const w of q) { total += idf.get(w) ?? 6; if (cn.has(w)) hit += idf.get(w) ?? 0; }
      for (const w of cn) total += idf.get(w) ?? 0;
      best = Math.max(best, (total ? (2 * hit) / total : 0) * (1 - 0.08 * i));
    });
    const has = (set, s) => words(s).some((w) => set.has(w));
    const tw = new Set([...words(c.series), ...words(c.tampo)]);
    return 10 * best + 1.5 * +has(col, c.color) + Math.min(1.5, 0.3 * [...text].filter((w) => tw.has(w)).length)
      + 0.3 * +has(wheels, c.wheel_type) + 0.2 * +!!c.image_url + (c.year || 1960) / 1e4;
  };
  const ranked = pool.map((c) => ({ c, s: score(c) })).sort((a, b) => b.s - a.s);
  const out = [], per = new Map();
  for (const { c } of ranked) {
    const k = `${c.maker}|${c.casting || c.name}`;
    if (!fromCode && (per.get(k) ?? 0) >= 2) continue;
    per.set(k, (per.get(k) ?? 0) + 1);
    out.push(c.id);
    if (out.length >= n) break;
  }
  return out;
}
