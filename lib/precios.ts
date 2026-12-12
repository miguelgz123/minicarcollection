import { db } from './db';
import { buscarActivos, descargarTasasBce } from './ebay-api.mjs';
import { configPrecios, elegir, guardarTasas, HISTORICO_DIAS, leerCache, leerHistorico, leerTasas, leerTasasBce, MIN_MUESTRAS, precioPropio, precios, preciosTarjetas, sinDatos, type FuenteEbay, type Modelo, type Precio } from './precios-core.mjs';

// Precio de mercado de un coche para las páginas. Es la ÚNICA vía para enseñar un precio de referencia:
//   origen 'ebay'      → precio pedido en anuncios activos de eBay (solo con PRECIOS_EBAY_AGREGADOS=1 y claves)
//   origen 'propio'    → precio público de anuncios vendidos y activos de Mini Car Collection, uno por vendedor
//                        (mínimo y máximo solo con 10 muestras o más; nunca el precio negociado de un trato)
//   origen 'demo'      → modelo de demostración de lib/pricing.mjs; solo si se pide con { demo: true }
//   origen 'sin_datos' → menos de 5 muestras válidas: se enseña «sin datos suficientes», nunca una cifra
// Las dos fuentes reales no se mezclan nunca en una misma cifra.

export type { Precio, Origen } from './precios-core.mjs';

/**
 * Lo mínimo que hace falta del coche. `brand` del catálogo es la marca del coche REAL (Porsche, Ford): no se usa aquí.
 * La del juguete es `maker` (migración v5) y la referencia del fabricante, `maker_ref` (si no, `toy_number`).
 */
export type CochePrecio = Modelo & { maker?: string | null; maker_ref?: string | null };

/** Marca del juguete que se busca en eBay si la ficha no trae `maker` (fichas antiguas anteriores a la migración v5). */
const MARCA_POR_DEFECTO = 'Hot Wheels';

const fuenteEbay: FuenteEbay = {
  buscar: ({ marca, modelo, mercado }) => buscarActivos({ marca, modelo, mercado, env: process.env }),
  tasas: async () => {
    const hoy = leerTasas(db);
    if (hoy) return hoy;
    const xml = await descargarTasasBce();
    const t = xml ? leerTasasBce(xml) : null;
    if (!t || !Object.keys(t).length) return null;
    guardarTasas(db, t);
    return t;
  },
};

/**
 * Las dos fuentes por separado (para enseñar dos bloques, cada uno con su etiqueta). Dos visitas a la misma ficha a
 * la vez, aunque pidan distinto `packaging`, comparten una sola consulta a eBay (lo hace precios-core por
 * `car_id|marca|mercado`); `packaging` solo filtra la fuente propia.
 * @param opts.marca marca del juguete (Hot Wheels, Matchbox…); sin ella, la de `coche.maker`, y si no, Hot Wheels.
 */
export function preciosDe(coche: CochePrecio, opts: { marca?: string | null; packaging?: string } = {}): Promise<{ ebay: Precio; propio: Precio }> {
  const marca = opts.marca?.trim() || coche.maker?.trim() || MARCA_POR_DEFECTO;
  const modelo: Modelo = { ...coche, toy_number: coche.maker_ref || coche.toy_number };
  return precios({ db, modelo, marca, env: process.env, ebay: fuenteEbay, packaging: opts.packaging });
}

/**
 * El precio que se enseña de un coche, con su origen: eBay si está permitido y hay muestra; si no, el propio; si no,
 * «sin datos suficientes». Con `demo: true` (solo para demostraciones) devuelve el modelo de demostración marcado
 * como 'demo' cuando no hay nada real.
 */
export async function precioDe(coche: CochePrecio, opts: { marca?: string | null; packaging?: string; demo?: boolean } = {}): Promise<Precio> {
  return elegir(await preciosDe(coche, opts), coche, { demo: opts.demo });
}

/**
 * Las dos fuentes SIN llamar a eBay: la propia (solo SQL) y lo que haya en la caché de eBay. Para listas (garaje,
 * mercado), donde una visita no puede provocar decenas de consultas. Con el interruptor apagado, eBay queda
 * 'sin_datos' con motivo 'apagado' y no se enseña.
 */
export function preciosEnCache(coche: Pick<CochePrecio, 'id'>, opts: { packaging?: string } = {}): { ebay: Precio; propio: Precio } {
  const cfg = configPrecios(process.env);
  const propio = precioPropio(db, coche.id, { packaging: opts.packaging });
  const ebay = !cfg.ebayAgregados ? sinDatos({ motivo: 'apagado' })
    : !cfg.hayClaves ? sinDatos({ motivo: 'sin_fuente' })
    : leerCache(db, coche.id, cfg.mercado) ?? sinDatos({ motivo: 'sin_fuente', fuente: null });
  return { ebay, propio };
}

/**
 * Solo el precio propio (anuncios de Mini Car Collection). Es lo único que puede usar la página de vender: el
 * contrato con eBay (§9.5) no permite usar sus datos para fijar el precio de un anuncio.
 */
export function precioPropioDe(coche: Pick<CochePrecio, 'id'>, opts: { packaging?: string } = {}): Precio {
  return precioPropio(db, coche.id, { packaging: opts.packaging });
}

/**
 * La cifra de las tarjetas de un listado (catálogo, mercado…), para TODA la página de una vez y SIN llamar a eBay:
 * lee la caché de eBay (solo con el interruptor encendido y claves) y los anuncios propios, una consulta por fuente.
 * Por coche, una sola fuente (eBay si hay resumen válido; si no, la propia). Los coches sin dato no vienen: la tarjeta
 * no enseña nada. No vale para la página de vender (§9.5 del contrato de eBay): ahí solo precioPropioDe.
 */
export function preciosTarjetasDe(ids: string[]): Map<string, Precio> {
  return preciosTarjetas(db, ids, process.env);
}

/** Cifra de la tarjeta de un modelo con varias versiones: medianas de sus versiones, siempre de UNA sola fuente. */
export type PrecioModelo = { origen: 'ebay' | 'propio'; desde: number; hasta: number; versiones: number; datosDeEjemplo?: boolean };

/**
 * Para las tarjetas de modelo (varias versiones juntas), a partir de lo que ya ha leído preciosTarjetasDe: si alguna
 * versión tiene dato de eBay, solo cuentan las de eBay; si no, las propias. Nunca se mezclan ni se promedian: se
 * enseña la mediana de una versión o el tramo entre la más baja y la más alta de las medianas.
 */
export function precioModelo(ids: string[], precios: Map<string, Precio>): PrecioModelo | null {
  const con = ids.map((id) => precios.get(id)).filter((p): p is Precio & { mediana: number } => p != null && p.mediana != null);
  const ebay = con.filter((p) => p.origen === 'ebay');
  const usar = ebay.length ? ebay : con.filter((p) => p.origen === 'propio');
  if (!usar.length) return null;
  const meds = usar.map((p) => p.mediana);
  return {
    origen: ebay.length ? 'ebay' : 'propio', desde: Math.min(...meds), hasta: Math.max(...meds), versiones: usar.length,
    ...(usar.some((p) => p.datosDeEjemplo) ? { datosDeEjemplo: true } : {}),
  };
}

/** Clave de un modelo en el catálogo: fabricante del juguete + casting (como en searchModels). */
export const claveModelo = (m: { maker: string; casting: string }) => `${m.maker}|${m.casting}`;

/**
 * Cifra de las tarjetas de modelo de una página de una vez, SIN llamar a eBay: una consulta para las versiones de esos
 * modelos y la lectura por lote de preciosTarjetasDe. Los modelos sin dato no vienen.
 */
export function preciosModelosDe(modelos: { maker: string; casting: string }[]): Map<string, PrecioModelo> {
  const out = new Map<string, PrecioModelo>();
  const castings = [...new Set(modelos.map((m) => m.casting).filter(Boolean))];
  if (!castings.length) return out;
  const quiero = new Set(modelos.map(claveModelo));
  const filas = (db.prepare(`SELECT id, maker, casting FROM cars WHERE casting IN (${castings.map(() => '?').join(',')})`).all(...castings) as { id: string; maker: string; casting: string }[])
    .filter((f) => quiero.has(claveModelo(f)));
  const precios = preciosTarjetasDe(filas.map((f) => f.id));
  const ids = new Map<string, string[]>();
  for (const f of filas) ids.set(claveModelo(f), [...(ids.get(claveModelo(f)) ?? []), f.id]);
  for (const [k, v] of ids) {
    const p = precioModelo(v, precios);
    if (p) out.set(k, p);
  }
  return out;
}

/** Mínimo y máximo de eBay en los últimos HISTORICO_DIAS días, de las fotos diarias (PRECIOS_EBAY_HISTORICO). */
export type HistoricoEbay = { min: number; max: number; dias: number; desde: string; hasta: string; periodo: number };

/**
 * Lo que la ficha enseña además de la cifra principal, sin llamar a eBay: la fuente propia de los últimos 90 días
 * (la de `preciosDe` es la del último año) y, solo con PRECIOS_EBAY_HISTORICO=1, el mínimo y máximo de eBay de los
 * últimos 30 días. Las dos fuentes, por separado.
 */
export function rangosFicha(coche: Pick<CochePrecio, 'id'>, opts: { packaging?: string } = {}): { propio90: Precio; historico: HistoricoEbay | null } {
  const cfg = configPrecios(process.env);
  const propio90 = precioPropio(db, coche.id, { packaging: opts.packaging, dias: 90 });
  const h = cfg.ebayHistorico && cfg.hayClaves ? leerHistorico(db, coche.id, cfg.mercado) : null;
  return { propio90, historico: h ? { ...h, periodo: HISTORICO_DIAS } : null };
}

/** ¿Se enseña el bloque de eBay? Solo con el interruptor encendido (si está apagado no se dice nada de eBay). */
export const ebayVisible = (p: Precio) => p.motivo !== 'apagado';

/** Etiqueta honesta para cada origen. Se pasa la función de traducción de la página. */
export function etiquetaPrecio(p: Pick<Precio, 'origen' | 'datosDeEjemplo'>, t: (s: string) => string): string {
  if (p.origen === 'ebay') return t('Precio pedido en anuncios activos de eBay (no es precio de venta)');
  if (p.origen === 'propio') return p.datosDeEjemplo ? t('En Mini Car Collection · datos de ejemplo') : t('En Mini Car Collection');
  if (p.origen === 'demo') return t('Precio de demostración, no es un precio real');
  return t('Sin datos suficientes');
}

/**
 * ¿Se pueden enseñar mínimo y máximo? En la fuente propia solo con MIN_MUESTRAS_PROPIO_RANGO muestras o más; por
 * debajo llegan a null y la página enseña solo la mediana.
 */
export const hayRango = (p: Pick<Precio, 'min' | 'max'>): p is Precio & { min: number; max: number } => p.min != null && p.max != null;

/** Línea pequeña bajo la cifra: muestras y fecha (o por qué no hay cifra). `fecha` ya formateada por la página. */
export function detallePrecio(p: Precio, t: (s: string, v?: Record<string, string | number>) => string, fecha?: string): string {
  if (p.origen === 'demo') return t('Calculado por un modelo de demostración');
  if (p.origen === 'sin_datos') return t('Hacen falta al menos {n} muestras válidas', { n: MIN_MUESTRAS });
  return fecha ? t('{n} muestras · {fecha}', { n: p.muestras, fecha }) : t('{n} muestras', { n: p.muestras });
}
