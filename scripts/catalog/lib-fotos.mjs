// Fotos de una página de la wiki: qué archivos hay, con qué pista (cabecera de columna, pie de galería, parámetro de
// plantilla) y a qué modelo de la base de datos corresponde cada uno. Lo usan scripts/fotos-catalogo.mjs, el
// diagnóstico de trabajo/fotos/diagnostico/ y pruebas/auto/fotos.test.mjs. La clasificación y el filtro están en
// lib/fotos.mjs (los comparte la web).
import { extractTables, toGrid, findTemplates, normFile, stripComments, clean } from './lib-wikitext.mjs';
import { archivoDeUrl } from '../../lib/fotos.mjs';

const FILE_G = /\[\[\s*(?:File|Image|Archivo|Imagen)\s*:\s*([^\]|\n]+?)\s*((?:\|[^\]]*)?)\]\]/gi;
const BARE_G = /(?:^|[\s|=:>])((?:File|Image)\s*:\s*)?([^|\]\[\n{}<>=]+?\.(?:jpe?g|png|gif|webp))(?=\s*(?:$|[|\]\n}<]))/gi;
const OPCION = /^(thumb|thumbnail|frame|frameless|border|left|right|center|centre|none|upright.*|\d+(x\d+)?px|x\d+px|link=.*|alt=.*|class=.*|page=.*|lang=.*)$/i;

/** Pie de una imagen [[File:X|thumb|200px|Pie]]: la última opción que no es de formato. */
function pieDe(opciones) {
  const partes = String(opciones || '').split('|').map((s) => s.trim()).filter(Boolean);
  for (let i = partes.length - 1; i >= 0; i--) if (!OPCION.test(partes[i])) return clean(partes[i]);
  return null;
}

/** Archivos de un trozo de wikitexto: enlaces [[File:…]] y nombres sueltos acabados en .jpg/.png… */
export function archivosDe(raw) {
  const out = [];
  const visto = new Set();
  const add = (n, caption) => { const f = normFile(n); if (f && !visto.has(f)) { visto.add(f); out.push({ file: f, caption }); } };
  const s = String(raw || '');
  for (const m of s.matchAll(FILE_G)) add(m[1], pieDe(m[2]));
  const sin = s.replace(FILE_G, ' ');
  for (const m of sin.matchAll(BARE_G)) add(m[2], null);
  return out;
}

const COL_FOTO = /\b(photo|photos|image|images|picture|pic|loose|carded|card|boxed|box|package|packaged|blister)\b/;
const COL_NO = /#|\bno\b|number|series|name|date|year|notes?|color|colour|tampo|base|window|interior|wheel|country/;
const COL_TOY = /\btoy ?(#|no\b|number\b)|\b(code|ref|sku)\b|\bmodel ?no\b|\b(item|product) ?#|^#$|^toy$/;

/**
 * Lee una página y devuelve sus fotos agrupadas:
 * - filas: una por fila de tabla con archivos, con la cabecera de cada columna como pista y el texto de la fila
 *   (para buscar el número de juguete);
 * - sueltas: galerías (archivo|pie), imágenes en línea fuera de tablas y parámetros image/photo… de plantillas.
 * @param {string} text wikitexto
 */
export function fotosDePagina(text) {
  const t = stripComments(String(text || ''));
  /** @type {{ files: {file:string, label:string|null, caption:string|null}[], texto: string, toy: string }[]} */
  const filas = [];
  for (const tabla of extractTables(t)) {
    const grid = toGrid(tabla.rows);
    let cab = null;
    for (const fila of grid) {
      if (fila.length && fila.every((c) => c && c.header)) { cab = fila.map((c) => (clean(c.raw) || '').toLowerCase()); continue; }
      const files = [];
      let toy = '';
      fila.forEach((c, i) => {
        if (!c) return;
        const label = cab ? cab[i] || null : null;
        if (label && COL_TOY.test(label) && !COL_FOTO.test(label)) toy += ' ' + (clean(c.raw) || '');
        if (label && COL_NO.test(label) && !COL_FOTO.test(label)) return; // archivos en columnas de datos: banderas, iconos
        for (const f of archivosDe(c.raw)) if (!files.some((x) => x.file === f.file)) files.push({ ...f, label });
      });
      if (files.length) filas.push({ files, texto: fila.map((c) => (c ? c.raw : '')).join(' | '), toy: toy.trim() });
    }
  }
  const enFilas = new Set(filas.flatMap((f) => f.files.map((x) => x.file)));
  /** @type {{ file: string, caption: string|null, label: string|null, where: 'galeria'|'linea'|'plantilla' }[]} */
  const sueltas = [];
  const visto = new Set(enFilas);
  const push = (file, caption, label, where) => { if (file && !visto.has(file)) { visto.add(file); sueltas.push({ file, caption, label, where }); } };
  for (const g of t.matchAll(/<gallery\b[^>]*>([\s\S]*?)<\/gallery>/gi)) {
    for (const linea of g[1].split(/\r?\n/)) {
      const l = linea.trim();
      if (!l) continue;
      const bar = l.indexOf('|');
      const nombre = (bar === -1 ? l : l.slice(0, bar)).replace(/^(File|Image)\s*:\s*/i, '');
      if (!/\.(jpe?g|png|gif|webp)$/i.test(nombre.trim())) continue;
      push(normFile(nombre), bar === -1 ? null : pieDe(l.slice(bar + 1)), null, 'galeria');
    }
  }
  for (const tpl of findTemplates(t, /./)) {
    for (const [k, v] of Object.entries(tpl.params)) {
      if (!/^(image|img|photo|picture|pic)[\w ]*$/.test(k)) continue;
      for (const f of archivosDe(v)) push(f.file, f.caption, k, 'plantilla');
    }
  }
  const fuera = t.replace(/<gallery\b[^>]*>[\s\S]*?<\/gallery>/gi, ' ');
  for (const m of fuera.matchAll(FILE_G)) push(normFile(m[1]), pieDe(m[2]), null, 'linea');
  return { filas, sueltas };
}

const CODIGO = /^(?=.*[A-Z])(?=.*\d)[A-Z0-9-]{4,12}$/i;
const contiene = (hay, aguja) => new RegExp(`(^|[^A-Z0-9])${aguja.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[-]/g, '[- ]?')}([^A-Z0-9]|$)`, 'i').test(hay);

/**
 * Reparte las fotos de una página entre sus modelos.
 * Reglas (se apunta el origen de cada una):
 * - 'catalogo': la imagen que ya tenía el modelo, siempre.
 * - 'fila': las demás fotos de la fila de la tabla donde está esa imagen (si la imagen sale en una sola fila);
 *   si no, la fila cuya columna de número de juguete coincide con el del modelo (si es una sola).
 * - 'codigo': fotos de galería o en línea cuyo nombre o pie lleva el número de juguete del modelo (si ese número es un
 *   código, p. ej. FYC34, y no lo comparte otro modelo de la página).
 * - 'pagina': si la página es de un solo modelo, todas sus fotos sueltas (y en modo tablas, solo si hay una fila).
 * @param {{ filas: any[], sueltas: any[] }} pag
 * @param {{ id: string, image_wiki: string|null, toy_number: string|null }[]} coches
 * @returns {Map<string, { file: string, caption: string|null, label: string|null, origin: string }[]>}
 */
export function repartir(pag, coches) {
  const out = new Map();
  const cuenta = new Map();
  for (const c of coches) if (c.toy_number) cuenta.set(c.toy_number.toUpperCase(), (cuenta.get(c.toy_number.toUpperCase()) || 0) + 1);
  for (const c of coches) {
    const lista = [];
    const add = (f, origin) => { if (f.file && !lista.some((x) => x.file === f.file)) lista.push({ file: f.file, caption: f.caption ?? null, label: f.label ?? null, origin }); };
    const propio = archivoDeUrl(c.image_wiki);
    let fila = null;
    if (propio) {
      const con = pag.filas.filter((r) => r.files.some((x) => x.file === propio));
      if (con.length === 1) fila = con[0];
    }
    const toy = (c.toy_number || '').trim();
    if (!fila && toy && toy.length >= 3) {
      const con = pag.filas.filter((r) => r.toy && contiene(r.toy, toy));
      if (con.length === 1) fila = con[0];
    }
    if (propio) {
      const enFila = fila && fila.files.find((x) => x.file === propio);
      add(enFila || { file: propio, caption: null, label: null }, 'catalogo');
    }
    if (fila) for (const f of fila.files) add(f, 'fila');
    if (toy && CODIGO.test(toy) && cuenta.get(toy.toUpperCase()) === 1) {
      for (const f of pag.sueltas) if (contiene(`${f.file} ${f.caption || ''}`, toy)) add(f, 'codigo');
    }
    if (coches.length === 1 && pag.filas.length <= 1) {
      for (const f of pag.filas.flatMap((r) => r.files)) add(f, 'pagina');
      for (const f of pag.sueltas) add(f, 'pagina');
    }
    out.set(c.id, lista);
  }
  return out;
}

/** Título de la página a partir de su URL de la wiki. */
export function tituloDeUrl(url) {
  const m = /\/wiki\/([^?#]+)/.exec(String(url || ''));
  if (!m) return null;
  try { return decodeURIComponent(m[1]).replace(/_/g, ' '); } catch { return m[1].replace(/_/g, ' '); }
}
