// Shared polite MediaWiki API client + raw cache helpers (Node built-ins only).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// Por defecto, la wiki de Hot Wheels y data/catalog (lo que ya usaban scrape.mjs y verify.mjs). Otras marcas llaman a
// useWiki(host, carpeta) antes de pedir nada: los exports son enlaces vivos y cambian para todos los módulos.
export let OUT = path.join(ROOT, 'data', 'catalog');
export let RAW = path.join(OUT, 'raw');
export let API = 'https://hotwheels.fandom.com/api.php';
export let WIKI = 'https://hotwheels.fandom.com/wiki/';
/** @param {string} host p. ej. 'matchbox.fandom.com' @param {string} [outDir] carpeta de salida (por defecto data/catalog/<host>) */
export function useWiki(host, outDir) {
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) throw new Error('host no válido: ' + host);
  API = `https://${host}/api.php`;
  WIKI = `https://${host}/wiki/`;
  OUT = outDir || path.join(ROOT, 'data', 'catalog', host.split('.')[0]);
  RAW = path.join(OUT, 'raw');
}
const UA = 'diecast-catalog-builder/1.0 (generic research script; Node fetch)';
const DELAY = Number(process.env.HW_DELAY_MS || 250);

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let last = 0;

export async function api(params, { post = false } = {}) {
  const p = new URLSearchParams({ format: 'json', formatversion: '2', maxlag: '5', ...params });
  for (let attempt = 0; ; attempt++) {
    const wait = last + DELAY - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    try {
      const res = post
        ? await fetch(API, { method: 'POST', headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' }, body: p.toString() })
        : await fetch(API + '?' + p.toString(), { headers: { 'User-Agent': UA } });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const json = await res.json();
      if (json.error) throw new Error('API ' + json.error.code + ': ' + json.error.info);
      return json;
    } catch (e) {
      if (attempt >= 7) throw e;
      const back = Math.min(60000, 1500 * 2 ** attempt);
      console.error(`  retry ${attempt + 1} after ${back}ms: ${e.message}`);
      await sleep(back);
    }
  }
}

export function readJson(file, fallback = null) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
export function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
}
export function pageUrl(title) {
  return WIKI + encodeURIComponent(title.replace(/ /g, '_')).replace(/%2F/g, '/').replace(/%3A/g, ':').replace(/%27/g, "'").replace(/%2C/g, ',').replace(/%28/g, '(').replace(/%29/g, ')');
}
