import { db } from './db';
import { buscarActivos, descargarTasasBce } from './ebay-api.mjs';
import { configPrecios, elegir, guardarTasas, leerCache, leerTasas, leerTasasBce, MIN_MUESTRAS, precioPropio, precios, sinDatos, type FuenteEbay, type Modelo, type Precio } from './precios-core.mjs';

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
