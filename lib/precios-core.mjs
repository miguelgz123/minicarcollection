// Precios de mercado: mínimo, mediana y máximo de un modelo, con su origen. Sin dependencias de Next: lo usan
// lib/precios.ts (páginas) y las pruebas.
//
// Dos fuentes, que nunca se mezclan en una misma cifra (decisión de diseño: así cada cifra dice de dónde sale y el
// §9.5 del contrato de eBay prohíbe usar su contenido «alone or in combination with third-party information» para
// sugerir o modelar precios de artículos listados en eBay):
//   - «ebay»: precio PEDIDO en anuncios activos de eBay (Browse API). No es precio de venta. Solo se calcula y se
//     enseña con PRECIOS_EBAY_AGREGADOS=1, que no se enciende hasta tener el permiso escrito de eBay (§8.1.4, §8.1.4.1).
//   - «propio»: precio público de los anuncios de Mini Car Collection (vendidos en el último año y activos), una
//     muestra por vendedor. Nunca el precio de un trato (deals.price), que es privado.
// El modelo de lib/pricing.mjs es de demostración y no entra aquí salvo que se pida a propósito (origen «demo»).

/** Muestras válidas que hacen falta para dar una cifra. Por debajo: «sin datos suficientes». */
export const MIN_MUESTRAS = 5;
/**
 * Fuente propia: con menos muestras que esto se publican solo la mediana y el número de muestras; mínimo y máximo
 * serían el precio de un vendedor concreto.
 */
export const MIN_MUESTRAS_PROPIO_RANGO = 10;
/** Horas que vale un dato de eBay. El contrato exige que no tenga más de 6 h (§8.1.3). */
export const CADUCIDAD_H = 6;
/** Minutos que se recuerda un fallo (eBay caído, sin tasas) para no repetir la llamada en cada visita. */
export const FALLO_MIN = 15;
/** Usuarios que crea scripts/seed-demo.mjs. Lo que venga de ellos es de ejemplo, no un precio real. */
export const USUARIOS_DE_EJEMPLO = ['demo', 'redline_rafa', 'sth_hunter', 'garaje_lola', 'jdm_iker', 'vintage_paco'];
/** Tope diario de búsquedas en la Browse API si no se configura otro. El keyset gratuito da 5.000/día. */
export const TOPE_DIA_DEFECTO = 500;
/** Días hacia atrás que cuentan las ventas propias. */
export const DIAS_VENTAS = 365;

/** @typedef {'ebay' | 'propio' | 'demo' | 'sin_datos'} Origen */
/** @typedef {'pocas_muestras' | 'apagado' | 'sin_fuente' | 'tope' | 'error'} Motivo */
/**
 * @typedef {{
 *   origen: Origen, min: number | null, mediana: number | null, max: number | null, muestras: number,
 *   moneda: 'EUR', fecha: string | null, fuente: string | null, enlace: string | null,
 *   motivo?: Motivo, datosDeEjemplo?: boolean
 * }} Precio
 */
/**
 * @typedef {{ id: string, name: string, year?: number | null, color?: string | null, toy_number?: string | null,
 *   est_price?: number | null }} Modelo
 */
/**
 * Anuncio ya reducido a lo que hace falta (lo que devuelve lib/ebay-api.mjs). No se guarda nunca.
 * @typedef {{ titulo: string, valor: number, moneda: string, condicionId?: string | null,
 *   opciones?: string[], grupo?: string | null }} Anuncio
 */

export const FUENTE_EBAY = 'eBay · anuncios activos (Browse API)';
export const FUENTE_PROPIA = 'Mini Car Collection';

// ---------- texto ----------

/** Minúsculas, sin acentos y solo letras y números separados por un espacio. @param {string | null | undefined} s */
export const norm = (s) => ` ${String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  .replace(/['’`´]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()} `;

const has = (/** @type {string} */ hay, /** @type {string} */ word) => hay.includes(` ${word} `);

// Lotes, piezas, reproducciones, custom y estados que no son el coche entero. En inglés y en español: el mercado
// por defecto es ebay.es, pero muchos vendedores escriben en inglés.
const EXCLUIR = [
  /\b(lot|lots|lote|lotes|bundle|joblot|job lot|bulk|set of|juego de|coleccion de|collection of|multipack|multi pack)\b/,
  // «x5», «5x», «x 10», «5 pack», «10 cars», «3 piezas». Solo de 2 a 99: un año («2024 cars») no es un lote.
  /\b([2-9]|[1-9]\d)\s?x\b|\bx\s?([2-9]|[1-9]\d)\b/,
  /\b([2-9]|[1-9]\d)\s?(pack|pk|cars|coches|autos|pcs|pieces|piezas|unidades|uds)\b/,
  /\b(parts|spares|spare|for parts|repuesto|repuestos|recambio|recambios|despiece|piezas sueltas)\b/,
  /\b(wheels only|tires only|body only|base only|chassis only|solo carroceria|solo base|solo ruedas)\b/,
  /\b(replica of|reproduction|repro|reproduccion|reproducciones|fake|falso|bootleg|knock off|knockoff)\b/,
  /\b(custom|customs|customized|customised|personalizado|personalizada|modificado|modified|restored|restaurado|restauracion|repaint|repainted|repintado|3d print|3d printed|impreso 3d)\b/,
  /\b(damaged|broken|roto|rota|danado|danada|defectuoso|for repair|para reparar|missing)\b/,
  /\b(empty box|caja vacia|card only|blister only|solo blister|solo carton|solo caja|box only|case only|display case|vitrina|sticker|stickers|decal|decals|pegatina|pegatinas)\b/,
  // Variantes que valen mucho más que el modelo normal: no son muestra de él.
  /\b(super treasure hunt|super treasure hunts|treasure hunt|treasure hunts|sth|chase|chases|error|errors|error car|misprint|zamac|mystery)\b/,
];
/** Condición de eBay «Para piezas o no funciona». */
const COND_PIEZAS = '7000';

/**
 * ¿El título trae alguna palabra de EXCLUIR que no forme parte del nombre del modelo? Así «Custom '53 Cadillac» o un
 * modelo que se llame «Zamac …» no se descartan por su propio nombre, pero un «custom repaint» sí.
 * @param {string} t título ya normalizado @param {string} nombre nombre del modelo ya normalizado
 */
function excluido(t, nombre) {
  for (const re of EXCLUIR) {
    for (const m of t.matchAll(new RegExp(re.source, 'g'))) {
      if (!has(nombre, m[0].trim())) return true;
    }
  }
  return false;
}

/**
 * Por qué se descarta un anuncio, o null si vale. Con el modelo, las palabras de su nombre no descartan.
 * @param {Anuncio} a @param {Pick<Modelo, 'name'> | null} [m]
 */
export function descarte(a, m = null) {
  const t = norm(a.titulo);
  if (a.condicionId === COND_PIEZAS) return 'piezas';
  if (a.grupo) return 'variantes';                     // un anuncio con varios artículos y precios
  // Puja, no precio pedido: también si además trae «Cómpralo ya» (el precio que da la API es la puja actual).
  if (a.opciones && a.opciones.length && (a.opciones.includes('AUCTION') || !a.opciones.includes('FIXED_PRICE'))) return 'subasta';
  if (!(a.valor > 0) || !Number.isFinite(a.valor)) return 'sin_precio';
  if (excluido(t, norm(m?.name))) return 'excluido';
  return null;
}

// Colores básicos con sus palabras en inglés y español. El catálogo escribe «Metalflake Dark Blue»: vale «blue» o «azul».
const COLORES = [
  ['red', 'rojo', 'roja'], ['blue', 'azul'], ['green', 'verde'], ['yellow', 'amarillo', 'amarilla'], ['orange', 'naranja'],
  ['black', 'negro', 'negra'], ['white', 'blanco', 'blanca'], ['silver', 'plata', 'plateado', 'plateada'], ['gold', 'oro', 'dorado', 'dorada'],
  ['purple', 'morado', 'morada', 'violeta'], ['pink', 'rosa'], ['gray', 'grey', 'gris'], ['brown', 'marron'], ['tan', 'beige'],
  ['turquoise', 'turquesa'], ['magenta'], ['bronze', 'bronce'], ['copper', 'cobre'],
];
/** Palabras de color aceptables para el color del modelo; null si no se reconoce ninguno (entonces no se exige). @param {string | null | undefined} color */
function coloresDe(color) {
  const c = norm(color);
  const out = COLORES.filter((g) => g.some((w) => has(c, w))).flat();
  return out.length ? out : null;
}

const VACIAS = new Set(['the', 'de', 'la', 'el', 'los', 'las', 'and', 'y', 'of', 'a', 'an', 'hw']);
/** Referencias tipo Mattel (tres letras y dos cifras: HKG99). Si el título trae otra distinta, es otro modelo. */
const REF = /^[a-z]{3}\d{2}$/;

/**
 * ¿Este anuncio es este modelo de esta marca? Primero por referencia del fabricante; si el modelo no la tiene o el
 * título no la trae, por nombre + año + color. La marca va siempre como parámetro (no se supone «Hot Wheels»).
 * @param {string} titulo @param {Modelo} m @param {string} marca
 */
export function empareja(titulo, m, marca) {
  const t = norm(titulo);
  const mk = norm(marca).trim();
  if (!mk) return false;
  if (!has(t, mk) && !has(t, mk.replaceAll(' ', ''))) return false;    // «hot wheels» o «hotwheels»
  const ref = norm(m.toy_number).trim().replaceAll(' ', '');
  const tPegado = t.replaceAll(' ', '');
  if (ref && ref.length >= 4 && tPegado.includes(ref)) return true;
  // Trae otra referencia del mismo formato: es otra versión.
  if (ref && REF.test(ref) && t.trim().split(' ').some((w) => REF.test(w) && w !== ref)) return false;
  const palabras = norm(m.name).trim().split(' ').filter((w) => w && !VACIAS.has(w) && !has(` ${mk} `, w));
  // «'67 Camaro» también vale como «1967 Camaro».
  const esta = (/** @type {string} */ w) => has(t, w) || (/^\d{2}$/.test(w) && (has(t, `19${w}`) || has(t, `20${w}`)));
  if (!palabras.length || !palabras.every(esta)) return false;
  if (m.year && !has(t, String(m.year))) return false;
  const col = coloresDe(m.color);
  if (col && !col.some((w) => has(t, w))) return false;
  return true;
}

// ---------- números ----------

/** Cuantil con interpolación lineal sobre una lista ya ordenada. @param {number[]} s @param {number} q */
export function cuantil(s, q) {
  if (!s.length) return NaN;
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

/**
 * Quita los atípicos: fuera de [Q1 − 1,5·IQR, Q3 + 1,5·IQR]. Con menos de 4 valores no recorta. Con IQR = 0 (muchos
 * vendedores piden lo mismo, 2,99 o 3,99) tampoco: si no, cualquier precio distinto de ese saldría como atípico.
 * @param {number[]} valores
 */
export function sinAtipicos(valores) {
  const s = [...valores].sort((a, b) => a - b);
  if (s.length < 4) return s;
  const q1 = cuantil(s, 0.25), q3 = cuantil(s, 0.75), iqr = q3 - q1;
  if (iqr === 0) return s;
  return s.filter((v) => v >= q1 - 1.5 * iqr && v <= q3 + 1.5 * iqr);
}

const r2 = (/** @type {number} */ n) => Math.round(n * 100) / 100;

/**
 * Mínimo, mediana y máximo tras quitar atípicos, o null si quedan menos de `minimo` muestras.
 * @param {number[]} valores @param {number} [minimo]
 * @returns {{ min: number, mediana: number, max: number, muestras: number } | { min: null, mediana: null, max: null, muestras: number }}
 */
export function resumen(valores, minimo = MIN_MUESTRAS) {
  const s = sinAtipicos(valores.filter((v) => Number.isFinite(v) && v > 0));
  if (s.length < minimo) return { min: null, mediana: null, max: null, muestras: s.length };
  return { min: r2(s[0]), mediana: r2(cuantil(s, 0.5)), max: r2(s[s.length - 1]), muestras: s.length };
}

/**
 * Pasa un importe a euros. `tasas` es como las publica el BCE: unidades de cada moneda por 1 EUR ({ USD: 1.1 }).
 * Moneda sin tasa: null (el anuncio no cuenta; no se adivina el cambio).
 * @param {number} valor @param {string} moneda @param {Record<string, number>} tasas
 */
export function aEur(valor, moneda, tasas) {
  const m = String(moneda || '').toUpperCase();
  if (m === 'EUR') return valor;
  const t = tasas[m];
  return t && t > 0 ? valor / t : null;
}

/**
 * Lee el XML diario de tipos de referencia del BCE (eurofxref-daily.xml) y devuelve { USD: 1.1, GBP: 0.85, … }.
 * @param {string} xml
 */
export function leerTasasBce(xml) {
  /** @type {Record<string, number>} */
  const out = {};
  for (const m of String(xml).matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([\d.]+)['"]/g)) out[m[1]] = Number(m[2]);
  return out;
}

// ---------- cálculo por fuente ----------

/**
 * Precio pedido en anuncios activos de eBay para un modelo. Empareja, descarta, convierte y resume.
 * @param {Anuncio[]} anuncios @param {Modelo} m @param {string} marca @param {Record<string, number>} tasas
 * @returns {{ resumen: ReturnType<typeof resumen>, descartes: Record<string, number> }}
 */
export function calcularEbay(anuncios, m, marca, tasas) {
  /** @type {Record<string, number>} */
  const descartes = {};
  const no = (/** @type {string} */ k) => { descartes[k] = (descartes[k] ?? 0) + 1; };
  /** @type {number[]} */
  const eur = [];
  for (const a of anuncios) {
    const d = descarte(a, m);
    if (d) { no(d); continue; }
    if (!empareja(a.titulo, m, marca)) { no('otro_modelo'); continue; }
    const v = aEur(a.valor, a.moneda, tasas);
    if (v == null) { no('moneda'); continue; }
    eur.push(v);
  }
  return { resumen: resumen(eur), descartes };
}

/** @typedef {import('node:sqlite').DatabaseSync} Db */

/**
 * Precios propios de un modelo, con el precio PÚBLICO de los anuncios: vendidos en el último año y activos. Nunca el
 * precio de un trato (deals.price): puede ser negociado y es privado entre las dos personas.
 * Un vendedor = una muestra en total (su venta más reciente; si no ha vendido, su anuncio activo más barato), para que
 * nadie mueva la cifra con muchos anuncios o muchas ventas. Con 5 a 9 muestras se dan solo la mediana y el número de
 * muestras; mínimo y máximo, desde MIN_MUESTRAS_PROPIO_RANGO. Con `dias` (90 en la ficha) solo cuentan los vendidos
 * en esos días; los activos cuentan siempre, porque su precio se pide hoy.
 * @param {Db} db @param {string} carId @param {{ packaging?: string, dias?: number }} [opts]
 * @returns {Precio}
 */
export function precioPropio(db, carId, opts = {}) {
  const pk = opts.packaging ? ' AND l.packaging = ?' : '';
  const args = opts.packaging ? [carId, opts.packaging] : [carId];
  const filas = /** @type {FilaPropia[]} */ (db.prepare(
    `SELECT l.seller_id s, l.price p, l.status st, CASE WHEN l.status = 'sold' THEN l.sold_at ELSE l.created_at END at, u.username u
     FROM listings l LEFT JOIN users u ON u.id = l.seller_id
     WHERE l.car_id = ?${pk} AND ${ventanaPropia(opts.dias)}`,
  ).all(...args));
  return resumenPropio(filas);
}

/**
 * Qué anuncios cuentan en la fuente propia: los activos (su precio se pide hoy) y los vendidos en los últimos `dias`
 * (DIAS_VENTAS si no se dice). Los retirados no cuentan nunca.
 * @param {number} [dias]
 */
const ventanaPropia = (dias = DIAS_VENTAS) => {
  const d = Math.max(1, Math.min(DIAS_VENTAS, Math.trunc(Number(dias) || DIAS_VENTAS)));
  return `(l.status = 'active' OR (l.status = 'sold' AND l.sold_at >= datetime('now', '-${d} days')))`;
};

/** @typedef {{ s: number, p: number, st: string, at: string | null, u: string | null }} FilaPropia */

/**
 * Resumen de la fuente propia a partir de los anuncios de un coche: un vendedor = una muestra, mínimo y máximo solo
 * desde MIN_MUESTRAS_PROPIO_RANGO, y marca de ejemplo si alguna muestra es de un usuario del seed.
 * @param {FilaPropia[]} filas @returns {Precio}
 */
function resumenPropio(filas) {
  /** @type {Map<number, FilaPropia>} */
  const porVendedor = new Map();
  for (const f of filas) {
    const ya = porVendedor.get(f.s);
    const mejor = !ya
      || (f.st === 'sold' && ya.st !== 'sold')
      || (f.st === 'sold' && ya.st === 'sold' && String(f.at ?? '') > String(ya.at ?? ''))
      || (f.st !== 'sold' && ya.st !== 'sold' && Number(f.p) < Number(ya.p));
    if (mejor) porVendedor.set(f.s, f);
  }
  const elegidas = [...porVendedor.values()];
  const r = resumen(elegidas.map((x) => Number(x.p)));
  // Con pocas muestras, mínimo y máximo serían el precio de una persona concreta: no se publican.
  const rango = r.mediana != null && r.muestras >= MIN_MUESTRAS_PROPIO_RANGO;
  const fecha = elegidas.reduce((a, x) => (x.at && x.at > a ? x.at : a), '') || null;
  // Si alguna muestra es de un usuario del seed, la cifra es de ejemplo (aunque haya también usuarios reales).
  const ejemplo = elegidas.some((x) => x.u != null && USUARIOS_DE_EJEMPLO.includes(x.u));
  return {
    origen: r.mediana == null ? 'sin_datos' : 'propio', ...r, ...(rango ? {} : { min: null, max: null }), moneda: 'EUR',
    fecha: fecha ? `${fecha.replace(' ', 'T')}Z` : null, fuente: FUENTE_PROPIA, enlace: null,
    ...(r.mediana == null ? { motivo: /** @type {Motivo} */ ('pocas_muestras') } : {}),
    ...(ejemplo ? { datosDeEjemplo: true } : {}),
  };
}

/** Trozos de `IN (…)`: SQLite admite muchas variables, pero se va por bloques para no depender del límite. */
const BLOQUE_IN = 500;

/**
 * Precio propio de varios coches con UNA consulta por bloque de 500 (una página entera cabe en una). Mismas reglas que
 * precioPropio, sin filtro de packaging. Devuelve una entrada por cada id pedido.
 * @param {Db} db @param {string[]} carIds @returns {Map<string, Precio>}
 */
export function preciosPropiosLote(db, carIds) {
  const ids = [...new Set(carIds.filter(Boolean))];
  /** @type {Map<string, FilaPropia[]>} */
  const porCoche = new Map(ids.map((id) => [id, []]));
  for (let i = 0; i < ids.length; i += BLOQUE_IN) {
    const trozo = ids.slice(i, i + BLOQUE_IN);
    const filas = /** @type {(FilaPropia & { c: string })[]} */ (db.prepare(
      `SELECT l.car_id c, l.seller_id s, l.price p, l.status st, CASE WHEN l.status = 'sold' THEN l.sold_at ELSE l.created_at END at, u.username u
       FROM listings l LEFT JOIN users u ON u.id = l.seller_id
       WHERE l.car_id IN (${trozo.map(() => '?').join(',')}) AND ${ventanaPropia()}`,
    ).all(...trozo));
    for (const f of filas) porCoche.get(f.c)?.push(f);
  }
  return new Map([...porCoche].map(([id, filas]) => [id, resumenPropio(filas)]));
}

// ---------- caché de eBay y tope diario ----------
// Solo se guarda el resumen (cifras, nº de muestras, fecha y enlace a la búsqueda), nunca los anuncios. status:
//   'ok' / 'pocas'  → resumen completo; vale 6 h (CADUCIDAD_H)
//   'parcial'       → mercado en euros sin tasas del BCE (solo cuentan los anuncios en EUR); vale FALLO_MIN
//   'error'         → la consulta falló; se recuerda FALLO_MIN para no repetirla en cada visita
// Lo caducado no se enseña; limpiarCache borra lo que pasa de 24 h (y todo lo de eBay con el interruptor apagado).

/** @param {Date} d */
const iso = (d) => d.toISOString();
/** @param {Date} d */
const dia = (d) => d.toISOString().slice(0, 10);

/** @typedef {'ok' | 'pocas' | 'parcial' | 'error'} EstadoCache */

/** Milisegundos que vale una fila según su estado. @param {string} status */
const vida = (status) => (status === 'ok' || status === 'pocas' ? CADUCIDAD_H * 3_600_000 : FALLO_MIN * 60_000);

/**
 * Resumen guardado de eBay si sigue valiendo (menos de 6 h; un fallo o un parcial, menos de FALLO_MIN); si no, null.
 * @param {Db} db @param {string} carId @param {string} mercado @param {Date} [ahora]
 * @returns {Precio | null}
 */
export function leerCache(db, carId, mercado, ahora = new Date()) {
  const row = /** @type {FilaCache | undefined} */ (
    db.prepare('SELECT min, median, max, n, url, fetched_at, status FROM price_cache WHERE car_id = ? AND source = ? AND market = ?').get(carId, 'ebay', mercado));
  return deFila(row, ahora);
}

/** @typedef {{ min: number | null, median: number | null, max: number | null, n: number, url: string | null, fetched_at: string, status: string }} FilaCache */

/**
 * Resúmenes de eBay de varios coches, en UNA consulta por bloque de 500 (una página entera cabe en una). Solo lee:
 * nunca llama a eBay. Solo vuelven los coches con un resumen que siga valiendo y tenga mediana (ni fallos ni «pocas»).
 * @param {Db} db @param {string[]} carIds @param {string} mercado @param {Date} [ahora]
 * @returns {Map<string, Precio>}
 */
export function leerCacheLote(db, carIds, mercado, ahora = new Date()) {
  const ids = [...new Set(carIds.filter(Boolean))];
  /** @type {Map<string, Precio>} */
  const out = new Map();
  for (let i = 0; i < ids.length; i += BLOQUE_IN) {
    const trozo = ids.slice(i, i + BLOQUE_IN);
    const filas = /** @type {(FilaCache & { car_id: string })[]} */ (db.prepare(
      `SELECT car_id, min, median, max, n, url, fetched_at, status FROM price_cache
       WHERE source = 'ebay' AND market = ? AND car_id IN (${trozo.map(() => '?').join(',')})`,
    ).all(mercado, ...trozo));
    for (const f of filas) {
      const p = deFila(f, ahora);
      if (p && p.origen === 'ebay') out.set(f.car_id, p);
    }
  }
  return out;
}

/** @param {FilaCache | undefined} row @param {Date} ahora @returns {Precio | null} */
function deFila(row, ahora) {
  if (!row) return null;
  const edad = ahora.getTime() - Date.parse(row.fetched_at);
  if (!(edad < vida(row.status))) return null;              // a las 6 h justas ya no vale (y una fecha rota, tampoco)
  if (row.status === 'error') return sinDatos({ motivo: 'error', fuente: FUENTE_EBAY });
  const ok = row.median != null;
  return {
    origen: ok ? 'ebay' : 'sin_datos', min: row.min, mediana: row.median, max: row.max, muestras: row.n, moneda: 'EUR',
    fecha: row.fetched_at, fuente: FUENTE_EBAY, enlace: row.url, ...(ok ? {} : { motivo: /** @type {Motivo} */ ('pocas_muestras') }),
  };
}

/**
 * Guarda el resumen de eBay de un modelo (o su fallo, con `estado: 'error'`) y borra lo que pase de 24 h.
 * @param {Db} db @param {string} carId @param {string} mercado @param {ReturnType<typeof resumen>} r @param {string | null} url
 * @param {Date} [ahora] @param {{ parcial?: boolean }} [opts]
 */
export function guardarCache(db, carId, mercado, r, url, ahora = new Date(), opts = {}) {
  /** @type {EstadoCache} */
  const status = opts.parcial ? 'parcial' : r.mediana == null ? 'pocas' : 'ok';
  escribirCache(db, carId, mercado, status, r, url, ahora);
}

/** Recuerda que la consulta de este modelo falló (FALLO_MIN minutos). @param {Db} db @param {string} carId @param {string} mercado @param {Date} ahora */
export function guardarFallo(db, carId, mercado, ahora = new Date()) {
  escribirCache(db, carId, mercado, 'error', { min: null, mediana: null, max: null, muestras: 0 }, null, ahora);
}

/** @param {Db} db @param {string} carId @param {string} mercado @param {EstadoCache} status @param {ReturnType<typeof resumen>} r @param {string | null} url @param {Date} ahora */
function escribirCache(db, carId, mercado, status, r, url, ahora) {
  db.prepare(`INSERT INTO price_cache (car_id, source, market, status, min, median, max, n, url, fetched_at)
    VALUES (?, 'ebay', ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (car_id, source, market) DO UPDATE SET status = excluded.status, min = excluded.min, median = excluded.median,
      max = excluded.max, n = excluded.n, url = excluded.url, fetched_at = excluded.fetched_at`)
    .run(carId, mercado, status, r.min, r.mediana, r.max, r.muestras, url, iso(ahora));
  borrarViejas(db, ahora);
}

/** @param {Db} db @param {Date} ahora */
const borrarViejas = (db, ahora) =>
  db.prepare("DELETE FROM price_cache WHERE source = 'ebay' AND fetched_at < ?").run(iso(new Date(ahora.getTime() - 24 * 3_600_000)));

// ---------- histórico de eBay (PRECIOS_EBAY_HISTORICO) ----------
// Riesgo aceptado solo si se enciende el interruptor (D-5003; docs/investigacion-precios-ebay.md §4, opción B). Como
// mucho una foto por coche, mercado y día UTC, con SOLO el resumen (mín., mediana, máx., nº de muestras y fecha),
// nunca anuncios. Se borra a los HISTORICO_DIAS días; con el interruptor apagado no se guarda, no se enseña y se borra.

/** Días que se guarda la foto diaria del resumen de eBay. */
export const HISTORICO_DIAS = 30;
/** Fotos (días distintos) que hacen falta para enseñar el mínimo y el máximo del periodo. Con una sola, ya está el de hoy. */
export const MIN_FOTOS_HISTORICO = 2;

/** Fecha (día UTC) a partir de la cual una foto ya no vale. @param {Date} ahora */
const limiteHistorico = (ahora) => dia(new Date(ahora.getTime() - (HISTORICO_DIAS - 1) * 86_400_000));

/**
 * Guarda la foto del día de un coche: solo si el resumen tiene mediana. Si ya hay una de hoy, la sustituye (sigue
 * habiendo una por día). Borra las que pasan de HISTORICO_DIAS días.
 * @param {Db} db @param {string} carId @param {string} mercado @param {ReturnType<typeof resumen>} r @param {Date} [ahora]
 */
export function guardarFoto(db, carId, mercado, r, ahora = new Date()) {
  if (r.mediana == null || r.min == null || r.max == null) return false;
  db.prepare(`INSERT INTO price_history (car_id, market, day, min, median, max, n, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (car_id, market, day) DO UPDATE SET min = excluded.min, median = excluded.median, max = excluded.max,
      n = excluded.n, fetched_at = excluded.fetched_at`)
    .run(carId, mercado, dia(ahora), r.min, r.mediana, r.max, r.muestras, iso(ahora));
  db.prepare('DELETE FROM price_history WHERE day < ?').run(limiteHistorico(ahora));
  return true;
}

/**
 * Mínimo y máximo de los anuncios activos de eBay en los últimos HISTORICO_DIAS días, de las fotos diarias. null si
 * hay menos de MIN_FOTOS_HISTORICO días con foto. Nunca mezcla con la fuente propia.
 * @param {Db} db @param {string} carId @param {string} mercado @param {Date} [ahora]
 * @returns {{ min: number, max: number, dias: number, desde: string, hasta: string } | null}
 */
export function leerHistorico(db, carId, mercado, ahora = new Date()) {
  const r = /** @type {{ min: number | null, max: number | null, dias: number, desde: string | null, hasta: string | null }} */ (db.prepare(
    `SELECT MIN(min) min, MAX(max) max, COUNT(*) dias, MIN(day) desde, MAX(day) hasta FROM price_history
     WHERE car_id = ? AND market = ? AND day >= ? AND day <= ?`,
  ).get(carId, mercado, limiteHistorico(ahora), dia(ahora)));
  if (!r || r.dias < MIN_FOTOS_HISTORICO || r.min == null || r.max == null || !r.desde || !r.hasta) return null;
  return { min: r.min, max: r.max, dias: r.dias, desde: r.desde, hasta: r.hasta };
}

// ---------- cuándo se refrescó cada coche (dato nuestro, para scripts/refrescar-precios.mjs) ----------

/**
 * Apunta que se acaba de preguntar a eBay por este coche y si hubo mediana ('ok') o no ('pocas'). Los fallos no se
 * apuntan: el coche sigue pendiente.
 * @param {Db} db @param {string} carId @param {string} mercado @param {'ok' | 'pocas'} status @param {Date} [ahora]
 */
export function marcarRefresco(db, carId, mercado, status, ahora = new Date()) {
  db.prepare(`INSERT INTO price_refresh (car_id, market, last_at, status) VALUES (?, ?, ?, ?)
    ON CONFLICT (car_id, market) DO UPDATE SET last_at = excluded.last_at, status = excluded.status`).run(carId, mercado, iso(ahora), status);
}

/** Última limpieza por base, para no escribir en cada visita. @type {WeakMap<Db, { t: number, modo: string }>} */
const ultimaLimpieza = new WeakMap();

/**
 * Borra de la caché lo de eBay que pase de 24 h, sin esperar a que se guarde otro resumen, y del histórico lo que pase
 * de HISTORICO_DIAS días. Con `todo` (interruptor PRECIOS_EBAY_AGREGADOS apagado) borra todo lo de eBay: caché,
 * histórico y registro de refrescos. Sin `historico` (PRECIOS_EBAY_HISTORICO apagado) borra todo el histórico. Como
 * mucho una vez cada FALLO_MIN por base y modo (al apagar un interruptor se borra en la primera visita), salvo `forzar`.
 * @param {Db} db @param {Date} [ahora] @param {{ todo?: boolean, historico?: boolean, forzar?: boolean }} [opts]
 */
export function limpiarCache(db, ahora = new Date(), opts = {}) {
  const todo = !!opts.todo;
  const historico = !todo && !!opts.historico;
  const modo = `${todo}|${historico}`;
  const antes = ultimaLimpieza.get(db);
  if (!opts.forzar && antes && antes.modo === modo && Math.abs(ahora.getTime() - antes.t) < FALLO_MIN * 60_000) return;
  ultimaLimpieza.set(db, { t: ahora.getTime(), modo });
  if (todo) {
    db.prepare("DELETE FROM price_cache WHERE source = 'ebay'").run();
    db.prepare('DELETE FROM price_refresh').run();
  } else borrarViejas(db, ahora);
  if (historico) db.prepare('DELETE FROM price_history WHERE day < ?').run(limiteHistorico(ahora));
  else db.prepare('DELETE FROM price_history').run();
}

/**
 * Apunta una llamada a la API si queda cupo hoy (día UTC). Devuelve false, sin apuntar nada, si se ha llegado al tope.
 * @param {Db} db @param {string} api @param {number} tope @param {Date} [ahora]
 */
export function reservarLlamada(db, api, tope, ahora = new Date()) {
  const d = dia(ahora);
  db.exec('BEGIN IMMEDIATE');
  try {
    const n = Number(/** @type {{ n: number } | undefined} */ (db.prepare('SELECT n FROM price_calls WHERE api = ? AND day = ?').get(api, d))?.n ?? 0);
    if (n >= tope) { db.exec('COMMIT'); return false; }
    db.prepare('INSERT INTO price_calls (api, day, n) VALUES (?, ?, 1) ON CONFLICT (api, day) DO UPDATE SET n = n + 1').run(api, d);
    db.exec('COMMIT');
    return true;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

/** Llamadas hechas hoy a una API. @param {Db} db @param {string} api @param {Date} [ahora] */
export const llamadasHoy = (db, api, ahora = new Date()) =>
  Number(/** @type {{ n: number } | undefined} */ (db.prepare('SELECT n FROM price_calls WHERE api = ? AND day = ?').get(api, dia(ahora)))?.n ?? 0);

/** Tasas del BCE guardadas para hoy, o null. @param {Db} db @param {Date} [ahora] @returns {Record<string, number> | null} */
export function leerTasas(db, ahora = new Date()) {
  const row = /** @type {{ rates: string } | undefined} */ (db.prepare('SELECT rates FROM fx_rates WHERE day = ?').get(dia(ahora)));
  return row ? JSON.parse(row.rates) : null;
}
/** @param {Db} db @param {Record<string, number>} tasas @param {Date} [ahora] */
export function guardarTasas(db, tasas, ahora = new Date()) {
  db.prepare('INSERT INTO fx_rates (day, rates, fetched_at) VALUES (?, ?, ?) ON CONFLICT (day) DO UPDATE SET rates = excluded.rates, fetched_at = excluded.fetched_at')
    .run(dia(ahora), JSON.stringify(tasas), iso(ahora));
}

// ---------- configuración ----------

/**
 * Lo que decide de dónde salen los precios. Se lee del entorno; los valores de las claves nunca salen de aquí.
 * @param {Record<string, string | undefined>} env
 */
export function configPrecios(env) {
  const tope = Number.parseInt(env.PRECIOS_EBAY_TOPE_DIA ?? '', 10);
  const topeDia = Number.isFinite(tope) && tope >= 0 ? Math.min(tope, 4500) : TOPE_DIA_DEFECTO;
  const reserva = /^\d+$/.test(env.PRECIOS_EBAY_RESERVA_FICHAS?.trim() ?? '') ? Number(env.PRECIOS_EBAY_RESERVA_FICHAS) : Number.NaN;
  return {
    /** Interruptor: sin el permiso escrito de eBay se queda apagado y eBay no se consulta ni se enseña agregado. */
    ebayAgregados: env.PRECIOS_EBAY_AGREGADOS === '1',
    hayClaves: !!(env.EBAY_CLIENT_ID?.trim() && env.EBAY_CLIENT_SECRET?.trim()),
    topeDia,
    mercado: /^EBAY_[A-Z]{2}$/.test(env.PRECIOS_EBAY_MERCADO ?? '') ? /** @type {string} */ (env.PRECIOS_EBAY_MERCADO) : 'EBAY_ES',
    /** Foto diaria del resumen de eBay (30 días). Apagado salvo «1» exacto, y solo cuenta con ebayAgregados. */
    ebayHistorico: env.PRECIOS_EBAY_AGREGADOS === '1' && env.PRECIOS_EBAY_HISTORICO === '1',
    /** Llamadas del día que el refresco por lotes deja para las fichas. Por defecto, la mitad del tope. */
    reservaFichas: Number.isFinite(reserva) && reserva >= 0 ? Math.min(reserva, topeDia) : Math.ceil(topeDia / 2),
  };
}

// ---------- la función que usan las páginas ----------

/** @param {Partial<Precio>} p @returns {Precio} */
export const sinDatos =(p = {}) => ({ origen: 'sin_datos', min: null, mediana: null, max: null, muestras: 0, moneda: 'EUR', fecha: null, fuente: null, enlace: null, ...p });

/**
 * @typedef {{
 *   buscar: (q: { marca: string, modelo: Modelo, mercado: string }) => Promise<{ estado: 'ok', anuncios: Anuncio[], enlace: string } | { estado: 'sin_fuente' | 'error' }>,
 *   tasas: () => Promise<Record<string, number> | null>,
 * }} FuenteEbay
 */

/**
 * Precios de un modelo por fuente, sin mezclarlas. eBay solo se consulta con el interruptor encendido y claves; usa
 * la caché de 6 h, la de fallos de FALLO_MIN y el tope diario. eBay nunca lanza: si algo falla, queda «sin_datos»
 * con su motivo. `packaging` solo filtra la fuente propia.
 * @param {{ db: Db, modelo: Modelo, marca: string, env: Record<string, string | undefined>, ebay?: FuenteEbay | null,
 *   packaging?: string, ahora?: Date }} a
 * @returns {Promise<{ ebay: Precio, propio: Precio }>}
 */
export async function precios({ db, modelo, marca, env, ebay = null, packaging, ahora = new Date() }) {
  const propio = precioPropio(db, modelo.id, { packaging });
  return { propio, ebay: await precioEbay({ db, modelo, marca, env, ebay, ahora }) };
}

/** Consultas a eBay en marcha por base y clave `car_id|marca|mercado` (sin packaging: eBay no lo usa). @type {WeakMap<Db, Map<string, Promise<Precio>>>} */
const enCurso = new WeakMap();
/** Hasta cuándo no se vuelven a pedir las tasas tras un fallo, por base. @type {WeakMap<Db, number>} */
const tasasFalloHasta = new WeakMap();

/** Para las pruebas: olvida el fallo de tasas y la última limpieza recordados en memoria. @param {Db} db */
export function olvidarMemoria(db) {
  tasasFalloHasta.delete(db);
  ultimaLimpieza.delete(db);
}

/** Registro de un fallo: solo el nombre del error o el estado HTTP, nunca URL, cabeceras ni claves. @param {string} que */
const avisar = (que) => console.warn(`[precios] ${que}`);

/**
 * Precio de eBay de un modelo. Dos visitas a la vez (aunque pidan distinto packaging) comparten una sola consulta.
 * Nunca lanza.
 * @param {{ db: Db, modelo: Modelo, marca: string, env: Record<string, string | undefined>, ebay?: FuenteEbay | null, ahora?: Date }} a
 * @returns {Promise<Precio>}
 */
export function precioEbay({ db, modelo, marca, env, ebay = null, ahora = new Date() }) {
  const cfg = configPrecios(env);
  try {
    // Lo caducado se borra aunque nadie guarde nada nuevo; con el interruptor apagado, todo lo de eBay.
    limpiarCache(db, ahora, { todo: !cfg.ebayAgregados, historico: cfg.ebayHistorico });
  } catch (e) {
    avisar(`limpieza de caché: ${e instanceof Error ? e.name : 'error'}`);
  }
  if (!cfg.ebayAgregados) return Promise.resolve(sinDatos({ motivo: 'apagado' }));
  if (!cfg.hayClaves || !ebay) return Promise.resolve(sinDatos({ motivo: 'sin_fuente' }));
  let porDb = enCurso.get(db);
  if (!porDb) enCurso.set(db, (porDb = new Map()));
  const key = `${modelo.id}|${marca}|${cfg.mercado}`;
  const ya = porDb.get(key);
  if (ya) return ya;
  const mapa = porDb;
  const p = consultarEbay({ db, modelo, marca, cfg, ebay, ahora }).finally(() => mapa.delete(key));
  mapa.set(key, p);
  return p;
}

/** @param {{ db: Db, modelo: Modelo, marca: string, cfg: ReturnType<typeof configPrecios>, ebay: FuenteEbay, ahora: Date }} a @returns {Promise<Precio>} */
async function consultarEbay({ db, modelo, marca, cfg, ebay, ahora }) {
  const fallo = () => sinDatos({ motivo: 'error', fuente: FUENTE_EBAY });
  try {
    const hit = leerCache(db, modelo.id, cfg.mercado, ahora);
    if (hit) return hit;
    // Sin cupo hoy no se pide nada (ni las tasas).
    if (llamadasHoy(db, 'ebay_browse', ahora) >= cfg.topeDia) return sinDatos({ motivo: 'tope', fuente: FUENTE_EBAY });
    // Tasas del BCE para los anuncios en otra moneda. En un mercado en euros, si no hay tasas solo cuentan los
    // anuncios en EUR (y el resultado se guarda poco tiempo); en otro mercado, sin tasas no se calcula nada.
    // Tras un fallo de las tasas no se vuelven a pedir en FALLO_MIN.
    const euro = ['EBAY_ES', 'EBAY_DE', 'EBAY_FR', 'EBAY_IT'].includes(cfg.mercado);
    /** @type {Record<string, number> | null} */
    let tasas = null;
    if ((tasasFalloHasta.get(db) ?? 0) <= ahora.getTime()) {
      tasas = await ebay.tasas().catch((/** @type {unknown} */ e) => { avisar(`tasas del BCE: ${e instanceof Error ? e.name : 'error'}`); return null; });
      if (tasas == null) tasasFalloHasta.set(db, ahora.getTime() + FALLO_MIN * 60_000);
    }
    if (tasas == null && !euro) { guardarFallo(db, modelo.id, cfg.mercado, ahora); return fallo(); }
    if (!reservarLlamada(db, 'ebay_browse', cfg.topeDia, ahora)) return sinDatos({ motivo: 'tope', fuente: FUENTE_EBAY });
    const res = await ebay.buscar({ marca, modelo, mercado: cfg.mercado });
    if (res.estado !== 'ok') {
      if (res.estado === 'sin_fuente') return sinDatos({ motivo: 'sin_fuente', fuente: FUENTE_EBAY });
      guardarFallo(db, modelo.id, cfg.mercado, ahora);
      return fallo();
    }
    guardarResultado(db, modelo, marca, cfg, res.anuncios, res.enlace, tasas, ahora);
    return /** @type {Precio} */ (leerCache(db, modelo.id, cfg.mercado, ahora));
  } catch (e) {
    avisar(`consulta a eBay: ${e instanceof Error ? e.name : 'error'}`);
    try { guardarFallo(db, modelo.id, cfg.mercado, ahora); } catch { /* la base también falla: se devuelve el error igual */ }
    return fallo();
  }
}

/**
 * La cifra de las tarjetas de un listado, para todos sus coches de una vez y SIN llamar a eBay: una consulta para la
 * caché de eBay (solo con el interruptor encendido y claves) y otra para los anuncios propios. Por coche, UNA sola
 * fuente, nunca mezcladas: la de eBay si hay resumen válido; si no, la propia; sin ninguna, el coche no aparece.
 * @param {Db} db @param {string[]} carIds @param {Record<string, string | undefined>} env @param {Date} [ahora]
 * @returns {Map<string, Precio>}
 */
export function preciosTarjetas(db, carIds, env, ahora = new Date()) {
  const cfg = configPrecios(env);
  const ebay = cfg.ebayAgregados && cfg.hayClaves ? leerCacheLote(db, carIds, cfg.mercado, ahora) : new Map();
  const propios = preciosPropiosLote(db, carIds);
  /** @type {Map<string, Precio>} */
  const out = new Map();
  for (const id of new Set(carIds)) {
    const e = ebay.get(id), p = propios.get(id);
    if (e && e.mediana != null) out.set(id, e);
    else if (p && p.origen === 'propio' && p.mediana != null) out.set(id, p);
  }
  return out;
}

/**
 * Resume los anuncios de una búsqueda para un coche y lo guarda: caché (6 h), registro del refresco y, con
 * PRECIOS_EBAY_HISTORICO, la foto del día (nunca de un resultado parcial, sin tasas). Lo usan la ficha y el refresco
 * por lotes (que reparte una búsqueda entre las versiones que comparten el mismo texto de búsqueda).
 * @param {Db} db @param {Modelo} modelo @param {string} marca @param {ReturnType<typeof configPrecios>} cfg
 * @param {Anuncio[]} anuncios @param {string | null} enlace @param {Record<string, number> | null} tasas @param {Date} ahora
 * @returns {ReturnType<typeof resumen>}
 */
export function guardarResultado(db, modelo, marca, cfg, anuncios, enlace, tasas, ahora) {
  const { resumen: r } = calcularEbay(anuncios, modelo, marca, tasas ?? {});
  const parcial = tasas == null;
  guardarCache(db, modelo.id, cfg.mercado, r, enlace, ahora, { parcial });
  if (!parcial) {
    marcarRefresco(db, modelo.id, cfg.mercado, r.mediana == null ? 'pocas' : 'ok', ahora);
    if (cfg.ebayHistorico) guardarFoto(db, modelo.id, cfg.mercado, r, ahora);
  }
  return r;
}

/**
 * Elige el dato que se enseña: eBay si está permitido y hay muestra; si no, el propio; si no, «sin_datos». El
 * modelo de demostración solo con `demo: true` y marcado como tal (nunca como precio real).
 * @param {{ ebay: Precio, propio: Precio }} p @param {Modelo} modelo @param {{ demo?: boolean }} [opts]
 * @returns {Precio}
 */
export function elegir(p, modelo, opts = {}) {
  if (p.ebay.origen === 'ebay') return p.ebay;
  if (p.propio.origen === 'propio') return p.propio;
  if (opts.demo && modelo.est_price && modelo.est_price > 0) {
    return { ...sinDatos(), origen: 'demo', mediana: modelo.est_price, fuente: 'Modelo de demostración (lib/pricing.mjs)' };
  }
  return { ...p.propio, origen: 'sin_datos', motivo: p.propio.motivo ?? 'pocas_muestras' };
}
