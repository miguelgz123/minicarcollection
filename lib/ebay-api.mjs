// Cliente de la Browse API oficial de eBay (anuncios activos). Nada de leer páginas de eBay ni de otra web.
//
// - Token de aplicación (OAuth «client credentials») con EBAY_CLIENT_ID y EBAY_CLIENT_SECRET. Sin las dos claves no
//   se llama a nada y se devuelve «sin_fuente». Las claves y el token no se imprimen ni se registran nunca.
// - De cada anuncio solo se queda título, precio, moneda, condición, forma de compra y si es de variantes: lo justo
//   para calcular. Los anuncios no se guardan (lib/precios-core.mjs guarda solo el resumen durante 6 h).
// - La marca llega como parámetro: este archivo no supone «Hot Wheels».
//
// Documentación consultada el 2026-12-09: developer.ebay.com/develop/api/buy/browse_api.md (scope, límite 200,
// cabecera de mercado, campos de ItemSummary). La dirección del token es la de la guía de OAuth de eBay; no se ha
// podido abrir esa página (403) y queda sin verificar hasta la primera llamada con claves.

const API = 'https://api.ebay.com';
const TOKEN_URL = `${API}/identity/v1/oauth2/token`;
const SEARCH_URL = `${API}/buy/browse/v1/item_summary/search`;
const SCOPE = 'https://api.ebay.com/oauth/api_scope';
const TIMEOUT_MS = 8000;

/** Dominio de cada mercado, para el enlace «ver en eBay». */
const HOSTS = /** @type {Record<string, string>} */ ({
  EBAY_ES: 'www.ebay.es', EBAY_US: 'www.ebay.com', EBAY_GB: 'www.ebay.co.uk', EBAY_DE: 'www.ebay.de',
  EBAY_FR: 'www.ebay.fr', EBAY_IT: 'www.ebay.it',
});

/** @typedef {typeof fetch} Fetch */
/** @typedef {import('./precios-core.mjs').Anuncio} Anuncio */
/** @typedef {import('./precios-core.mjs').Modelo} Modelo */

/** ¿Hay claves? No dice cuáles. @param {Record<string, string | undefined>} env */
export const ebayConfigurado = (env) => !!(env.EBAY_CLIENT_ID?.trim() && env.EBAY_CLIENT_SECRET?.trim());

/** Texto de búsqueda: marca + nombre del modelo. Año y color se comprueban después, en el emparejado. @param {string} marca @param {Modelo} m */
export const textoBusqueda = (marca, m) => [marca, m.name].map((s) => String(s ?? '').trim()).filter(Boolean).join(' ').slice(0, 100);

/** Enlace a la misma búsqueda en la web de eBay (para «ver los anuncios en eBay»). @param {string} marca @param {Modelo} m @param {string} mercado */
export function enlaceBusqueda(marca, m, mercado) {
  const p = new URLSearchParams({ _nkw: [marca, m.name, m.year ?? ''].filter(Boolean).join(' ') });
  return `https://${HOSTS[mercado] ?? HOSTS.EBAY_ES}/sch/i.html?${p}`;
}

/** Token de aplicación en memoria: se pide uno nuevo un minuto antes de que caduque. */
let token = /** @type {{ valor: string, hasta: number } | null} */ (null);

/** Para las pruebas: olvida el token guardado. */
export const olvidarToken = () => { token = null; };

/**
 * Registro de un fallo para poder diagnosticarlo: solo el estado HTTP o el nombre del error. Nunca la URL, las
 * cabeceras, el cuerpo ni el mensaje del error (podrían llevar el token o las claves). @param {string} que
 */
const avisar = (que) => console.warn(`[precios] ${que}`);
/** @param {unknown} e */
const nombreError = (e) => (e instanceof Error ? e.name : 'error');

/**
 * @param {Record<string, string | undefined>} env @param {Fetch} f
 * @returns {Promise<string | null>}
 */
async function tokenApp(env, f) {
  if (token && token.hasta > Date.now()) return token.valor;
  const basic = Buffer.from(`${env.EBAY_CLIENT_ID?.trim()}:${env.EBAY_CLIENT_SECRET?.trim()}`).toString('base64');
  const res = await f(TOKEN_URL, {
    method: 'POST',
    headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', scope: SCOPE }).toString(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) { avisar(`token de eBay: HTTP ${res.status}`); return null; }
  const j = /** @type {{ access_token?: string, expires_in?: number }} */ (await res.json());
  if (!j.access_token) { avisar('token de eBay: respuesta sin access_token'); return null; }
  token = { valor: j.access_token, hasta: Date.now() + Math.max(60, (j.expires_in ?? 3600) - 60) * 1000 };
  return token.valor;
}

/**
 * Reduce un ItemSummary de eBay a lo que necesita el cálculo.
 * @param {any} it @returns {Anuncio | null}
 */
export function aAnuncio(it) {
  const valor = Number(it?.price?.value);
  if (!it || typeof it.title !== 'string' || !Number.isFinite(valor)) return null;
  return {
    titulo: it.title,
    valor,
    moneda: String(it.price?.currency ?? ''),
    condicionId: it.conditionId != null ? String(it.conditionId) : null,
    opciones: Array.isArray(it.buyingOptions) ? it.buyingOptions.map(String) : [],
    grupo: it.itemGroupType ? String(it.itemGroupType) : null,
  };
}

/**
 * Anuncios activos de eBay para un modelo de una marca. Una sola llamada de búsqueda (hasta 200 resultados, solo
 * «Cómpralo ya»). Nunca lanza.
 * @param {{ marca: string, modelo: Modelo, mercado: string, env: Record<string, string | undefined>, fetch?: Fetch }} a
 * @returns {Promise<{ estado: 'ok', anuncios: Anuncio[], enlace: string } | { estado: 'sin_fuente' | 'error' }>}
 */
export async function buscarActivos({ marca, modelo, mercado, env, fetch: f = globalThis.fetch }) {
  if (!ebayConfigurado(env)) return { estado: 'sin_fuente' };
  const q = textoBusqueda(marca, modelo);
  if (!q || !marca?.trim()) return { estado: 'error' };
  try {
    const tk = await tokenApp(env, f);
    if (!tk) return { estado: 'error' };
    const p = new URLSearchParams({ q, limit: '200', filter: 'buyingOptions:{FIXED_PRICE}' });
    const res = await f(`${SEARCH_URL}?${p}`, {
      headers: { Authorization: `Bearer ${tk}`, 'X-EBAY-C-MARKETPLACE-ID': mercado, Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 401) olvidarToken();
    if (!res.ok) { avisar(`búsqueda en eBay: HTTP ${res.status}`); return { estado: 'error' }; }
    const j = /** @type {{ itemSummaries?: unknown[] }} */ (await res.json());
    const anuncios = (j.itemSummaries ?? []).map(aAnuncio).filter((a) => a != null);
    return { estado: 'ok', anuncios, enlace: enlaceBusqueda(marca, modelo, mercado) };
  } catch (e) {
    avisar(`búsqueda en eBay: ${nombreError(e)}`);
    return { estado: 'error' };
  }
}

/** Tipos de referencia diarios del Banco Central Europeo (gratuitos). Nunca lanza. */
export const BCE_URL = 'https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';

/** @param {Fetch} [f] @returns {Promise<string | null>} */
export async function descargarTasasBce(f = globalThis.fetch) {
  try {
    const res = await f(BCE_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) { avisar(`tasas del BCE: HTTP ${res.status}`); return null; }
    return await res.text();
  } catch (e) {
    avisar(`tasas del BCE: ${nombreError(e)}`);
    return null;
  }
}
