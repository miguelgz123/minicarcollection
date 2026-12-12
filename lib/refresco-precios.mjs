// Refresco por lotes de la caché de eBay (lo lanza scripts/refrescar-precios.mjs, una vez al día).
//
// Por qué existe: las tarjetas de los listados solo LEEN la caché (nunca llaman a eBay) y la ficha solo consulta
// cuando alguien la abre. Este refresco llena la caché de antemano, por orden de interés, sin pasar del tope diario
// y dejando una reserva de llamadas para las fichas (PRECIOS_EBAY_RESERVA_FICHAS).
//
// Una búsqueda por MODELO, no por versión: la búsqueda de eBay es marca + nombre (textoBusqueda), sin año ni color,
// así que todas las versiones con el mismo texto exacto harían la MISMA consulta. Se hace una y su resultado se
// resume por separado para cada versión con calcularEbay (que empareja año, color y referencia de cada una): no se
// pierde precisión respecto a consultar versión a versión. No se agrupa por `casting`: dos versiones del mismo
// casting pueden llamarse distinto y su búsqueda no sería la misma. El límite de 200 resultados por búsqueda es el
// mismo en los dos casos.
//
// Prioridad (de más a menos): coches con anuncios activos en Mini Car Collection, en algún garaje, en alguna lista
// de deseos, en alguna lista; luego el resto. No hay dato de «vistos recientemente» (no se guarda), así que no cuenta.
// Cada cuánto: los de interés (los cuatro primeros grupos), cada día; los que tuvieron muestra la última vez, cada
// 7 días; los demás (pocas muestras), cada 30. Lo nunca refrescado entra siempre. Ojo: la caché vale CADUCIDAD_H
// (6 h, contrato de eBay §8.1.3), así que las tarjetas solo enseñan lo refrescado en las últimas 6 h; los niveles de
// 7 y 30 días sirven para repartir el cupo, no para enseñar datos viejos.
import { enlaceBusqueda, textoBusqueda } from './ebay-api.mjs';
import { configPrecios, guardarFallo, guardarResultado, limpiarCache, llamadasHoy, reservarLlamada } from './precios-core.mjs';

/** @typedef {import('./precios-core.mjs').Db} Db */
/** @typedef {import('./precios-core.mjs').Modelo} Modelo */
/** @typedef {import('./precios-core.mjs').FuenteEbay} FuenteEbay */

const MARCA_POR_DEFECTO = 'Hot Wheels';
/** Margen para que un refresco diario lanzado a la misma hora no se salte un día por unos minutos. */
const HOLGURA_MS = 2 * 3_600_000;
const DIA_MS = 86_400_000;
export const INTERVALO_DIAS = { interes: 1, conMuestra: 7, sinMuestra: 30 };
export const PRIORIDADES = /** @type {const} */ (['anuncios', 'garajes', 'deseos', 'listas', 'resto']);

/**
 * @typedef {{ marca: string, texto: string, versiones: Modelo[], prioridad: typeof PRIORIDADES[number], peso: number,
 *   intervaloDias: number, ultimo: string | null }} Grupo
 */

/**
 * La cola de hoy: grupos de versiones que comparten búsqueda, solo los que toca refrescar, por orden de prioridad.
 * Solo lee la base. @param {Db} db @param {{ mercado: string, ahora?: Date }} o @returns {{ cola: Grupo[], total: number }}
 */
export function colaRefresco(db, { mercado, ahora = new Date() }) {
  const filas = /** @type {any[]} */ (db.prepare(`
    SELECT c.id, c.name, c.year, c.color, c.toy_number, c.maker, c.maker_ref,
      COALESCE(a.n, 0) anuncios, COALESCE(g.n, 0) garajes, COALESCE(w.n, 0) deseos, COALESCE(l.n, 0) listas,
      r.last_at, r.status
    FROM cars c
    LEFT JOIN (SELECT car_id, COUNT(*) n FROM listings WHERE status = 'active' GROUP BY car_id) a ON a.car_id = c.id
    LEFT JOIN (SELECT car_id, COUNT(DISTINCT user_id) n FROM garage GROUP BY car_id) g ON g.car_id = c.id
    LEFT JOIN (SELECT car_id, COUNT(*) n FROM wishlist GROUP BY car_id) w ON w.car_id = c.id
    LEFT JOIN (SELECT car_id, COUNT(*) n FROM list_items GROUP BY car_id) l ON l.car_id = c.id
    LEFT JOIN price_refresh r ON r.car_id = c.id AND r.market = ?
    ORDER BY c.id`).all(mercado));

  /** @type {Map<string, { marca: string, texto: string, versiones: Modelo[], cuenta: Record<string, number>, ultimo: string | null, nunca: boolean, conMuestra: boolean }>} */
  const grupos = new Map();
  for (const f of filas) {
    const marca = String(f.maker ?? '').trim() || MARCA_POR_DEFECTO;
    /** @type {Modelo} */
    const m = { id: f.id, name: f.name, year: f.year, color: f.color, toy_number: f.maker_ref || f.toy_number };
    const texto = textoBusqueda(marca, m);
    if (!texto) continue;
    const key = `${marca}\u0000${texto}`;
    let g = grupos.get(key);
    if (!g) grupos.set(key, (g = { marca, texto, versiones: [], cuenta: { anuncios: 0, garajes: 0, deseos: 0, listas: 0 }, ultimo: null, nunca: false, conMuestra: false }));
    g.versiones.push(m);
    for (const k of ['anuncios', 'garajes', 'deseos', 'listas']) g.cuenta[k] += Number(f[k]);
    // El grupo se refrescó cuando se refrescó su versión más atrasada; si alguna no lo ha sido nunca, entra ya.
    if (f.last_at == null) g.nunca = true;
    else if (g.ultimo == null || f.last_at < g.ultimo) g.ultimo = f.last_at;
    if (f.status === 'ok') g.conMuestra = true;
  }

  /** @type {Grupo[]} */
  const cola = [];
  for (const g of grupos.values()) {
    const prioridad = /** @type {Grupo['prioridad']} */ (PRIORIDADES.find((p) => p !== 'resto' && g.cuenta[p] > 0) ?? 'resto');
    const intervaloDias = prioridad !== 'resto' ? INTERVALO_DIAS.interes : g.conMuestra ? INTERVALO_DIAS.conMuestra : INTERVALO_DIAS.sinMuestra;
    const ultimo = g.nunca ? null : g.ultimo;
    const toca = ultimo == null || ahora.getTime() - Date.parse(ultimo) >= intervaloDias * DIA_MS - HOLGURA_MS;
    if (!toca) continue;
    cola.push({ marca: g.marca, texto: g.texto, versiones: g.versiones, prioridad, peso: prioridad === 'resto' ? 0 : g.cuenta[prioridad], intervaloDias, ultimo });
  }
  // Prioridad; dentro de ella, más interés primero; luego lo más atrasado (lo nunca refrescado, antes); luego el texto.
  cola.sort((a, b) => PRIORIDADES.indexOf(a.prioridad) - PRIORIDADES.indexOf(b.prioridad) || b.peso - a.peso
    || (a.ultimo ?? '').localeCompare(b.ultimo ?? '') || a.texto.localeCompare(b.texto));
  return { cola, total: grupos.size };
}

/**
 * @typedef {{
 *   modo: 'dry-run' | 'real', mercado: string, historico: boolean, topeDia: number, reservaFichas: number,
 *   llamadasHoyAntes: number, presupuesto: number,
 *   cola: { grupos: number, versiones: number, gruposTotales: number, porPrioridad: Record<string, number> },
 *   llamadas: number, versionesActualizadas: number, conMuestra: number, pocas: number, errores: number,
 *   pendientes: number, parado: null | 'apagado' | 'sin_fuente' | 'sin_tasas' | 'tope' | 'errores' | 'limite'
 * }} Resumen
 */

/**
 * Refresca la cola de hoy hasta el tope (menos la reserva para las fichas), hasta `limite` búsquedas o hasta
 * `maxErrores` errores seguidos. Con `dryRun` no llama a nada ni escribe nada: solo dice qué haría.
 * Nunca devuelve claves ni URLs con claves.
 * @param {{ db: Db, env: Record<string, string | undefined>, ebay?: FuenteEbay | null, dryRun?: boolean,
 *   maxErrores?: number, limite?: number, ahora?: Date }} o
 * @returns {Promise<Resumen>}
 */
export async function ejecutarRefresco({ db, env, ebay = null, dryRun = false, maxErrores = 3, limite = Infinity, ahora = new Date() }) {
  const cfg = configPrecios(env);
  const hoy = llamadasHoy(db, 'ebay_browse', ahora);
  const techo = Math.max(0, cfg.topeDia - cfg.reservaFichas);
  /** @type {Resumen} */
  const out = {
    modo: dryRun ? 'dry-run' : 'real', mercado: cfg.mercado, historico: cfg.ebayHistorico, topeDia: cfg.topeDia,
    reservaFichas: cfg.reservaFichas, llamadasHoyAntes: hoy, presupuesto: Math.max(0, techo - hoy),
    cola: { grupos: 0, versiones: 0, gruposTotales: 0, porPrioridad: Object.fromEntries(PRIORIDADES.map((p) => [p, 0])) },
    llamadas: 0, versionesActualizadas: 0, conMuestra: 0, pocas: 0, errores: 0, pendientes: 0, parado: null,
  };

  if (!cfg.ebayAgregados) {
    // Apagado: no se consulta nada y se borra lo guardado de eBay (caché, registro de refrescos e histórico).
    if (!dryRun) limpiarCache(db, ahora, { todo: true, historico: false, forzar: true });
    out.parado = 'apagado';
    return out;
  }

  const { cola, total } = colaRefresco(db, { mercado: cfg.mercado, ahora });
  out.cola = { grupos: cola.length, versiones: cola.reduce((n, g) => n + g.versiones.length, 0), gruposTotales: total, porPrioridad: out.cola.porPrioridad };
  for (const g of cola) out.cola.porPrioridad[g.prioridad]++;
  out.pendientes = cola.length;

  if (!cfg.hayClaves || (!dryRun && !ebay)) { out.parado = 'sin_fuente'; return out; }
  if (dryRun) {
    // Lo que haría: tantas búsquedas como quepan en el presupuesto (y en el límite).
    const n = Math.min(cola.length, out.presupuesto, limite);
    out.pendientes = cola.length - n;
    out.parado = n < cola.length ? (n >= limite ? 'limite' : 'tope') : null;
    out.llamadas = n;
    return out;
  }

  const fuente = /** @type {FuenteEbay} */ (ebay);
  limpiarCache(db, ahora, { todo: false, historico: cfg.ebayHistorico, forzar: true });
  if (!cola.length) return out;
  // Sin tasas solo saldría un resultado parcial (anuncios en euros, guardado 15 min): no compensa gastar cupo.
  const tasas = await fuente.tasas().catch(() => null);
  if (tasas == null) { out.parado = 'sin_tasas'; return out; }

  let seguidos = 0;
  for (const g of cola) {
    if (out.llamadas >= limite) { out.parado = 'limite'; break; }
    if (!reservarLlamada(db, 'ebay_browse', techo, ahora)) { out.parado = 'tope'; break; }
    out.llamadas++;
    out.pendientes--;
    /** @type {Awaited<ReturnType<FuenteEbay['buscar']>>} */
    let res;
    try {
      res = await fuente.buscar({ marca: g.marca, modelo: g.versiones[0], mercado: cfg.mercado });
    } catch {
      res = { estado: 'error' };
    }
    if (res.estado === 'sin_fuente') { out.parado = 'sin_fuente'; break; }
    if (res.estado !== 'ok') {
      out.errores++;
      for (const v of g.versiones) guardarFallo(db, v.id, cfg.mercado, ahora);
      if (++seguidos >= maxErrores) { out.parado = 'errores'; break; }
      continue;
    }
    seguidos = 0;
    for (const v of g.versiones) {
      const r = guardarResultado(db, v, g.marca, cfg, res.anuncios, enlaceBusqueda(g.marca, v, cfg.mercado), tasas, ahora);
      out.versionesActualizadas++;
      if (r.mediana != null) out.conMuestra++;
      else out.pocas++;
    }
  }
  return out;
}

/** El resumen en texto, para la consola. Sin claves. @param {Resumen} r */
export function textoResumen(r) {
  const p = r.cola.porPrioridad;
  const motivo = {
    apagado: r.modo === 'dry-run'
      ? 'PRECIOS_EBAY_AGREGADOS no está a 1: no se consultaría eBay y se borraría lo guardado'
      : 'PRECIOS_EBAY_AGREGADOS no está a 1: no se consulta eBay y se ha borrado lo guardado',
    sin_fuente: 'faltan EBAY_CLIENT_ID / EBAY_CLIENT_SECRET (o eBay no los acepta)',
    sin_tasas: 'no hay tasas del BCE: no se gasta cupo en resultados parciales',
    tope: 'se ha llegado al tope del día (menos la reserva para las fichas)',
    errores: 'errores seguidos: se para para no gastar cupo',
    limite: 'se ha llegado al límite pedido (--limite)',
  };
  return [
    `Refresco de precios de eBay (${r.modo}) · mercado ${r.mercado} · histórico ${r.historico ? 'encendido' : 'apagado'}`,
    `Cupo: tope ${r.topeDia}/día, reserva para fichas ${r.reservaFichas}, llamadas hoy antes de empezar ${r.llamadasHoyAntes}, disponibles ${r.presupuesto}`,
    `Cola: ${r.cola.grupos} búsquedas (${r.cola.versiones} versiones) de ${r.cola.gruposTotales} · anuncios ${p.anuncios}, garajes ${p.garajes}, deseos ${p.deseos}, listas ${p.listas}, resto ${p.resto}`,
    r.modo === 'dry-run'
      ? `Haría ${r.llamadas} búsquedas; quedarían ${r.pendientes} para otro día.`
      : `Hechas ${r.llamadas} búsquedas · ${r.versionesActualizadas} versiones (con muestra ${r.conMuestra}, pocas ${r.pocas}) · errores ${r.errores} · pendientes ${r.pendientes}`,
    r.parado ? `Parado: ${motivo[r.parado]}.` : 'Terminado.',
  ].join('\n');
}
