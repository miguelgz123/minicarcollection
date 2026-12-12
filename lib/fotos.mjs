// Fotos del catálogo: varias por modelo (tabla car_photos, migración 11 de lib/dbcore.mjs).
// La rellena scripts/fotos-catalogo.mjs desde las wikis (solo enlaces; hoja de ruta §9). Aquí está la lógica que
// comparten el script, la web y las pruebas (pruebas/auto/fotos.test.mjs): clasificar, filtrar y elegir la principal.
//
// Clasificador blíster/suelto, en este orden (gana la primera regla que decide):
//   1. Señales de «otro» en el nombre del archivo, el pie o la cabecera de la columna: trasera del cartón, base o
//      parte de abajo, logotipo, boceto, captura de juego, prototipo, coche real, paquete de varios coches.
//   2. Cabecera de la columna de la tabla de versiones: «Photo Loose / Model / Car» → suelto;
//      «Photo Carded / Card / Boxed / Package / Blister» → blíster; «Photo Set» → otro.
//   3. Palabras en el nombre del archivo o en el pie: carded, card, blister, package, boxed, MOC… → blíster;
//      loose, unboxed, out of package… → suelto. Si salen las dos, «otro» (no se sabe cuál es).
//   4. Proporción de la imagen (si la marca lo admite): vertical (alto ≥ 1,2 × ancho) → blíster, porque los cartones
//      son verticales; apaisada (ancho ≥ 1,15 × alto) → suelto. Casi cuadrada → otro (sin decidir).
// La regla 4 es la más floja: una foto vertical de un coche suelto (hecha con el móvil) sale como blíster. Por eso
// se apunta en `why` qué regla decidió y la web puede preferir las decididas por texto.

/** @typedef {'blister'|'suelto'|'otro'} TipoFoto */
/** @typedef {{ file?: string|null, caption?: string|null, label?: string|null, width?: number|null, height?: number|null, mime?: string|null }} Pista */

const norm = (s) => String(s || '')
  .replace(/\.(jpe?g|png|gif|webp|bmp|svg)$/i, '')
  .replace(/([a-z])([A-Z])/g, '$1 $2')
  .replace(/[_.\-–—()[\]{}|,;:/\\]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

// 1. Otro: no es una foto del coche entero ni de su blíster delantero.
const OTRO = [
  [/\b(card ?back|back ?card|back of (the )?(card|package|packaging|box|blister)|reverse of (the )?card|card reverse|blister back)\b/, 'trasera del cartón'],
  [/^(card )?back( view| side)?$|\bback (view|side)\b|\brear (view|side)\b/, 'vista trasera'],
  [/\b(base|bottom|underside|baseplate|chassis view)\b/, 'base o parte de abajo'],
  [/\b(overview|logo|icon|banner|sketch|drawing|blueprint|screenshot|in game|ingame|game|prototype|proto|pre ?production|real (car|life|world|vehicle)|advert|advertisement|catalog|catalogue|flyer|poster|comparison|compare|lineup|line up|collage)\b/, 'no es el coche de serie'],
  [/\b(\d+ ?pack|five ?pack|multi ?pack|gift ?pack|2 ?pack|3 ?pack|5 ?pack|10 ?pack|9 ?pack|set|playset|track set|bundle|box set)\b/, 'paquete de varios'],
];
// 2. Cabeceras de columna.
const COL_SUELTO = /\b(loose|model|car|vehicle|unboxed|out of package)\b/;
const COL_BLISTER = /\b(carded|card|blister|boxed|box|package|packaged|packaging|pack|moc)\b/;
const COL_OTRO = /\b(set|base|back|real)\b/;
// 3. Palabras.
const BLISTER = /\b(carded|card|cards|blister|blistered|blisterpack|package|packages|packaged|packaging|pkg|boxed|box|moc|mip|nib|nip|sealed|on card|in package|in pack|in box|short card|long card|longcard|shortcard)\b/;
// Lo mismo pegado al final del nombre del archivo («Toyotavoxybox.jpg», «bonecarded.jpg»).
const PEGADO = /(carded|blister|package|packaged|pkg|boxed|box|moc)\d*$/;
const NO_PEGADO = /(match|toy|sand|juke|gear|jack|tool|ice|mail|lunch|lock|x|fire|music|post|soap|hot|chatter|beat)box\d*$/;
const SUELTO = /\b(loose|unboxed|unpackaged|out of (the )?(box|package|pack|blister|card)|oob|opened)\b/;
// Frases con esas palabras que no hablan del envase (series y nombres).
const FALSOS = /\b(back to the future|box truck|box van|boxer|box ?car|card(-| )?ville|cardinal|packard|packer|backdraft|back ?burner|wild card|race card|base ?jumper|sand ?box|toy ?box|game ?over|gamer|bottoms? up|match ?box|real riders?)\b/g;

/**
 * Tipo de una foto. `reglas.proporcion` (por defecto true) activa la regla 4: las marcas cuyo envase es una caja
 * apaisada (Tomica) la apagan, porque ahí vertical/apaisada no dice nada.
 * @param {Pista} p
 * `reglas.cajaCerrada` (Tomica): su envase es una caja de cartón cerrada que no deja ver el coche; como Miguel pidió
 * que un envase que tapa el coche no valga, esas fotos salen como «otro».
 * @param {{ proporcion?: boolean, cajaCerrada?: boolean }} [reglas]
 * @returns {{ kind: TipoFoto, why: string }}
 */
export function clasificar(p, reglas = {}) {
  const proporcion = reglas.proporcion !== false;
  const texto = (s) => norm(s).replace(FALSOS, ' ');
  const nombre = texto(p.file), pie = texto(p.caption), col = texto(p.label);
  for (const [re, why] of OTRO) {
    // «Base» y «set» solo cuentan en el nombre o el pie: como cabecera de columna son otra cosa («Base Color»…).
    if (re.test(nombre) || re.test(pie)) return { kind: 'otro', why };
  }
  if (col) {
    if (COL_OTRO.test(col) && !COL_BLISTER.test(col) && !COL_SUELTO.test(col)) return { kind: 'otro', why: 'columna: ' + col };
    const s = COL_SUELTO.test(col), b = COL_BLISTER.test(col);
    if (s && !b) return { kind: 'suelto', why: 'columna: ' + col };
    if (b && !s) return { kind: 'blister', why: 'columna: ' + col };
  }
  const pegado = String(p.file || '').replace(/\.[a-z0-9]+$/i, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const s = SUELTO.test(nombre) || SUELTO.test(pie);
  // «Out of the package» o «unboxed» llevan dentro una palabra de envase: se quitan antes de buscar el blíster.
  const sinSuelto = (x) => x.replace(new RegExp(SUELTO.source, 'g'), ' ');
  const b = BLISTER.test(sinSuelto(nombre)) || BLISTER.test(sinSuelto(pie)) || (!s && PEGADO.test(pegado) && !NO_PEGADO.test(pegado));
  if (b && !s && reglas.cajaCerrada) return { kind: 'otro', why: 'caja cerrada: no se ve el coche' };
  if (b && s) return { kind: 'otro', why: 'el texto dice blíster y suelto' };
  if (b) return { kind: 'blister', why: 'texto: ' + (BLISTER.exec(pie) || BLISTER.exec(nombre) || PEGADO.exec(pegado) || [''])[0] };
  if (s) return { kind: 'suelto', why: 'texto: ' + (SUELTO.exec(pie) || SUELTO.exec(nombre) || [''])[0] };
  const w = Number(p.width) || 0, h = Number(p.height) || 0;
  if (!w || !h) return { kind: 'otro', why: 'sin medidas' };
  if (!proporcion) return { kind: 'otro', why: 'sin pistas (proporción no aplicable en esta marca)' };
  if (h >= 1.2 * w) return { kind: 'blister', why: 'proporción vertical' };
  if (w >= 1.15 * h) return { kind: 'suelto', why: 'proporción apaisada' };
  return { kind: 'otro', why: 'casi cuadrada, sin pistas' };
}

/** ¿Lo decidió el texto (más fiable) o solo la proporción? */
export const porTexto = (why) => !!why && !/^proporción|^casi cuadrada|^sin /.test(why);

// Filtro de calidad. Solo mira lo que se sabe sin descargar la imagen.
const MARCADOR = /(image ?not ?available|no ?image|noimage|no ?photo|photo ?needed|placeholder|coming ?soon|^ina$|wiki ?logo|^logo|logo$|\bicon\b|favicon|banner|spacer|blank)/;
export const MIN = {
  lado: 200, // lado corto mínimo
  largo: 280, // lado largo mínimo
  blisterAncho: 240, // un blíster más pequeño no se lee
  blisterAlto: 320,
  proporcionMax: 2.6, // más de 2,6 : 1 en cualquier sentido es una tira, un collage o un banner
};
const FORMATOS = /^image\/(jpeg|png|webp)$/;

/**
 * ¿Sirve la foto para enseñarla? Devuelve el motivo si no.
 * No sabe ver: si está desenfocada, sucia, con reflejos, con el blíster tapado por una pegatina o una mano, con mucho
 * fondo, con marca de agua, o si el coche no es el de la ficha.
 * @param {Pista & { kind: TipoFoto }} p
 * @returns {{ ok: boolean, why: string|null }}
 */
export function calidad(p) {
  const nombre = norm(p.file);
  if (MARCADOR.test(nombre)) return { ok: false, why: 'imagen genérica (sin foto, logotipo, icono)' };
  if (p.mime && !FORMATOS.test(p.mime)) return { ok: false, why: 'formato ' + p.mime };
  const w = Number(p.width) || 0, h = Number(p.height) || 0;
  if (!w || !h) return { ok: false, why: 'sin medidas' };
  if (Math.min(w, h) < MIN.lado || Math.max(w, h) < MIN.largo) return { ok: false, why: `pequeña (${w}×${h})` };
  const r = Math.max(w / h, h / w);
  if (r > MIN.proporcionMax) return { ok: false, why: `proporción rara (${w}×${h})` };
  if (p.kind === 'blister' && (w < MIN.blisterAncho || h < MIN.blisterAlto) && w < h) return { ok: false, why: `blíster pequeño (${w}×${h})` };
  return { ok: true, why: null };
}

/**
 * Ordena las fotos de un modelo: primero blíster que pasa el filtro, luego suelta que pasa, luego otras que pasan
 * y al final las que no pasan. Dentro de cada grupo, las decididas por texto antes que por proporción, y las más grandes
 * antes. La primera (ord 0) es la principal solo si es blíster o suelta y pasa el filtro.
 * @template {{ kind: TipoFoto, ok: boolean|number, why?: string|null, width?: number|null, height?: number|null }} T
 * @param {T[]} fotos
 * @returns {T[]}
 */
export function ordenar(fotos) {
  const grupo = (f) => (!f.ok ? 9 : f.kind === 'blister' ? 0 : f.kind === 'suelto' ? 1 : 2);
  const area = (f) => (Number(f.width) || 0) * (Number(f.height) || 0);
  return [...fotos].sort((a, b) => grupo(a) - grupo(b) || +!porTexto(a.why) - +!porTexto(b.why) || area(b) - area(a));
}

/** La principal de una lista ya ordenada, o null (entonces se queda la imagen de siempre). */
export function principal(ordenadas) {
  const f = ordenadas[0];
  return f && f.ok && (f.kind === 'blister' || f.kind === 'suelto') ? f : null;
}

/** Nombre de archivo de una URL de imagen de Fandom (…/images/a/ab/Nombre.jpg/revision/latest?cb=…). */
export function archivoDeUrl(url) {
  const m = /\/images\/[0-9a-f]\/[0-9a-f]{2}\/([^/?#]+)/i.exec(String(url || ''));
  if (!m) return null;
  let n = m[1];
  try { n = decodeURIComponent(n); } catch { /* se queda como está */ }
  n = n.replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
  return n ? n[0].toUpperCase() + n.slice(1) : null;
}

/**
 * @typedef {{ url: string, kind: TipoFoto, source: string, page_url: string|null, author: string|null,
 *   licence: string|null, width: number|null, height: number|null }} FotoFicha
 */

/**
 * Fotos que enseña la ficha: como mucho una en blíster y una suelta (las primeras de cada tipo que pasan el filtro),
 * con la principal delante. Sin filas en car_photos (o si la tabla aún no existe), la imagen de siempre.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{ id: string, image_url: string|null, source_url?: string|null }} car
 * @returns {FotoFicha[]}
 */
export function fotosFicha(db, car) {
  /** @type {FotoFicha[]} */
  let filas = [];
  try {
    filas = /** @type {any[]} */ (db.prepare(
      `SELECT url, kind, source, page_url, author, licence, width, height FROM car_photos
       WHERE car_id = ? AND ok = 1 AND kind IN ('blister', 'suelto') ORDER BY ord`,
    ).all(car.id));
  } catch { filas = []; }
  const una = [];
  for (const k of ['blister', 'suelto']) { const f = filas.find((x) => x.kind === k); if (f) una.push(f); }
  // La principal (image_url) va delante; si la principal no está entre ellas, se respeta el orden de la tabla.
  una.sort((a, b) => +(b.url === car.image_url) - +(a.url === car.image_url));
  if (una.length) return una;
  if (!car.image_url) return [];
  return [{ url: car.image_url, kind: 'otro', source: '', page_url: null, author: null, licence: null, width: null, height: null }];
}
