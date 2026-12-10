// Marcas de coches en miniatura (fabricante del juguete: Hot Wheels, Matchbox…). No confundir con lib/brand.mjs, que
// deduce la marca del coche real (Porsche, Ford…) y se guarda en cars.brand. La marca del juguete va en cars.maker.
//
// fuente: wiki de donde sale el catálogo (scripts/catalog/marcas.mjs) o null si no hay fuente abierta. Sin fuente, la
// marca existe igual: se puede elegir al añadir un coche, al vender y al sugerir, y su página dice «catálogo en
// construcción». Las 13 marcas de Diecarz más Greenlight, Johnny Lightning, Auto World y M2 Machines.

/** @typedef {{ slug: string, name: string, fuente: string|null }} MarcaJuguete */

/** @type {MarcaJuguete[]} */
export const MARCAS_JUGUETE = [
  { slug: 'hot-wheels', name: 'Hot Wheels', fuente: 'https://hotwheels.fandom.com' },
  { slug: 'matchbox', name: 'Matchbox', fuente: 'https://matchbox.fandom.com' },
  { slug: 'mini-gt', name: 'Mini GT', fuente: 'https://minigt.fandom.com' },
  { slug: 'kaido-house', name: 'Kaido House', fuente: null },
  { slug: 'majorette', name: 'Majorette', fuente: 'https://majorette-cars.fandom.com' },
  { slug: 'tomica', name: 'Tomica', fuente: 'https://tomica.fandom.com' },
  { slug: 'tarmac-works', name: 'Tarmac Works', fuente: 'https://tarmacworks.fandom.com' },
  { slug: 'inno-models', name: 'Inno Models', fuente: 'https://inno64.fandom.com' },
  { slug: 'bbr', name: 'BBR', fuente: null },
  { slug: 'pop-race', name: 'Pop Race', fuente: null },
  { slug: 'bburago', name: 'Bburago', fuente: null },
  { slug: 'maisto', name: 'Maisto', fuente: 'https://maisto.fandom.com' },
  { slug: 'jada', name: 'Jada', fuente: null },
  { slug: 'greenlight', name: 'Greenlight', fuente: null },
  { slug: 'johnny-lightning', name: 'Johnny Lightning', fuente: null },
  { slug: 'auto-world', name: 'Auto World', fuente: null },
  { slug: 'm2-machines', name: 'M2 Machines', fuente: 'https://m2machines.fandom.com' },
];

/** Marca por defecto de las filas antiguas (todo el catálogo era de Hot Wheels). */
export const MARCA_POR_DEFECTO = 'Hot Wheels';

/** Escalas que se ofrecen al añadir un coche a mano. */
export const ESCALAS = ['1:64', '1:43', '1:32', '1:24', '1:18', '1:87', '1:100'];

const bySlug = new Map(MARCAS_JUGUETE.map((m) => [m.slug, m]));
const byName = new Map(MARCAS_JUGUETE.map((m) => [m.name.toLowerCase(), m]));

/** @param {string|null|undefined} slug */
export const marcaPorSlug = (slug) => (slug ? bySlug.get(String(slug).toLowerCase()) ?? null : null);

/** Nombre canónico de una marca escrita por el usuario o null si no es una de la lista. @param {unknown} v */
export function marcaValida(v) {
  if (typeof v !== 'string') return null;
  const s = v.trim().toLowerCase();
  return (byName.get(s) ?? bySlug.get(s))?.name ?? null;
}

/** @param {string|null|undefined} name */
export const slugDeMarca = (name) => (name ? byName.get(name.toLowerCase())?.slug ?? null : null);

// Formas cortas con las que se busca una marca (además del nombre y el slug).
const ALIAS = { m2: 'M2 Machines', inno64: 'Inno Models', inno: 'Inno Models', tarmac: 'Tarmac Works', minigt: 'Mini GT', hotwheels: 'Hot Wheels' };
const formas = [
  ...MARCAS_JUGUETE.flatMap((m) => [[m.name.toLowerCase(), m.name], [m.slug.replace(/-/g, ' '), m.name]]),
  ...Object.entries(ALIAS),
].sort((a, b) => b[0].length - a[0].length);
const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reFormas = formas.map(([f, name]) => [new RegExp(`(^|\\s)${escapa(f).replace(/ /g, '[\\s-]+')}(?=\\s|$)`, 'i'), name]);

/**
 * Si el texto buscado nombra una marca («matchbox mustang»), la marca y el resto del texto; si no, null.
 * La búsqueda la usa como filtro: el nombre de la marca no está en las columnas de texto del catálogo.
 * @param {string|null|undefined} q
 * @returns {{ marca: string, resto: string } | null}
 */
export function marcaEnTexto(q) {
  if (!q) return null;
  for (const [re, name] of reFormas) {
    const m = re.exec(q);
    if (m) return { marca: name, resto: (q.slice(0, m.index) + m[1] + q.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim() };
  }
  return null;
}

/** Nombre de la wiki de la que sale una ficha («Matchbox Wiki»), para la atribución; null si no es una conocida. @param {string|null|undefined} url */
export function wikiDeUrl(url) {
  if (!url) return null;
  let host;
  try { host = new URL(url).host; } catch { return null; }
  const m = MARCAS_JUGUETE.find((x) => x.fuente && new URL(x.fuente).host === host);
  return m ? `${m.name} Wiki` : null;
}

/** Escala normalizada a «1:64» o null. Acepta «1/64», «1:64», «64». @param {unknown} v */
export function escalaValida(v) {
  if (typeof v !== 'string' && typeof v !== 'number') return null;
  const m = /^\s*(?:1\s*[:/]\s*)?(\d{1,3})\s*$/.exec(String(v));
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 5 && n <= 200 ? `1:${n}` : null;
}

/** Escala que aparece en un texto («1/64 model», «1:43 scale») o null. @param {string|null|undefined} text */
export function escalaEnTexto(text) {
  if (!text) return null;
  const m = /\b1\s*[:/]\s*(18|24|32|36|43|50|55|60|64|76|87|100)\b/.exec(text);
  return m ? `1:${m[1]}` : null;
}
