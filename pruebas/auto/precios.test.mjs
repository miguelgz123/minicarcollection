// Precios de mercado (lib/precios-core.mjs y lib/ebay-api.mjs): cálculo, caché, tope e interruptor.
// NUNCA llama a eBay ni al BCE: usa un fetch falso y anuncios ficticios (pruebas/auto/fixtures/ebay-browse-ficticio.json).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, beforeEach, test } from 'node:test';

const dir = fs.mkdtempSync(path.join(import.meta.dirname, '../../trabajo/_pruebas/precios-'));
process.env.DATA_DIR = dir;
const { openDb } = await import('../../lib/dbcore.mjs');
const P = await import('../../lib/precios-core.mjs');
const E = await import('../../lib/ebay-api.mjs');
const { warnings } = await import('../../lib/config.mjs');
const db = openDb();
after(() => { db.close(); fs.rmSync(dir, { recursive: true, force: true }); });

const FIX = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, 'fixtures/ebay-browse-ficticio.json'), 'utf8'));
assert.match(FIX._aviso, /FICTICIOS/);
const anuncios = FIX.itemSummaries.map(E.aAnuncio);
const MARCA = 'Hot Wheels';
/** Modelo ficticio: la referencia ZZZ01 no existe. */
const M = { id: 'c1', name: "'67 Camaro", year: 2020, color: 'Metalflake Dark Blue', toy_number: 'ZZZ01', est_price: 2.5 };
const TASAS = { USD: 1.125, GBP: 0.85 };

db.exec(`INSERT INTO cars (id, name) VALUES ('c1', '''67 Camaro'), ('c2', 'Otro'), ('c3', 'Tercero');
         INSERT INTO users (id, username, pass_hash) VALUES (1, 'u1', 'x'), (2, 'u2', 'x'), (3, 'u3', 'x'), (4, 'u4', 'x'), (5, 'u5', 'x'), (6, 'u6', 'x')`);

// ---------- fetch falso ----------
const SECRETO = 'secreto-ficticio-no-real-123';
const ENV_ON = { PRECIOS_EBAY_AGREGADOS: '1', EBAY_CLIENT_ID: 'id-ficticio', EBAY_CLIENT_SECRET: SECRETO };
let llamadas = /** @type {{ url: string, init: any }[]} */ ([]);
const fetchFalso = async (/** @type {string} */ url, /** @type {any} */ init) => {
  llamadas.push({ url: String(url), init });
  if (String(url).includes('/oauth2/token')) return Response.json({ access_token: 'token-ficticio', expires_in: 7200 });
  if (String(url).includes('/item_summary/search')) return Response.json(FIX);
  return new Response('no', { status: 404 });
};
const fuente = (env, tasas = TASAS, f = fetchFalso) => ({
  buscar: (/** @type {any} */ q) => E.buscarActivos({ ...q, env, fetch: f }),
  tasas: async () => tasas,
});
const busquedas = () => llamadas.filter((l) => l.url.includes('/item_summary/search')).length;
beforeEach(() => {
  llamadas = []; E.olvidarToken(); P.olvidarMemoria(db);
  db.exec('DELETE FROM price_cache; DELETE FROM price_calls; DELETE FROM price_history; DELETE FROM price_refresh; DELETE FROM deals; DELETE FROM listings; DELETE FROM garage');
});
/** Captura console.* mientras corre `fn` y devuelve lo escrito. */
async function consola(fn) {
  const log = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of /** @type {const} */ (['log', 'error', 'warn', 'info'])) console[k] = (...a) => { log.push(a.map(String).join(' ')); };
  try { await fn(); } finally { Object.assign(console, orig); }
  return log;
}

// ---------- cálculo ----------
test('el fixture se lee entero como anuncios', () => {
  assert.equal(anuncios.length, 17);
  assert.ok(anuncios.every(Boolean));
});

test('lotes, piezas, custom, subastas, variantes, otro modelo, moneda sin tasa y atípicos quedan fuera', () => {
  const { resumen, descartes } = P.calcularEbay(anuncios, M, MARCA, TASAS);
  // Válidos: 3 · 4 · 3,5 · 4 (4,50 USD) · 5 · 60 (atípico) → quedan 5.
  assert.deepEqual(resumen, { min: 3, mediana: 4, max: 5, muestras: 5 });
  assert.deepEqual(descartes, { excluido: 3, piezas: 1, otro_modelo: 4, moneda: 1, subasta: 1, variantes: 1 });
});

test('títulos de lote, piezas, réplica y custom en inglés y español', () => {
  const malos = ['Lote 3 coches Hot Wheels', 'Hot Wheels x5 Camaro', 'Hot Wheels 10 pcs', 'Hot Wheels repuesto ruedas',
    'Hot Wheels wheels only', 'Hot Wheels replica of Camaro', 'Hot Wheels personalizado', 'Hot Wheels caja vacía', 'Hot Wheels roto'];
  for (const t of malos) assert.equal(P.descarte({ titulo: t, valor: 3, moneda: 'EUR' }), 'excluido', t);
  for (const t of ["Hot Wheels '67 Camaro 2020 blue", 'Hot Wheels Camaro 1/64', 'Hot Wheels Real Riders Camaro']) {
    assert.equal(P.descarte({ titulo: t, valor: 3, moneda: 'EUR' }), null, t);
  }
});

test('«custom» y las demás palabras no descartan si forman parte del nombre del modelo', () => {
  const cadillac = { id: 'cx', name: "Custom '53 Cadillac", year: 2020, color: 'Red' };
  assert.equal(P.descarte({ titulo: "Hot Wheels Custom '53 Cadillac 2020 red", valor: 3, moneda: 'EUR' }, cadillac), null);
  assert.equal(P.descarte({ titulo: "Hot Wheels Custom '53 Cadillac 2020 red", valor: 3, moneda: 'EUR' }), 'excluido', 'sin modelo, sí descarta');
  assert.equal(P.descarte({ titulo: "Hot Wheels Custom '53 Cadillac 2020 red repaint", valor: 3, moneda: 'EUR' }, cadillac), 'excluido', 'otra palabra de la lista');
  const anunciosCad = [1, 2, 3, 4, 5].map((i) => ({ titulo: `Hot Wheels Custom '53 Cadillac 2020 red #${i}`, valor: 3 + i / 10, moneda: 'EUR', opciones: ['FIXED_PRICE'] }));
  assert.equal(P.calcularEbay(anunciosCad, cadillac, MARCA, {}).resumen.muestras, 5, 'el cálculo pasa el modelo al descarte');
  assert.equal(P.descarte({ titulo: 'Hot Wheels Zamac Edition Camaro', valor: 3, moneda: 'EUR' }, { name: 'Zamac Edition Camaro' }), null);
});

test('STH, Treasure Hunt, Chase, Error y Zamac no son muestra del modelo normal', () => {
  for (const t of ["Hot Wheels Super Treasure Hunt '67 Camaro 2020 blue", "Hot Wheels STH '67 Camaro 2020 blue", "Hot Wheels Treasure Hunt '67 Camaro 2020 blue",
    "Hot Wheels '67 Camaro 2020 blue chase", "Hot Wheels '67 Camaro 2020 blue error car", "Hot Wheels '67 Camaro 2020 ZAMAC", "Hot Wheels '67 Camaro 2020 blue mystery"]) {
    assert.equal(P.descarte({ titulo: t, valor: 3, moneda: 'EUR' }, M), 'excluido', t);
  }
});

test('subasta con «Cómpralo ya» no es muestra; precio 0 o negativo tampoco', () => {
  const base = { titulo: "Hot Wheels '67 Camaro 2020 blue", moneda: 'EUR' };
  assert.equal(P.descarte({ ...base, valor: 3, opciones: ['AUCTION', 'FIXED_PRICE'] }, M), 'subasta');
  assert.equal(P.descarte({ ...base, valor: 3, opciones: ['AUCTION'] }, M), 'subasta');
  assert.equal(P.descarte({ ...base, valor: 3, opciones: ['FIXED_PRICE', 'BEST_OFFER'] }, M), null);
  assert.equal(P.descarte({ ...base, valor: 0, opciones: ['FIXED_PRICE'] }, M), 'sin_precio');
  assert.equal(P.descarte({ ...base, valor: -2, opciones: ['FIXED_PRICE'] }, M), 'sin_precio');
  assert.equal(P.descarte({ ...base, valor: Number.NaN, opciones: ['FIXED_PRICE'] }, M), 'sin_precio');
});

test('con menos de 5 muestras no hay cifra', () => {
  assert.deepEqual(P.resumen([3, 4, 5, 6]), { min: null, mediana: null, max: null, muestras: 4 });
  // Los atípicos no cuentan como muestra: 5 valores, uno se va, quedan 4.
  assert.equal(P.resumen([3, 3.5, 4, 4.5, 90]).mediana, null);
  assert.deepEqual(P.resumen([3, 3.5, 4, 4.5, 5]), { min: 3, mediana: 4, max: 5, muestras: 5 });
});

test('IQR: quita por arriba y por abajo; con menos de 4 valores no recorta', () => {
  assert.deepEqual(P.sinAtipicos([0.1, 10, 10, 11, 12, 12, 13, 200]), [10, 10, 11, 12, 12, 13]);
  assert.deepEqual(P.sinAtipicos([1, 100, 1000]), [1, 100, 1000]);
});

test('IQR = 0 (muchos piden lo mismo): no se recorta', () => {
  assert.deepEqual(P.resumen([3, 3, 3, 3, 5]), { min: 3, mediana: 3, max: 5, muestras: 5 });
  assert.deepEqual(P.resumen([3, 3, 3, 3, 3]), { min: 3, mediana: 3, max: 3, muestras: 5 });
  assert.deepEqual(P.sinAtipicos([2.99, 2.99, 2.99, 2.99, 2.99, 40]), [2.99, 2.99, 2.99, 2.99, 2.99, 40]);
});

test('monedas: EUR tal cual, USD con la tasa del BCE, sin tasa no cuenta', () => {
  assert.equal(P.aEur(5, 'EUR', {}), 5);
  assert.equal(P.aEur(4.5, 'usd', TASAS), 4);
  assert.equal(P.aEur(3, 'XYZ', TASAS), null);
  assert.equal(P.aEur(3, 'USD', {}), null);
  const xml = `<Cube><Cube time='2026-12-09'><Cube currency='USD' rate='1.0825'/><Cube currency='GBP' rate='0.8412'/></Cube></Cube>`;
  assert.deepEqual(P.leerTasasBce(xml), { USD: 1.0825, GBP: 0.8412 });
});

test('emparejado: por referencia, por nombre + año + color, y la marca es la que se pasa', () => {
  assert.ok(P.empareja('Hot Wheels ZZZ01 mainline', M, MARCA), 'la referencia basta');
  assert.ok(P.empareja('HOT WHEELS 1967 CAMARO 2020 AZUL', M, MARCA), "'67 vale como 1967 y azul como blue");
  assert.ok(!P.empareja("Hot Wheels '67 Camaro blue", M, MARCA), 'falta el año');
  assert.ok(!P.empareja("Hot Wheels '67 Camaro 2020 green", M, MARCA), 'otro color');
  assert.ok(!P.empareja("Hot Wheels '67 Camaro 2020 blue ZZZ02", M, MARCA), 'otra referencia');
  assert.ok(!P.empareja("Matchbox '67 Camaro 2020 blue", M, MARCA));
  assert.ok(P.empareja("Matchbox '67 Camaro 2020 blue", M, 'Matchbox'), 'la marca llega como parámetro');
  assert.ok(!P.empareja("Hot Wheels '67 Camaro 2020 blue", M, ''), 'sin marca no empareja nada');
  assert.ok(P.empareja("Hot Wheels '67 Camaro 2020 blue", { ...M, color: 'Spectraflame Mystery' }, MARCA), 'color no reconocido: no se exige');
});

// ---------- interruptor, claves, caché y tope ----------
test('interruptor apagado (por defecto): no se llama a nada y eBay queda «apagado»', async () => {
  // Cualquier fetch real (eBay o BCE) rompería la prueba; y las tasas tampoco se piden.
  const fetchOriginal = globalThis.fetch;
  let redes = 0, tasasPedidas = 0;
  globalThis.fetch = async () => { redes++; throw new Error('no debería llamar a la red'); };
  try {
    for (const env of [{}, { ...ENV_ON, PRECIOS_EBAY_AGREGADOS: '0' }, { ...ENV_ON, PRECIOS_EBAY_AGREGADOS: 'true' }]) {
      const ebay = { buscar: (/** @type {any} */ q) => E.buscarActivos({ ...q, env }), tasas: async () => { tasasPedidas++; return TASAS; } };
      const r = await P.precios({ db, modelo: M, marca: MARCA, env, ebay });
      assert.equal(r.ebay.origen, 'sin_datos');
      assert.equal(r.ebay.motivo, 'apagado');
    }
  } finally {
    globalThis.fetch = fetchOriginal;
  }
  assert.equal(redes, 0);
  assert.equal(tasasPedidas, 0);
  assert.equal(llamadas.length, 0);
});

test('apagado: lo guardado de eBay se borra sin esperar a otra escritura; encendido, lo que pasa de 24 h', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  P.guardarCache(db, 'c2', 'EBAY_ES', { min: 1, mediana: 2, max: 3, muestras: 9 }, null, t0);
  await P.precios({ db, modelo: M, marca: MARCA, env: {}, ebay: null, ahora: new Date(t0.getTime() + 60_000) });
  assert.equal(db.prepare("SELECT COUNT(*) n FROM price_cache WHERE source = 'ebay'").get().n, 0, 'apagado: no queda nada de eBay');
  // Encendido: una fila de hace 25 h se borra en la siguiente visita, aunque esa visita salga de la caché.
  const t1 = new Date(t0.getTime() + 25 * 3_600_000);
  P.guardarCache(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, null, new Date(t1.getTime() - 60_000));
  // Fila vieja metida a mano (guardarCache ya la borraría al escribir).
  db.prepare("INSERT INTO price_cache (car_id, source, market, status, n, fetched_at) VALUES ('c3', 'ebay', 'EBAY_ES', 'ok', 9, ?)").run(t0.toISOString());
  P.olvidarMemoria(db);
  const r = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), ahora: t1 });
  assert.equal(r.ebay.mediana, 4, 'de la caché');
  assert.equal(llamadas.length, 0);
  assert.equal(db.prepare("SELECT COUNT(*) n FROM price_cache WHERE car_id = 'c3'").get().n, 0);
});

test('sin claves: «sin fuente» y ninguna llamada, aunque el interruptor esté encendido', async () => {
  const env = { PRECIOS_EBAY_AGREGADOS: '1' };
  const r = await P.precios({ db, modelo: M, marca: MARCA, env, ebay: fuente(env) });
  assert.equal(r.ebay.motivo, 'sin_fuente');
  assert.deepEqual(await E.buscarActivos({ marca: MARCA, modelo: M, mercado: 'EBAY_ES', env: {}, fetch: fetchFalso }), { estado: 'sin_fuente' });
  assert.equal(llamadas.length, 0);
});

test('encendido y con claves: resumen de eBay, caché de 6 h y nueva consulta al caducar', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  const log = [];
  const orig = { log: console.log, error: console.error, warn: console.warn };
  for (const k of /** @type {const} */ (['log', 'error', 'warn'])) console[k] = (...a) => { log.push(a.join(' ')); };
  try {
    const r = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), ahora: t0 });
    assert.equal(r.ebay.origen, 'ebay');
    assert.deepEqual([r.ebay.min, r.ebay.mediana, r.ebay.max, r.ebay.muestras], [3, 4, 5, 5]);
    assert.equal(r.ebay.fecha, t0.toISOString());
    assert.equal(r.ebay.fuente, P.FUENTE_EBAY);
    assert.match(r.ebay.enlace, /^https:\/\/www\.ebay\.es\/sch\/i\.html\?_nkw=Hot\+Wheels/);
    assert.equal(llamadas.length, 2, 'token + búsqueda');
    const busq = llamadas[1];
    assert.match(busq.url, /q=Hot\+Wheels\+%2767\+Camaro/);
    assert.equal(busq.init.headers['X-EBAY-C-MARKETPLACE-ID'], 'EBAY_ES');
    assert.ok(!busq.url.includes(SECRETO));

    // Dentro de las 6 h: de la caché, sin llamar.
    const r2 = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), ahora: new Date(t0.getTime() + 5.9 * 3_600_000) });
    assert.equal(r2.ebay.mediana, 4);
    assert.equal(llamadas.length, 2);
    // Pasadas las 6 h: vuelve a consultar (el token sigue valiendo).
    const r3 = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), ahora: new Date(t0.getTime() + 6.1 * 3_600_000) });
    assert.equal(r3.ebay.origen, 'ebay');
    assert.equal(llamadas.length, 3);
    assert.equal(P.llamadasHoy(db, 'ebay_browse', t0), 2);
  } finally {
    Object.assign(console, orig);
  }
  assert.ok(!log.some((l) => l.includes(SECRETO)), 'la clave no se escribe en ningún registro');
  // En la caché solo hay el resumen, no los anuncios.
  const cols = db.prepare('PRAGMA table_info(price_cache)').all().map((c) => c.name);
  assert.ok(!cols.some((c) => /title|titulo|item/i.test(c)));
});

test('caché caducada a las 24 h se borra; un resultado con pocas muestras también se guarda y no repite llamada', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  P.guardarCache(db, 'c3', 'EBAY_ES', { min: 1, mediana: 2, max: 3, muestras: 9 }, null, t0);
  P.guardarCache(db, 'c2', 'EBAY_ES', { min: null, mediana: null, max: null, muestras: 2 }, 'https://www.ebay.es/sch/i.html?_nkw=x', new Date(t0.getTime() + 25 * 3_600_000));
  assert.equal(db.prepare("SELECT COUNT(*) n FROM price_cache WHERE car_id = 'c3'").get().n, 0);
  const r = P.leerCache(db, 'c2', 'EBAY_ES', new Date(t0.getTime() + 26 * 3_600_000));
  assert.equal(r.origen, 'sin_datos');
  assert.equal(r.motivo, 'pocas_muestras');
  assert.equal(r.muestras, 2);
});

test('tope diario: al llegar al tope no se llama más ese día', async () => {
  const env = { ...ENV_ON, PRECIOS_EBAY_TOPE_DIA: '1' };
  const t0 = new Date('2026-12-09T10:00:00Z');
  const a = await P.precios({ db, modelo: M, marca: MARCA, env, ebay: fuente(env), ahora: t0 });
  assert.equal(a.ebay.origen, 'ebay');
  const n = llamadas.length;
  const b = await P.precios({ db, modelo: { ...M, id: 'c2' }, marca: MARCA, env, ebay: fuente(env), ahora: t0 });
  assert.equal(b.ebay.motivo, 'tope');
  assert.equal(llamadas.length, n);
  // Al día siguiente (UTC) vuelve a haber cupo.
  const c = await P.precios({ db, modelo: { ...M, id: 'c2' }, marca: MARCA, env, ebay: fuente(env), ahora: new Date('2026-12-10T00:30:00Z') });
  assert.equal(c.ebay.origen, 'ebay');
});

test('mercado fuera del euro sin tasas: no calcula; en euros sin tasas cuenta solo lo que está en EUR', async () => {
  const usd = { ...ENV_ON, PRECIOS_EBAY_MERCADO: 'EBAY_US' };
  const sinTasas = { buscar: fuente(usd).buscar, tasas: async () => null };
  const a = await P.precios({ db, modelo: M, marca: MARCA, env: usd, ebay: sinTasas });
  assert.equal(a.ebay.motivo, 'error');
  assert.equal(llamadas.length, 0);
  const b = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: { ...sinTasas, buscar: fuente(ENV_ON).buscar } });
  // Sin la tasa del dólar quedan 3 · 3,5 · 4 · 5 (+60 atípico) = 4 muestras: no llega a 5.
  assert.equal(b.ebay.origen, 'sin_datos');
  assert.equal(b.ebay.muestras, 4);
});

test('si eBay falla, nunca lanza: «error» y la página sigue', async () => {
  const roto = { buscar: async () => { throw new TypeError('caída con detalles'); }, tasas: async () => TASAS };
  let r;
  const log0 = await consola(async () => { r = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: roto }); });
  assert.equal(r.ebay.motivo, 'error');
  assert.deepEqual(log0, ['[precios] consulta a eBay: TypeError'], 'solo el nombre del error, no su mensaje');
  const f500 = async () => new Response('x', { status: 500 });
  const log = await consola(async () => {
    assert.deepEqual(await E.buscarActivos({ marca: MARCA, modelo: M, mercado: 'EBAY_ES', env: ENV_ON, fetch: f500 }), { estado: 'error' });
  });
  assert.deepEqual(log, ['[precios] token de eBay: HTTP 500'], 'se registra solo el estado HTTP');
});

test('la clave y el token no salen en resultados, tablas ni registros (también con 401 y 500)', async () => {
  const basic = Buffer.from(`id-ficticio:${SECRETO}`).toString('base64');
  const prohibido = [SECRETO, 'token-ficticio', basic];
  /** fetch que da el token y luego responde a la búsqueda con `estado` (y un cuerpo que repite la cabecera). */
  const fetchCon = (/** @type {number} */ estado) => async (/** @type {string} */ url, /** @type {any} */ init) => {
    llamadas.push({ url: String(url), init });
    if (String(url).includes('/oauth2/token')) {
      return estado === 401 ? new Response(`bad ${init.headers.Authorization}`, { status: 401 }) : Response.json({ access_token: 'token-ficticio', expires_in: 7200 });
    }
    return estado === 200 ? Response.json(FIX) : new Response(`fallo ${init.headers.Authorization}`, { status: estado });
  };
  const salidas = [];
  const log = await consola(async () => {
    for (const [i, estado] of [200, 401, 500].entries()) {
      E.olvidarToken();
      const modelo = { ...M, id: ['c1', 'c2', 'c3'][i] };
      salidas.push(await P.precios({ db, modelo, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON, TASAS, fetchCon(estado)) }));
      salidas.push(await E.buscarActivos({ marca: MARCA, modelo, mercado: 'EBAY_ES', env: ENV_ON, fetch: fetchCon(estado) }));
    }
    salidas.push(await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: { buscar: async () => { throw new Error(`roto ${SECRETO}`); }, tasas: async () => TASAS }, ahora: new Date(Date.now() + 7 * 3_600_000) }));
  });
  assert.equal(salidas[0].ebay.origen, 'ebay');
  assert.equal(salidas[2].ebay.motivo, 'error');
  assert.equal(salidas[4].ebay.motivo, 'error');
  const tablas = JSON.stringify(['price_cache', 'price_calls', 'fx_rates'].map((t) => db.prepare(`SELECT * FROM ${t}`).all()));
  const todo = [JSON.stringify(salidas), tablas, log.join('\n')].join('\n');
  for (const s of prohibido) assert.ok(!todo.includes(s), `no aparece: ${s.slice(0, 6)}…`);
  assert.ok(log.length > 0 && log.every((l) => l.startsWith('[precios] ')), 'hay registro de los fallos, con prefijo');
});

test('un fallo de eBay se recuerda 15 min (no se repite en cada visita) y luego se reintenta', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  let intentos = 0;
  const roto = { buscar: async () => { intentos++; return /** @type {const} */ ({ estado: 'error' }); }, tasas: async () => TASAS };
  await consola(async () => {
    for (const min of [0, 5, 14.9]) {
      const r = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: roto, ahora: new Date(t0.getTime() + min * 60_000) });
      assert.equal(r.ebay.motivo, 'error');
    }
    assert.equal(intentos, 1);
    assert.equal(P.llamadasHoy(db, 'ebay_browse', t0), 1, 'el tope solo gasta una unidad');
    await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: roto, ahora: new Date(t0.getTime() + 15 * 60_000) });
    assert.equal(intentos, 2, 'a los 15 min justos se reintenta');
  });
});

test('si fallan las tasas, no se vuelven a pedir en 15 min (ni para otros modelos)', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  const usd = { ...ENV_ON, PRECIOS_EBAY_MERCADO: 'EBAY_US' };
  let pedidas = 0;
  const ebay = { buscar: fuente(usd).buscar, tasas: async () => { pedidas++; return null; } };
  for (const [id, min] of [['c1', 0], ['c2', 1], ['c3', 10]]) {
    const r = await P.precios({ db, modelo: { ...M, id }, marca: MARCA, env: usd, ebay, ahora: new Date(t0.getTime() + min * 60_000) });
    assert.equal(r.ebay.motivo, 'error');
  }
  assert.equal(pedidas, 1);
  assert.equal(llamadas.length, 0, 'sin tasas, fuera del euro no se busca');
  await P.precios({ db, modelo: { ...M, id: 'c2' }, marca: MARCA, env: usd, ebay, ahora: new Date(t0.getTime() + 16 * 60_000) });
  assert.equal(pedidas, 2);
});

test('en euros sin tasas, el resultado (solo EUR) se guarda 15 min, no 6 h', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  const ebay = { buscar: fuente(ENV_ON).buscar, tasas: async () => null };
  const a = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay, ahora: t0 });
  assert.equal(a.ebay.muestras, 4);
  assert.equal(db.prepare("SELECT status FROM price_cache WHERE car_id = 'c1'").get().status, 'parcial');
  await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay, ahora: new Date(t0.getTime() + 10 * 60_000) });
  assert.equal(busquedas(), 1, 'dentro de los 15 min, de la caché');
  const c = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), ahora: new Date(t0.getTime() + 20 * 60_000) });
  assert.equal(busquedas(), 2, 'pasados los 15 min, se vuelve a buscar');
  assert.equal(c.ebay.origen, 'ebay', 'con tasas ya hay 5 muestras');
});

test('caché: a las 6 h justas ya no vale', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  P.guardarCache(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, null, t0);
  assert.equal(P.leerCache(db, 'c1', 'EBAY_ES', new Date(t0.getTime() + 6 * 3_600_000 - 1))?.mediana, 4);
  assert.equal(P.leerCache(db, 'c1', 'EBAY_ES', new Date(t0.getTime() + 6 * 3_600_000)), null);
});

test('dos visitas a la vez, con distinto packaging, hacen una sola búsqueda en eBay', async () => {
  const t0 = new Date('2026-12-09T10:00:00Z');
  const [a, b] = await Promise.all([
    P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), packaging: 'Suelto', ahora: t0 }),
    P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), packaging: 'Blíster', ahora: t0 }),
  ]);
  assert.equal(busquedas(), 1);
  assert.equal(a.ebay.mediana, 4);
  assert.equal(b.ebay.mediana, 4);
  assert.equal(P.llamadasHoy(db, 'ebay_browse', t0), 1);
});

// ---------- datos propios ----------
function anuncio(seller, price, { status = 'active', soldDaysAgo = 0, car = 'c1', packaging = 'Suelto' } = {}) {
  const g = Number(db.prepare('INSERT INTO garage (user_id, car_id, qty) VALUES (?, ?, 1)').run(seller, car).lastInsertRowid);
  const id = Number(db.prepare(`INSERT INTO listings (seller_id, car_id, garage_id, price, condition, packaging, status) VALUES (?, ?, ?, ?, 'Como nuevo', ?, ?)`)
    .run(seller, car, g, price, packaging, status).lastInsertRowid);
  if (status === 'sold') db.prepare(`UPDATE listings SET sold_at = datetime('now', ?) WHERE id = ?`).run(`-${soldDaysAgo} days`, id);
  return id;
}
/** Trato cerrado con un precio negociado (privado) distinto del del anuncio. */
function trato(listingId, seller, buyer, price) {
  db.prepare(`INSERT INTO deals (listing_id, car_id, seller_id, buyer_id, price, status) VALUES (?, 'c1', ?, ?, ?, 'received')`).run(listingId, seller, buyer, price);
}
// Hacen falta más de 6 vendedores para las pruebas de 10 muestras.
db.exec(`INSERT INTO users (id, username, pass_hash) VALUES ${Array.from({ length: 10 }, (_, i) => `(${i + 7}, 'u${i + 7}', 'x')`).join(', ')}`);

test('propio: misma muestra mínima; un vendedor cuenta una vez; ventas del último año; con 5 a 9, solo la mediana', () => {
  anuncio(1, 4); anuncio(2, 5); anuncio(3, 6);
  anuncio(4, 3); anuncio(4, 4); anuncio(4, 5);     // el mismo vendedor no infla la muestra: cuenta su más barato (3)
  anuncio(5, 99, { status: 'sold', soldDaysAgo: 400 }); // hace más de un año: no cuenta
  let p = P.precioPropio(db, 'c1');
  assert.equal(p.origen, 'sin_datos');
  assert.equal(p.muestras, 4);
  assert.equal(p.motivo, 'pocas_muestras');
  anuncio(6, 5, { status: 'sold', soldDaysAgo: 10 });
  p = P.precioPropio(db, 'c1');
  assert.equal(p.origen, 'propio');
  assert.equal(p.fuente, P.FUENTE_PROPIA);
  assert.equal(p.muestras, 5);
  assert.equal(p.mediana, 5);
  assert.equal(p.min, null, 'con menos de 10 muestras no se publica el mínimo');
  assert.equal(p.max, null, 'ni el máximo');
  assert.match(p.fecha, /Z$/);
  assert.equal(p.datosDeEjemplo, undefined);
});

test('propio: con 10 muestras o más, mínimo y máximo', () => {
  for (let s = 1; s <= 9; s++) anuncio(s, 10 + s);
  assert.equal(P.precioPropio(db, 'c1').min, null, '9 muestras');
  anuncio(10, 20);
  const p = P.precioPropio(db, 'c1');
  assert.equal(p.muestras, P.MIN_MUESTRAS_PROPIO_RANGO);
  assert.deepEqual([p.min, p.mediana, p.max], [11, 15.5, 20]);
});

test('propio: el precio de un trato cerrado (privado) no se usa nunca; sí el del anuncio', () => {
  for (let s = 1; s <= 10; s++) {
    const id = anuncio(s, 10 + s, { status: 'sold', soldDaysAgo: s });
    trato(id, s, s === 10 ? 1 : s + 1, s === 1 ? 2 : 50);   // tratos negociados a 2 € y a 50 €
  }
  const p = P.precioPropio(db, 'c1');
  assert.deepEqual([p.min, p.mediana, p.max, p.muestras], [11, 15.5, 20, 10]);
  // Ni el trato a 50 € ni el de 2 € aparecen en las cifras (antes se buscaba «50» en todo el JSON, y la fecha podía llevarlo).
  for (const v of [p.min, p.mediana, p.max]) assert.ok(v !== 50 && v !== 2, String(v));
});

test('propio: un vendedor = una muestra también en ventas (su venta más reciente)', () => {
  // El vendedor 1 vende cuatro veces y tiene uno a la venta: cuenta solo su venta más reciente (7).
  anuncio(1, 3, { status: 'sold', soldDaysAgo: 40 }); anuncio(1, 4, { status: 'sold', soldDaysAgo: 30 });
  anuncio(1, 7, { status: 'sold', soldDaysAgo: 2 }); anuncio(1, 5, { status: 'sold', soldDaysAgo: 20 });
  anuncio(1, 1);
  anuncio(2, 6); anuncio(3, 6); anuncio(4, 8);
  let p = P.precioPropio(db, 'c1');
  assert.equal(p.muestras, 4, 'cinco anuncios del mismo vendedor no hacen cinco muestras');
  anuncio(5, 9);
  p = P.precioPropio(db, 'c1');
  assert.deepEqual([p.mediana, p.muestras], [7, 5]);
});

test('propio: packaging filtra la fuente propia', () => {
  for (let s = 1; s <= 5; s++) anuncio(s, 10, { packaging: 'Blíster' });
  for (let s = 6; s <= 10; s++) anuncio(s, 3, { packaging: 'Suelto' });
  assert.equal(P.precioPropio(db, 'c1', { packaging: 'Blíster' }).mediana, 10);
  assert.equal(P.precioPropio(db, 'c1', { packaging: 'Suelto' }).mediana, 3);
  assert.equal(P.precioPropio(db, 'c1').muestras, 10);
  assert.equal(P.precioPropio(db, 'c1', { packaging: 'Caja' }).origen, 'sin_datos');
});

test('propio: si alguna muestra es de un usuario del seed, la cifra es «datos de ejemplo»', () => {
  for (let s = 1; s <= 5; s++) anuncio(s, s + 2);
  assert.equal(P.precioPropio(db, 'c1').datosDeEjemplo, undefined);
  // Basta con que exista un usuario del seed que no sea «demo» y venda este modelo.
  db.exec("INSERT INTO users (id, username, pass_hash) VALUES (98, 'jdm_iker', 'x'), (99, 'demo', 'x')");
  try {
    assert.equal(P.precioPropio(db, 'c1').datosDeEjemplo, undefined, 'un usuario del seed que no vende este modelo no lo marca');
    anuncio(98, 4);
    assert.equal(P.precioPropio(db, 'c1').datosDeEjemplo, true);
    assert.deepEqual(P.USUARIOS_DE_EJEMPLO.length, 6);
  } finally {
    db.exec('DELETE FROM listings WHERE seller_id = 98; DELETE FROM garage WHERE user_id = 98; DELETE FROM users WHERE id IN (98, 99)');
  }
});

// ---------- elección y demo ----------
test('elegir: eBay si hay; si no, propio; demo solo si se pide; la cifra de eBay no lee nada de los anuncios propios', async () => {
  for (let s = 1; s <= 5; s++) anuncio(s, 10 + s);
  const apagado = await P.precios({ db, modelo: M, marca: MARCA, env: {}, ebay: null });
  assert.equal(P.elegir(apagado, M).origen, 'propio');
  assert.equal(P.elegir(apagado, M).mediana, 13);
  const on = await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON) });
  const e = P.elegir(on, M);
  assert.equal(e.origen, 'ebay');
  assert.equal(e.mediana, 4, 'la cifra de eBay no lleva nada de los datos propios');
  db.exec('DELETE FROM listings');
  const nada = await P.precios({ db, modelo: M, marca: MARCA, env: {}, ebay: null });
  assert.equal(P.elegir(nada, M).origen, 'sin_datos');
  assert.equal(P.elegir(nada, M).mediana, null, 'el modelo de demostración no sale como precio');
  const demo = P.elegir(nada, M, { demo: true });
  assert.equal(demo.origen, 'demo');
  assert.equal(demo.mediana, 2.5);
  assert.match(demo.fuente, /demostración/);
  assert.equal(P.elegir(nada, { ...M, est_price: null }, { demo: true }).origen, 'sin_datos');
});

// ---------- configuración ----------
test('configuración: tope por defecto y máximo, mercado válido y avisos sin valores de claves', () => {
  assert.equal(P.configPrecios({}).topeDia, P.TOPE_DIA_DEFECTO);
  assert.equal(P.configPrecios({ PRECIOS_EBAY_TOPE_DIA: '9000' }).topeDia, 4500);
  assert.equal(P.configPrecios({ PRECIOS_EBAY_TOPE_DIA: 'abc' }).topeDia, 500);
  assert.equal(P.configPrecios({}).ebayAgregados, false);
  assert.equal(P.configPrecios({ PRECIOS_EBAY_MERCADO: 'EBAY_US' }).mercado, 'EBAY_US');
  assert.equal(P.configPrecios({ PRECIOS_EBAY_MERCADO: 'cualquiera' }).mercado, 'EBAY_ES');
  const w = warnings({ BACKUP_KEY: 'x'.repeat(32), PRECIOS_EBAY_AGREGADOS: '1', EBAY_CLIENT_ID: SECRETO });
  assert.ok(w.some((s) => s.startsWith('PRECIOS_EBAY_AGREGADOS=1')));
  assert.ok(!w.join(' ').includes(SECRETO));
  assert.equal(warnings({ BACKUP_KEY: 'x'.repeat(32), ...ENV_ON }).length, 0);
});

test('vender (web y móvil) nunca lee datos de eBay: solo la fuente propia (contrato §9.5)', () => {
  const root = path.join(import.meta.dirname, '../..');
  for (const f of ['app/vender/page.tsx', 'app/m/vender/page.tsx', 'lib/movil.ts']) {
    const src = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(src, /\b(preciosDe|precioDe|preciosEnCache|PrecioEbayLinea|leerCache)\b|<PrecioRef\b|lib\/ebay/, f);
  }
  const lib = fs.readFileSync(path.join(root, 'lib/precios.ts'), 'utf8');
  const cuerpo = lib.slice(lib.indexOf('export function precioPropioDe'), lib.indexOf('\n}', lib.indexOf('export function precioPropioDe')));
  assert.ok(cuerpo.length > 30);
  assert.doesNotMatch(cuerpo, /ebay|leerCache|consultar/i);
});


test('listados: las tarjetas del mercado y de Descubrir solo leen la caché por lote; el garaje sigue solo con la fuente propia', () => {
  const root = path.join(import.meta.dirname, '../..');
  const leer = (/** @type {string} */ f) => fs.readFileSync(path.join(root, f), 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  // Nada de lo que puede llamar a eBay (precios/preciosDe/precioDe consultan si la caché ha caducado).
  const llamaEbay = /\b(preciosDe|precioDe|preciosEnCache|precioEbay|leerCache|consultar)\b|<PrecioRef\b|lib\/ebay/;
  for (const f of ['components/ShopCard.tsx', 'components/ui.tsx', 'app/mercado/page.tsx', 'app/m/mercado/page.tsx', 'app/descubrir/page.tsx']) {
    assert.doesNotMatch(leer(f), llamaEbay, f);
  }
  for (const f of ['app/mercado/page.tsx', 'app/m/mercado/page.tsx', 'app/descubrir/page.tsx']) assert.match(leer(f), /\bpreciosTarjetasDe\(/, f);
  for (const f of ['app/garaje/page.tsx', 'app/m/garaje/page.tsx']) {
    assert.doesNotMatch(leer(f), /\b(preciosTarjetasDe|preciosModelosDe|preciosDe|precioDe|preciosEnCache|leerCache|ebayVisible)\b|<PrecioRef\b|lib\/ebay/, f);
  }
  // preciosTarjetasDe y preciosModelosDe solo leen la base (caché + anuncios propios).
  const lib = fs.readFileSync(path.join(root, 'lib/precios.ts'), 'utf8');
  for (const fn of ['export function preciosTarjetasDe', 'export function preciosModelosDe']) {
    const i = lib.indexOf(fn);
    assert.ok(i >= 0, fn);
    assert.doesNotMatch(lib.slice(i, lib.indexOf('\n}', i)), /precioEbay|precios\(|consultar|ebay-api|buscar/, fn);
  }
});

// ---------- tarjetas: lectura por lote ----------
/** Cuenta las consultas preparadas mientras corre `fn`. */
function contarConsultas(/** @type {() => any} */ fn) {
  const orig = db.prepare;
  let n = 0;
  db.prepare = function (/** @type {string} */ sql) { n++; return orig.call(this, sql); };
  try { return { valor: fn(), consultas: n }; } finally { db.prepare = orig; }
}

test('tarjetas: una consulta para la caché y otra para los anuncios de toda la página; nunca llaman a eBay ni mezclan fuentes', () => {
  const t0 = new Date('2026-12-11T10:00:00Z');
  P.guardarCache(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, 'https://www.ebay.es/sch/i.html?_nkw=ficticio', t0);
  for (let s = 1; s <= 5; s++) anuncio(s, 10 + s, { car: 'c1' });   // c1 también tiene datos propios: gana eBay, sin mezclar
  for (let s = 1; s <= 5; s++) anuncio(s, 20 + s, { car: 'c2' });   // c2 solo propios
  const ids = ['c1', 'c2', 'c3', 'c1'];
  const { valor: m, consultas } = contarConsultas(() => P.preciosTarjetas(db, ids, ENV_ON, t0));
  assert.equal(consultas, 2, 'una consulta de caché y una de anuncios propios para toda la página');
  assert.equal(llamadas.length, 0, 'ninguna llamada de red');
  assert.equal(m.get('c1')?.origen, 'ebay');
  assert.deepEqual([m.get('c1')?.mediana, m.get('c1')?.muestras], [4, 5], 'la cifra de eBay no lleva nada de los anuncios propios');
  assert.equal(m.get('c2')?.origen, 'propio');
  assert.equal(m.get('c2')?.mediana, 23);
  assert.equal(m.has('c3'), false, 'sin dato, la tarjeta no enseña nada');
  // Interruptor apagado o caché caducada (6 h): eBay no aparece; queda la propia.
  assert.equal(P.preciosTarjetas(db, ids, {}, t0).get('c1')?.origen, 'propio');
  assert.equal(P.preciosTarjetas(db, ids, ENV_ON, new Date(t0.getTime() + 6 * 3_600_000)).get('c1')?.origen, 'propio');
  // Lote y uno a uno dan lo mismo.
  assert.deepEqual(P.preciosPropiosLote(db, ['c2']).get('c2'), P.precioPropio(db, 'c2'));
  assert.equal(P.leerCacheLote(db, ['c1', 'c2'], 'EBAY_ES', t0).size, 1);
});

test('propio a 90 días (ficha): solo cuentan los vendidos en esos días; los anuncios activos, siempre', () => {
  for (let s = 1; s <= 5; s++) anuncio(s, 10, { status: 'sold', soldDaysAgo: 100 });
  assert.equal(P.precioPropio(db, 'c1').origen, 'propio', 'en el último año sí cuentan');
  assert.equal(P.precioPropio(db, 'c1', { dias: 90 }).origen, 'sin_datos');
  for (let s = 6; s <= 10; s++) anuncio(s, 12);
  const p = P.precioPropio(db, 'c1', { dias: 90 });
  assert.deepEqual([p.origen, p.muestras, p.mediana], ['propio', 5, 12]);
});

// ---------- histórico de 30 días ----------
const ENV_HIST = { ...ENV_ON, PRECIOS_EBAY_HISTORICO: '1' };
const fotos = () => Number(/** @type {any} */ (db.prepare('SELECT COUNT(*) n FROM price_history').get()).n);
const DIA = 86_400_000;

test('histórico: solo con PRECIOS_EBAY_HISTORICO=1 exacto (y el interruptor general encendido)', () => {
  assert.equal(P.configPrecios(ENV_HIST).ebayHistorico, true);
  for (const v of ['', '0', 'true', ' 1', 'si']) assert.equal(P.configPrecios({ ...ENV_ON, PRECIOS_EBAY_HISTORICO: v }).ebayHistorico, false, v);
  assert.equal(P.configPrecios({ PRECIOS_EBAY_HISTORICO: '1' }).ebayHistorico, false, 'sin PRECIOS_EBAY_AGREGADOS no hay histórico');
});

test('histórico apagado: no se guarda foto y lo guardado se borra', async () => {
  const t0 = new Date('2026-12-11T10:00:00Z');
  P.guardarResultado(db, M, MARCA, P.configPrecios(ENV_ON), anuncios, null, TASAS, t0);
  assert.equal(fotos(), 0);
  P.guardarFoto(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, t0);
  assert.equal(fotos(), 1);
  // La ficha con el histórico apagado limpia en la primera visita.
  await P.precios({ db, modelo: M, marca: MARCA, env: ENV_ON, ebay: fuente(ENV_ON), ahora: t0 });
  assert.equal(fotos(), 0);
  // Con el interruptor general apagado, también.
  P.guardarFoto(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, t0);
  P.olvidarMemoria(db);
  await P.precios({ db, modelo: M, marca: MARCA, env: {}, ebay: null, ahora: t0 });
  assert.equal(fotos(), 0);
});

test('histórico encendido: una foto por día, mínimo y máximo con 2 días o más, y se borra lo que pasa de 30 días', () => {
  const cfg = P.configPrecios(ENV_HIST);
  const t0 = new Date('2026-11-01T10:00:00Z');
  P.guardarResultado(db, M, MARCA, cfg, anuncios, null, TASAS, t0);
  P.guardarResultado(db, M, MARCA, cfg, anuncios, null, TASAS, new Date(t0.getTime() + 3_600_000));
  assert.equal(fotos(), 1, 'una por día aunque se consulte dos veces');
  assert.equal(P.leerHistorico(db, 'c1', 'EBAY_ES', t0), null, 'con un solo día no se enseña');
  // Un resultado parcial (sin tasas) no deja foto ni cuenta como refresco.
  P.guardarResultado(db, M, MARCA, cfg, anuncios, null, null, new Date(t0.getTime() + DIA));
  assert.equal(fotos(), 1);
  const t29 = new Date(t0.getTime() + 29 * DIA);
  P.guardarFoto(db, 'c1', 'EBAY_ES', { min: 2, mediana: 3, max: 9, muestras: 6 }, t29);
  assert.deepEqual(P.leerHistorico(db, 'c1', 'EBAY_ES', t29), { min: 2, max: 9, dias: 2, desde: '2026-11-01', hasta: '2026-11-30' });
  assert.equal(P.leerHistorico(db, 'c2', 'EBAY_ES', t29), null, 'cada coche, lo suyo');
  assert.equal(P.leerHistorico(db, 'c1', 'EBAY_US', t29), null, 'cada mercado, lo suyo');
  // A los 30 días la primera foto se borra (también sin que nadie guarde nada: lo hace la limpieza).
  const t30 = new Date(t0.getTime() + 30 * DIA);
  P.limpiarCache(db, t30, { historico: true, forzar: true });
  assert.equal(fotos(), 1);
  assert.equal(P.leerHistorico(db, 'c1', 'EBAY_US', t30), null);
  assert.equal(P.leerHistorico(db, 'c1', 'EBAY_ES', t30), null, 'queda un solo día');
  // Al apagar el histórico se borra todo.
  P.limpiarCache(db, t30, { historico: false, forzar: true });
  assert.equal(fotos(), 0);
});

// ---------- refresco por lotes (scripts/refrescar-precios.mjs) ----------
const R = await import('../../lib/refresco-precios.mjs');

/** Catálogo ficticio para la cola: c1 y c4 comparten nombre (misma búsqueda); c1 a la venta, c2 en un garaje, c3 en
 * deseos, c5 en una lista, c6 en nada. */
function conCola(/** @type {() => Promise<void> | void} */ fn) {
  return async () => {
    db.exec(`INSERT INTO cars (id, name, year) VALUES ('c4', '''67 Camaro', 2021), ('c5', 'Quinto', NULL), ('c6', 'Sexto', NULL);
      INSERT INTO lists (id, user_id, name) VALUES (900, 5, 'Lista ficticia');
      INSERT INTO list_items (list_id, car_id) VALUES (900, 'c5');
      INSERT INTO wishlist (user_id, car_id) VALUES (3, 'c3');
      INSERT INTO garage (user_id, car_id) VALUES (2, 'c2'), (4, 'c2')`);
    anuncio(1, 5, { car: 'c1' });
    try { await fn(); } finally {
      db.exec(`DELETE FROM list_items WHERE list_id = 900; DELETE FROM lists WHERE id = 900; DELETE FROM wishlist;
        DELETE FROM cars WHERE id IN ('c4', 'c5', 'c6')`);
    }
  };
}
const ids = (/** @type {any} */ g) => g.versiones.map((/** @type {any} */ v) => v.id);

test('cola: anuncios, garajes, deseos, listas y resto; una búsqueda para las versiones con el mismo texto', conCola(() => {
  const t0 = new Date('2026-12-11T07:00:00Z');
  const { cola, total } = R.colaRefresco(db, { mercado: 'EBAY_ES', ahora: t0 });
  assert.equal(total, 5);
  assert.deepEqual(cola.map((g) => g.prioridad), ['anuncios', 'garajes', 'deseos', 'listas', 'resto']);
  assert.deepEqual(cola.map(ids), [['c1', 'c4'], ['c2'], ['c3'], ['c5'], ['c6']]);
  assert.equal(cola[1].peso, 2, 'dos garajes');
}));

test('cola: interés cada día; el resto cada 7 días si tuvo muestra y cada 30 si no; lo nunca refrescado entra ya', conCola(() => {
  const t0 = new Date('2026-12-11T07:00:00Z');
  for (const id of ['c1', 'c4', 'c2', 'c3', 'c5']) P.marcarRefresco(db, id, 'EBAY_ES', 'ok', t0);
  P.marcarRefresco(db, 'c6', 'EBAY_ES', 'pocas', t0);
  const cola = (/** @type {number} */ dias, mercado = 'EBAY_ES') => R.colaRefresco(db, { mercado, ahora: new Date(t0.getTime() + dias * DIA) }).cola.map(ids).flat();
  assert.deepEqual(cola(0.5), []);
  assert.deepEqual(cola(1 - 1 / 24), ['c1', 'c4', 'c2', 'c3', 'c5'], 'una hora antes también vale (holgura del temporizador)');
  assert.deepEqual(cola(7), ['c1', 'c4', 'c2', 'c3', 'c5'], 'c6 no tuvo muestra: espera a los 30 días');
  assert.deepEqual(cola(30), ['c1', 'c4', 'c2', 'c3', 'c5', 'c6']);
  P.marcarRefresco(db, 'c6', 'EBAY_ES', 'ok', t0);
  assert.deepEqual(cola(7), ['c1', 'c4', 'c2', 'c3', 'c5', 'c6'], 'con muestra, cada 7 días');
  assert.equal(cola(0.5, 'EBAY_US').length, 6, 'otro mercado lleva su propio registro');
  db.exec("DELETE FROM price_refresh WHERE car_id = 'c4'");
  assert.deepEqual(cola(0.5), ['c1', 'c4'], 'una versión nunca refrescada hace entrar a su grupo');
}));

const ENV_LOTE = { ...ENV_ON, PRECIOS_EBAY_TOPE_DIA: '4', PRECIOS_EBAY_RESERVA_FICHAS: '2' };

test('refresco: una búsqueda por grupo, resultado por versión, y para dejando la reserva para las fichas', conCola(async () => {
  const t0 = new Date('2026-12-11T07:00:00Z');
  const r = await R.ejecutarRefresco({ db, env: ENV_LOTE, ebay: fuente(ENV_LOTE), ahora: t0 });
  assert.equal(r.presupuesto, 2);
  assert.deepEqual([r.llamadas, r.parado, r.pendientes, r.versionesActualizadas], [2, 'tope', 3, 3]);
  assert.equal(r.conMuestra + r.pocas, 3);
  assert.equal(busquedas(), 2, 'c1 y c4 comparten una sola búsqueda');
  assert.equal(P.llamadasHoy(db, 'ebay_browse', t0), 2);
  const filas = /** @type {any[]} */ (db.prepare("SELECT car_id, url FROM price_cache WHERE source = 'ebay' ORDER BY car_id").all());
  assert.deepEqual(filas.map((f) => f.car_id), ['c1', 'c2', 'c4']);
  assert.ok(filas.every((f) => f.url?.startsWith('https://')), 'cada versión con su enlace a eBay');
  assert.equal(Number(/** @type {any} */ (db.prepare('SELECT COUNT(*) n FROM price_refresh').get()).n), 3);
  assert.equal(fotos(), 0, 'sin PRECIOS_EBAY_HISTORICO no se guarda histórico');
  // La reserva queda para las fichas: abrir c3 sí consulta.
  const c3 = await P.precios({ db, modelo: { id: 'c3', name: 'Tercero' }, marca: MARCA, env: ENV_LOTE, ebay: fuente(ENV_LOTE), ahora: t0 });
  assert.notEqual(c3.ebay.motivo, 'tope');
  assert.equal(P.llamadasHoy(db, 'ebay_browse', t0), 3);
  // Segunda pasada el mismo día: el presupuesto del refresco ya se ha gastado.
  const r2 = await R.ejecutarRefresco({ db, env: ENV_LOTE, ebay: fuente(ENV_LOTE), ahora: t0 });
  assert.deepEqual([r2.presupuesto, r2.llamadas, r2.parado], [0, 0, 'tope']);
  // Con el histórico encendido, cada versión refrescada deja su foto del día.
  db.exec('DELETE FROM price_calls; DELETE FROM price_refresh');
  const env = { ...ENV_HIST, PRECIOS_EBAY_TOPE_DIA: '100' };
  const r3 = await R.ejecutarRefresco({ db, env, ebay: fuente(env), limite: 1, ahora: t0 });
  assert.deepEqual([r3.llamadas, r3.parado], [1, 'limite']);
  assert.equal(fotos(), r3.conMuestra);
}));

test('refresco: para tras 3 errores seguidos; sin claves, sin tasas o apagado no gasta cupo', conCola(async () => {
  const t0 = new Date('2026-12-11T07:00:00Z');
  const roto = async (/** @type {string} */ url, /** @type {any} */ init) => {
    llamadas.push({ url: String(url), init });
    if (String(url).includes('/oauth2/token')) return Response.json({ access_token: 'token-ficticio', expires_in: 7200 });
    return new Response('fallo ficticio', { status: 500 });
  };
  const log = await consola(async () => {
    const r = await R.ejecutarRefresco({ db, env: ENV_ON, ebay: fuente(ENV_ON, TASAS, roto), ahora: t0 });
    assert.deepEqual([r.llamadas, r.errores, r.parado], [3, 3, 'errores']);
    assert.ok(!R.textoResumen(r).includes(SECRETO));
  });
  assert.ok(!log.join(' ').includes(SECRETO) && !log.join(' ').includes('token-ficticio'));
  assert.equal(Number(/** @type {any} */ (db.prepare("SELECT COUNT(*) n FROM price_cache WHERE status = 'error'").get()).n), 4, 'c1, c4, c2 y c3 quedan como fallo 15 min');
  assert.equal(Number(/** @type {any} */ (db.prepare('SELECT COUNT(*) n FROM price_refresh').get()).n), 0, 'un fallo no cuenta como refresco');

  db.exec('DELETE FROM price_calls'); llamadas = [];
  const sinClaves = await R.ejecutarRefresco({ db, env: { PRECIOS_EBAY_AGREGADOS: '1' }, ebay: fuente({}), ahora: t0 });
  assert.equal(sinClaves.parado, 'sin_fuente');
  const sinTasas = await R.ejecutarRefresco({ db, env: ENV_ON, ebay: fuente(ENV_ON, /** @type {any} */ (null)), ahora: t0 });
  assert.equal(sinTasas.parado, 'sin_tasas');
  assert.equal(busquedas(), 0);
  assert.equal(P.llamadasHoy(db, 'ebay_browse', t0), 0);

  // Apagado: no consulta y borra caché, registro de refrescos e histórico.
  P.guardarCache(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, null, t0);
  P.marcarRefresco(db, 'c1', 'EBAY_ES', 'ok', t0);
  P.guardarFoto(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, t0);
  const apagado = await R.ejecutarRefresco({ db, env: {}, ebay: fuente(ENV_ON), ahora: t0 });
  assert.equal(apagado.parado, 'apagado');
  const n = /** @type {any} */ (db.prepare("SELECT (SELECT COUNT(*) FROM price_cache WHERE source = 'ebay') c, (SELECT COUNT(*) FROM price_refresh) r, (SELECT COUNT(*) FROM price_history) h").get());
  assert.deepEqual([n.c, n.r, n.h], [0, 0, 0]);
  assert.equal(busquedas(), 0);
}));

test('refresco --dry-run: no llama a nada ni escribe; dice cuántas búsquedas haría', conCola(async () => {
  const t0 = new Date('2026-12-11T07:00:00Z');
  const foto = () => JSON.stringify(db.prepare("SELECT (SELECT COUNT(*) FROM price_cache) c, (SELECT COUNT(*) FROM price_calls) k, (SELECT COUNT(*) FROM price_refresh) r, (SELECT COUNT(*) FROM price_history) h").get());
  P.guardarFoto(db, 'c1', 'EBAY_ES', { min: 3, mediana: 4, max: 5, muestras: 5 }, t0);
  const antes = foto();
  const r = await R.ejecutarRefresco({ db, env: ENV_LOTE, ebay: fuente(ENV_LOTE), dryRun: true, ahora: t0 });
  assert.deepEqual([r.modo, r.llamadas, r.pendientes, r.parado], ['dry-run', 2, 3, 'tope']);
  assert.deepEqual(r.cola.porPrioridad, { anuncios: 1, garajes: 1, deseos: 1, listas: 1, resto: 1 });
  const l = await R.ejecutarRefresco({ db, env: { ...ENV_ON, PRECIOS_EBAY_TOPE_DIA: '100' }, dryRun: true, limite: 1, ahora: t0 });
  assert.deepEqual([l.llamadas, l.parado], [1, 'limite']);
  const todo = await R.ejecutarRefresco({ db, env: { ...ENV_ON, PRECIOS_EBAY_TOPE_DIA: '100' }, dryRun: true, ahora: t0 });
  assert.deepEqual([todo.llamadas, todo.pendientes, todo.parado], [5, 0, null]);
  // Apagado en dry-run tampoco borra nada.
  assert.equal((await R.ejecutarRefresco({ db, env: {}, dryRun: true, ahora: t0 })).parado, 'apagado');
  assert.equal(llamadas.length, 0, 'ninguna llamada de red');
  assert.equal(foto(), antes, 'no escribe nada');
  assert.match(R.textoResumen(r), /Haría 2 búsquedas; quedarían 3/);
}));

test('el guion: --dry-run termina con 0 y no imprime claves; una opción desconocida sale con 1', async () => {
  const { spawnSync } = await import('node:child_process');
  const otra = fs.mkdtempSync(path.join(import.meta.dirname, '../../trabajo/_pruebas/precios-guion-'));
  try {
    const script = path.join(import.meta.dirname, '../../scripts/refrescar-precios.mjs');
    const env = { ...process.env, DATA_DIR: otra, ...ENV_ON };
    const ok = spawnSync(process.execPath, [script, '--dry-run'], { env, encoding: 'utf8', timeout: 60_000 });
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /dry-run/);
    assert.ok(!(ok.stdout + ok.stderr).includes(SECRETO));
    const mal = spawnSync(process.execPath, [script, '--de-verdad'], { env, encoding: 'utf8', timeout: 60_000 });
    assert.equal(mal.status, 1);
  } finally {
    fs.rmSync(otra, { recursive: true, force: true });
  }
});

test('configuración: reserva para las fichas (por defecto la mitad del tope, nunca más que el tope)', () => {
  assert.equal(P.configPrecios({}).reservaFichas, 250);
  assert.equal(P.configPrecios({ PRECIOS_EBAY_RESERVA_FICHAS: '100' }).reservaFichas, 100);
  assert.equal(P.configPrecios({ PRECIOS_EBAY_RESERVA_FICHAS: '0' }).reservaFichas, 0);
  assert.equal(P.configPrecios({ PRECIOS_EBAY_TOPE_DIA: '40', PRECIOS_EBAY_RESERVA_FICHAS: '9999' }).reservaFichas, 40);
  for (const v of ['abc', '-1', '']) assert.equal(P.configPrecios({ PRECIOS_EBAY_RESERVA_FICHAS: v }).reservaFichas, 250, v);
});
