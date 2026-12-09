// Consultas de la app móvil (/m). Todo sale del catálogo y de los anuncios de la base local.
// El escáner da el código del cartón (leído en el propio móvil) o los coches que ha propuesto la foto (/escaner/foto).
import { all } from './db';
import { newReleases, currentYear, searchCars, offersOf, salesOf, type Car } from './queries';
import { cleanCode, codesOf, toyCodeMatch } from './codigo.mjs';

/** Código del cartón: 5 letras y números (p. ej. «HKG95»). Sin el sufijo del lote: «HYY03-N521» → «HYY03». */
export { cleanCode, codesOf };

export type Fuente = 'codigo' | 'foto' | 'busqueda' | 'muestra';

/**
 * Hasta 5 candidatos para la pantalla «¿es este?».
 * - Con ids (los propone la foto del coche suelto): esos coches, en ese orden.
 * - Con códigos del cartón (uno o varios separados por comas, los que ha leído el móvil): los coches del catálogo
 *   con alguno de esos códigos. Los que no existen se descartan (en las cajas Silver Series el código de delante es
 *   el del surtido, no el del coche, y no está en el catálogo).
 * - Con texto: la búsqueda normal del catálogo («buscar a mano»).
 * - Sin nada: novedades del año, solo para enseñar cómo se verá la pantalla.
 */
export function candidates(opts: { code?: string; q?: string; ids?: string[] }): { cars: Car[]; source: Fuente; year: number; codes: string[] } {
  const year = currentYear();
  const codes = codesOf(opts.code ?? '') as string[];
  const ids = (opts.ids ?? []).filter(Boolean).slice(0, 5);
  if (ids.length) {
    const found = all<Car>(`SELECT * FROM cars WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids);
    const cars = ids.map((id) => found.find((c) => c.id === id)).filter((c): c is Car => !!c);
    if (cars.length) return { cars, source: 'foto', year, codes };
  }
  if (codes.length) {
    // Un coche puede llevar dos códigos en toy_number («JBJ76 JDR18»): se busca cada uno por separado.
    const m = toyCodeMatch('toy_number', codes);
    const cars = all<Car>(
      `SELECT * FROM cars WHERE ${m.sql} ORDER BY (image_url IS NULL), year DESC, rid DESC LIMIT 5`, ...m.params,
    );
    if (cars.length) return { cars, source: 'codigo', year, codes };
  }
  const q = (opts.q ?? '').trim().slice(0, 80);
  if (q) return { cars: searchCars({ q, kind: 'car', img: true }).cars.slice(0, 5), source: 'busqueda', year, codes };
  return { cars: newReleases(year, 5), source: 'muestra', year, codes };
}

/**
 * Precio que se propone al vender. Solo datos de la web: la media de las ventas cerradas en ese formato
 * o, si no hay, el anuncio más barato de ahora. Sin datos, no se propone nada (no usamos precios estimados).
 */
export function suggestedPrice(carId: string, packaging: string) {
  const s = salesOf(carId, packaging);
  if (s.n > 0 && s.avg != null) return { price: Math.round(s.avg * 2) / 2, from: 'ventas' as const, n: s.n };
  const o = offersOf([carId])[carId];
  if (o) return { price: o.from, from: 'anuncios' as const, n: o.n };
  return null;
}

/** Parámetro de la URL como texto (si llega repetido, el primero). */
export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';
export type MvSP = Promise<Record<string, string | string[] | undefined>>;
/** Modo del escáner: lo que no sea «blister» es suelto. */
export const modoOf = (v: string | string[] | undefined): 'suelto' | 'blister' => (one(v) === 'blister' ? 'blister' : 'suelto');
/** Dirección de la ficha dentro de la app. */
export const mvCar = (id: string, modo?: string) => `/m/coche/${encodeURIComponent(id)}${modo ? `?modo=${modo}` : ''}`;
