// Código del cartón (toy number) a partir del texto que lee el móvil. Sin dependencias: lo usan el teléfono
// (para montar la búsqueda sin enviar la foto), el servidor y las pruebas.
//
// - Formatos del catálogo: «HKC43» (3 letras y 2 cifras, desde 2015 aprox.) y «L2593» (1 letra y 4 cifras, antes).
// - El sufijo del lote no es del coche: «HYY03-N521» → HYY03.
// - En las cajas Silver Series el código de delante es el del surtido (JDY87, HRT81), no el del coche: no está en el
//   catálogo y se descarta al buscar. El del coche va detrás.

/** Marca que la app añade a su User-Agent (capacitor.config.ts). La web la usa para saber que está dentro de la app. */
export const APP_UA = 'MiniCarCollectionApp';
/** Marca de que esa compilación lleva Firebase (avisos): sin ella, pedir avisos cerraría la app en Android. */
export const PUSH_UA = 'G164Push';
/** @param {string | null | undefined} ua */
export const isAppUA = (ua) => !!ua && ua.includes(APP_UA);

// Confusiones típicas del lector: en la parte de letras, cifras que parecen letras, y al revés.
const AS_LETTER = { 0: 'O', 1: 'I', 2: 'Z', 5: 'S', 8: 'B' };
const AS_DIGIT = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', B: '8' };
const fix = (s, map) => [...s].map((ch) => map[ch] ?? ch).join('');

/**
 * Un código escrito o leído, normalizado: mayúsculas, sin el sufijo del lote y sin espacios ni guiones.
 * @param {string | null | undefined} s
 */
export function cleanCode(s) {
  const head = String(s ?? '').toUpperCase().trim().split(/[-–]/)[0];
  return head.replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

/**
 * Varios códigos separados por comas o espacios («HYY03-N521, JDY87») → lista limpia, sin repetir, hasta 4.
 * @param {string | null | undefined} s
 */
export function codesOf(s) {
  const out = [];
  for (const part of String(s ?? '').split(/[,;\s]+/)) {
    const c = cleanCode(part);
    if (c.length >= 4 && !out.includes(c)) out.push(c);
  }
  return out.slice(0, 4);
}

/**
 * Condición SQL: «alguno de estos códigos está en la columna del catálogo `col` (toy_number)». Hay coches con dos
 * códigos en esa columna («JBJ76 JDR18», «G7187, G7189», «7218 / 9202», «HFV88 HGN22 HNB58»): se separa por espacio,
 * coma, punto y coma, «&», «/» y paréntesis, y cada código se compara por separado. Un código con guion
 * («PMZ-001») vale tal cual o sin guion; con sufijo de lote («HYY03-N521») vale el de delante.
 * Los códigos deben venir ya limpios (solo A-Z y 0-9: cleanCode / codesOf).
 * @param {string} col nombre de la columna, con su alias si hace falta (c.toy_number)
 * @param {string[]} codes
 * @returns {{ sql: string, params: string[] }}
 */
export function toyCodeMatch(col, codes) {
  const flat = `(' ' || replace(replace(replace(replace(replace(replace(${col}, ',', ' '), ';', ' '), '&', ' '), '/', ' '), '(', ' '), ')', ' ') || ' ')`;
  const one = `(replace(${flat}, '-', '') LIKE ? OR ${flat} LIKE ?)`;
  const ok = codes.filter((c) => /^[A-Z0-9]+$/.test(c));
  if (!ok.length) return { sql: '0', params: [] };
  return { sql: `(${ok.map(() => one).join(' OR ')})`, params: ok.flatMap((c) => [`% ${c} %`, `% ${c}-%`]) };
}

/**
 * Códigos candidatos en el texto leído del cartón, en el orden en que aparecen. No sabe cuál es el del coche:
 * eso lo decide el catálogo (los del surtido no están). Máximo 6.
 * @param {string | null | undefined} text
 * @returns {string[]}
 */
export function codesFromText(text) {
  const src = String(text ?? '').toUpperCase().replace(/[‐-―]/g, '-');
  const out = [];
  const add = (c) => { if (!out.includes(c)) out.push(c); };
  // Palabras de 5 caracteres que no vienen detrás de un guion (eso sería el lote) ni pegadas a otras letras o cifras.
  for (const m of src.matchAll(/(?<![A-Z0-9-])([A-Z0-9]{5})(?![A-Z0-9])/g)) {
    const w = m[1];
    if (!/[0-9]/.test(w)) continue;                                          // palabras sin cifras («SUPER»)
    const a = fix(w.slice(0, 3), AS_LETTER) + fix(w.slice(3), AS_DIGIT);   // HKC43
    const b = fix(w.slice(0, 1), AS_LETTER) + fix(w.slice(1), AS_DIGIT);   // L2593
    const okA = /^[A-Z]{3}[0-9]{2}$/.test(a) && /[A-Z].*[A-Z]/.test(w.slice(0, 3));   // al menos 2 letras de verdad
    const okB = /^[A-Z][0-9]{4}$/.test(b) && /^[A-Z]/.test(w) && /[0-9]{2}/.test(w) && !/^C(19|20)[0-9]{2}$/.test(b);   // «©2024» leído como C2024
    // Si valen las dos lecturas, gana la que cambia menos letras de lo leído.
    const diff = (x) => [...x].filter((ch, i) => ch !== w[i]).length;
    if (okA && (!okB || diff(a) <= diff(b))) add(a);
    else if (okB) add(b);
  }
  return out.slice(0, 6);
}
