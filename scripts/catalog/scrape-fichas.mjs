#!/usr/bin/env node
// Catálogo de wikis donde cada página es un producto (Tarmac Works, M2 Machines, Tomica) -> data/catalog/<marca>/versions.ndjson
// Mismo formato de salida que scrape.mjs (Hot Wheels) más `scale`. Usa el mismo cliente educado (lib-fetch.mjs):
// una petición cada vez, pausa entre peticiones, maxlag y User-Agent genérico.
//   node scripts/catalog/scrape-fichas.mjs --marca=tarmac [--offline] [--no-images]
import fs from 'node:fs';
import path from 'node:path';
import { api, OUT, RAW, readJson, writeJson, pageUrl, useWiki, ROOT } from './lib-fetch.mjs';
import { listAllPages, fetchAllWikitext, iterCachedPages } from './fetch-pages.mjs';
import { clean, setPageTitle, extractTables, toGrid, firstFile, stripComments, slugify } from './lib-wikitext.mjs';
import { MARCAS } from './marcas.mjs';
import { escalaEnTexto } from '../../lib/marcas.mjs';

const MAX_YEAR = 2027;
/** @param {string|null|undefined} s @param {number} min */
export function yearIn(s, min) {
  if (!s) return null;
  for (const m of String(s).matchAll(/\b(19[5-9]\d|20[0-2]\d)\b/g)) {
    const y = Number(m[1]);
    if (y >= min && y <= MAX_YEAR) return y;
  }
  return null;
}
const FILE_RE = /\[\[\s*(?:File|Image)\s*:/i;
/** Primer enlace interno que no sea archivo ni categoría: { target, label } */
function links(text) {
  const out = [];
  for (const m of text.matchAll(/\[\[\s*([^\]|#]+?)\s*(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/g)) {
    if (/^(File|Image|Category|User|Template|w|wikipedia)\s*:/i.test(m[1])) continue;
    out.push({ target: m[1].trim(), label: clean(m[2] || m[1]) || m[1].trim() });
  }
  return out;
}
/** Tabla de pares etiqueta → valor (fichas de Tarmac Works). */
function kvTable(text) {
  const kv = {};
  for (const t of extractTables(text)) {
    const grid = toGrid(t.rows);
    for (let i = 0; i < grid.length; i++) {
      const row = grid[i].filter((c) => c && !c.spanned);
      if (row.length === 2) {
        const k = (clean(row[0].raw) || '').toLowerCase();
        if (k && k.length < 30 && !(k in kv)) kv[k] = row[1].raw;
      } else if (row.length === 1 && i + 1 < grid.length) {
        // «Description» ocupa una fila de cabecera y su valor va en la siguiente, a todo el ancho
        const k = (clean(row[0].raw) || '').toLowerCase();
        const next = grid[i + 1].filter((c) => c && !c.spanned);
        if (k === 'description' && next.length === 1 && !('description' in kv)) kv.description = next[0].raw;
      }
    }
  }
  return kv;
}
const splitBr = (raw) => String(raw || '').split(/<\s*br\s*\/?\s*>/i).map((x) => clean(x)).filter(Boolean);

/**
 * Extractores por marca. Devuelven null si la página no es un producto.
 * @type {Record<string, (page: {title: string, text: string}, perfil: any) => any>}
 */
export const EXTRAE = {
  tarmac(page, perfil) {
    if (!perfil.ref.test(page.title)) return null;
    const text = stripComments(page.text);
    const kv = kvTable(text);
    const desc = splitBr(kv.description);
    const model = desc[0] || null;
    if (!model) return null;
    const ref = clean(kv.sku) || page.title;
    const scale = (perfil.refEscala || []).find(([re]) => re.test(ref))?.[1] || escalaEnTexto(text);
    return {
      casting: model, name: model, year: yearIn(clean(kv.date), perfil.minYear), series: clean(kv.series),
      toyNumber: ref, tampo: desc.slice(1).join(' / ') || null, notes: clean(kv.notes), photoFile: firstFile(text), scale,
    };
  },
  m2(page, perfil) {
    if (!perfil.ref.test(page.title)) return null;
    const text = stripComments(page.text);
    // Las páginas de un mismo lote abren con «Related: [[31500-DCS02]], …»: esa línea y cualquier enlace
    // a otra referencia no son ni la serie ni el modelo. Si sin ellos no quedan los dos, la página no se importa.
    const lineas = text.split(/\n/).filter((x) => x.trim() && !/^\s*(related|see also)\s*:/i.test(x));
    const head = lineas.slice(0, 4).join('\n');
    const l = links(head).filter((x) => !perfil.ref.test(x.target) && !perfil.ref.test(x.label));
    if (l.length < 2) return null;
    const series = l[0].label;
    const model = l[1].label;
    return {
      casting: model, name: model, year: yearIn(series, perfil.minYear), series, toyNumber: page.title,
      photoFile: firstFile(text), scale: escalaEnTexto(text) || escalaEnTexto(series),
    };
  },
  tomica(page, perfil) {
    const text = stripComments(page.text);
    if (!perfil.ficha(page.title, text)) return null;
    if (/\(toyline\)$|^List of|^Category:/i.test(page.title)) return null;
    const lead = /'''[^']+'''[^\n]*/.exec(text)?.[0] || '';
    const series = links(lead).find((x) => /\(toyline\)/i.test(x.target))?.label || null;
    const cat = /\[\[Category:\s*((?:19|20)\d\d) Tomica\s*\]\]/i.exec(text);
    const year = cat ? yearIn(cat[1], perfil.minYear) : yearIn(/released[^.\n]{0,40}/i.exec(text)?.[0], perfil.minYear);
    // Referencia solo cuando el título empieza por un código propio de la línea (LV-N05c, LV-123a, TLV-N…)
    const ref = /^((?:T?LV|LV-N)-?N?\d{1,3}[a-z]?)\b/i.exec(page.title)?.[1] || null;
    return {
      casting: page.title, name: page.title, year, series, toyNumber: ref,
      photoFile: FILE_RE.test(text) ? firstFile(text) : null, scale: escalaEnTexto(text),
    };
  },
};

export async function resolveImages(files) {
  const cacheFile = path.join(RAW, 'imageinfo.json');
  const cache = readJson(cacheFile, {});
  const todo = [...files].filter((f) => !(f in cache));
  for (let i = 0; i < todo.length; i += 50) {
    const slice = todo.slice(i, i + 50);
    const titles = slice.map((f) => 'File:' + f);
    let r;
    try { r = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url', redirects: '1', titles: titles.join('|') }, { post: true }); }
    catch (e) { console.error(`  lote de imágenes fallido (${e.message})`); continue; }
    const q = r.query || {};
    const fwd = new Map((q.normalized || []).map((n) => [n.from, n.to]));
    const red = new Map((q.redirects || []).map((n) => [n.from, n.to]));
    const urlBy = new Map((q.pages || []).map((p) => [p.title, p.imageinfo && p.imageinfo[0] ? p.imageinfo[0].url : null]));
    slice.forEach((f, k) => { let t = titles[k]; if (fwd.has(t)) t = fwd.get(t); if (red.has(t)) t = red.get(t); cache[f] = urlBy.get(t) ?? null; });
    if ((i / 50) % 20 === 0) writeJson(cacheFile, cache);
  }
  writeJson(cacheFile, cache);
  return cache;
}

if (process.argv[1] && process.argv[1].endsWith('scrape-fichas.mjs')) {
  const key = (process.argv.find((a) => a.startsWith('--marca=')) || '').slice(8);
  const perfil = MARCAS[key];
  if (!perfil || perfil.modo !== 'fichas' || !EXTRAE[key]) throw new Error(`--marca=${key}: sin perfil de fichas`);
  useWiki(perfil.host, path.join(ROOT, 'data', 'catalog', key));
  const offline = process.argv.includes('--offline');
  if (!offline) {
    const pages = await listAllPages(process.argv.includes('--refresh'));
    console.error(`páginas: ${pages.length}`);
    await fetchAllWikitext(pages);
  }
  const rows = [];
  let pages = 0;
  for (const page of iterCachedPages()) {
    pages++;
    setPageTitle(page.title);
    const r = EXTRAE[key](page, perfil);
    if (r) rows.push({ ...r, sourceUrl: pageUrl(page.title) });
  }
  const files = new Set(rows.map((r) => r.photoFile).filter(Boolean));
  const img = offline || process.argv.includes('--no-images') ? readJson(path.join(RAW, 'imageinfo.json'), {}) : await resolveImages(files);
  const PLACEHOLDER = /image[ _-]?not[ _-]?available|no[ _-]?image|placeholder|coming[ _-]?soon|photo[ _-]?needed|wiki\.png/i;
  const idUsed = new Map();
  const out = rows.map((v) => {
    const base = [slugify(v.casting) || 'modelo', v.year || 'nd', slugify(v.toyNumber || '').slice(0, 24)].filter(Boolean).join('-');
    const n = (idUsed.get(base) || 0) + 1;
    idUsed.set(base, n);
    const imageUrl = v.photoFile && !PLACEHOLDER.test(v.photoFile) ? img[v.photoFile] || null : null;
    return JSON.stringify({
      id: n > 1 ? `${base}-${n}` : base, casting: v.casting, name: v.name, year: v.year ?? null, series: v.series ?? null,
      toyNumber: v.toyNumber ?? null, color: v.color ?? null, tampo: v.tampo ?? null, notes: v.notes ?? null,
      scale: v.scale ?? null, imageUrl, sourceUrl: v.sourceUrl,
    });
  });
  fs.writeFileSync(path.join(OUT, 'versions.ndjson'), out.join('\n') + (out.length ? '\n' : ''));
  const stats = { generatedAt: new Date().toISOString(), wiki: perfil.host, wikiPages: pages, versions: out.length,
    withImage: out.filter((l) => !l.includes('"imageUrl":null')).length, withYear: rows.filter((r) => r.year).length,
    withRef: rows.filter((r) => r.toyNumber).length, withScale: rows.filter((r) => r.scale).length };
  writeJson(path.join(OUT, 'stats.json'), stats);
  console.log(JSON.stringify(stats));
}
