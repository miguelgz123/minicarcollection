// Fuentes del catálogo por marca (fabricante del juguete). Solo entran wikis cuyo api.php respondió y cuya licencia
// declarada (siteinfo > rightsinfo) permite reutilizar el texto con atribución: todas son Fandom, CC BY-SA 3.0
// (https://community.fandom.com/wiki/Help:Licensing, consultado el 2026-12-09). Las imágenes no entran en esa licencia:
// se enlazan, no se guardan (CLAUDE.md, regla 7). Sondeo completo: trabajo/marcas/sondeo-2026-12-09.ndjson.
//
// modo 'tablas': páginas con {{Casting}} y tabla de versiones, como Hot Wheels (scripts/catalog/scrape.mjs).
// modo 'fichas': una página por producto (scripts/catalog/scrape-fichas.mjs).
// escala: solo se fija cuando la línea entera es de esa escala por definición del fabricante; si no, sale del texto.

export const LICENCIA_FANDOM = 'CC BY-SA 3.0';

/**
 * @typedef {{ marca: string, host: string, modo: 'tablas'|'fichas', minYear: number, escala?: string|null,
 *   headers?: [RegExp, string][], ref?: RegExp, refEscala?: [RegExp, string][], ficha?: (title: string, text: string) => boolean }} Perfil
 * @type {Record<string, Perfil>}
 */
export const MARCAS = {
  matchbox: { marca: 'Matchbox', host: 'matchbox.fandom.com', modo: 'tablas', minYear: 1953 },
  maisto: { marca: 'Maisto', host: 'maisto.fandom.com', modo: 'tablas', minYear: 1980, headers: [[/^card ?#$/, 'collectorNumber']] },
  inno64: { marca: 'Inno Models', host: 'inno64.fandom.com', modo: 'tablas', minYear: 2010, escala: '1:64', headers: [[/^(date|release date)$/, 'year'], [/^description$/, 'tampo']] },
  majorette: { marca: 'Majorette', host: 'majorette-cars.fandom.com', modo: 'tablas', minYear: 1961, headers: [[/^model no\.?$/, 'toyNumber'], [/^model name$/, 'name'], [/^manufactured$/, 'country']] },
  minigt: {
    marca: 'Mini GT', host: 'minigt.fandom.com', modo: 'tablas', minYear: 2018, escala: '1:64',
    headers: [[/^code$/, 'toyNumber'], [/^lhd\/rhd$/, 'notes']],
  },
  tarmac: {
    marca: 'Tarmac Works', host: 'tarmacworks.fandom.com', modo: 'fichas', minYear: 2014,
    ref: /^(T\d{2}[A-Z]*-[A-Z0-9-]+|TG-\d+)$/i,
    refEscala: [[/^T64/i, '1:64'], [/^T43/i, '1:43'], [/^T18/i, '1:18']],
  },
  m2: {
    marca: 'M2 Machines', host: 'm2machines.fandom.com', modo: 'fichas', minYear: 2000,
    ref: /^\d{5}-[A-Z0-9]+$/i,
  },
  tomica: {
    marca: 'Tomica', host: 'tomica.fandom.com', modo: 'fichas', minYear: 1970,
    // Fichas de producto: llevan la categoría «<año> Tomica» o el texto «is a toy released».
    ficha: (title, text) => /\[\[Category:\s*(19|20)\d\d Tomica\s*\]\]/i.test(text) || /\bis a (toy|model) released\b/i.test(text),
  },
};
