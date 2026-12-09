// Consultas del prototipo de la app móvil (/m). Todo sale del catálogo y de los anuncios de la base local:
// el reconocimiento por foto aún no existe, así que los «candidatos» se buscan con lo que hay.
import { all } from './db';
import { newReleases, currentYear, searchCars, offersOf, salesOf, type Car } from './queries';

/** Código del cartón: 5 letras y números (p. ej. «HKG95»). Se normaliza a mayúsculas. */
export const cleanCode = (s: string | undefined) => (s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);

/**
 * Hasta 5 candidatos para la pantalla «¿es este?».
 * - Con código del cartón: los coches del catálogo con ese número (es lo que hará la app leyendo el código).
 * - Con texto: la búsqueda normal del catálogo («buscar a mano»).
 * - Sin nada: novedades del año, solo para enseñar cómo se verá la pantalla.
 */
export function candidates(opts: { code?: string; q?: string }): { cars: Car[]; source: 'codigo' | 'busqueda' | 'muestra'; year: number } {
  const year = currentYear();
  const code = cleanCode(opts.code);
  if (code.length >= 4) {
    const cars = all<Car>(
      `SELECT * FROM cars WHERE upper(replace(replace(toy_number, '-', ''), ' ', '')) = ? ORDER BY (image_url IS NULL), year DESC, rid DESC LIMIT 5`, code,
    );
    if (cars.length) return { cars, source: 'codigo', year };
  }
  const q = (opts.q ?? '').trim().slice(0, 80);
  if (q) return { cars: searchCars({ q, kind: 'car', img: true }).cars.slice(0, 5), source: 'busqueda', year };
  return { cars: newReleases(year, 5), source: 'muestra', year };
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
