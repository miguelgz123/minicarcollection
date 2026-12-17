import { carsByIds, currentYear, marketCars, newReleases, stats, tierTiles, topBrands, topSeries, type Car } from '@/lib/queries';
import { statSync } from 'node:fs';
import path from 'node:path';
import { HERO_CARS, SITE } from '@/lib/site';
import { pickedModo } from '@/lib/modo';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';

/** Los ocho ejemplos de portada, en el orden en que se enseñan. */
export const ESTILOS = [
  { slug: 'ferrari', name: 'Ferrari', first: 'ferrari-f50' },
  { slug: 'porsche', name: 'Porsche', first: 'porsche-911-gt3' },
  { slug: 'aston-martin', name: 'Aston Martin', first: 'lamborghini-aventador' },
  { slug: 'mclaren', name: 'McLaren', first: 'mclaren-720s' },
  { slug: 'bugatti', name: 'Bugatti', first: 'nissan-skyline' },
  { slug: 'maserati', name: 'Maserati', first: 'lamborghini-huracan' },
  { slug: 'pagani', name: 'Pagani', first: '21-pagani-huayra' },
  { slug: 'koenigsegg', name: 'Koenigsegg', first: 'porsche-carrera-gt' },
] as const;

/** `model` es el modelo 3D del coche (public/hero3d/), si se ha generado. */
export type Shot = { car: Car; img: string; model?: string };

/** Tope de peso de lo que se descarga por defecto (plan, A9): lo que pase de aquí no se sirve y se queda la foto. */
const MAX_MODEL_BYTES = 3_000_000;

/**
 * Modelo 3D de portada de un coche: el splat de Idol comprimido (.spz, ver tools/3d/ply-a-spz.mjs) antes que la
 * malla del piloto (.glb). El .ply original del splat (17,8 MB en el F50) no se sirve nunca por defecto.
 */
function heroModel(id: string) {
  for (const x of ['spz', 'glb']) {
    const f = `/hero3d/${id}.${x}`;
    try { if (statSync(path.join(process.cwd(), 'public', f)).size < MAX_MODEL_BYTES) return f; } catch { /* no existe */ }
  }
  return undefined;
}

/** Los mismos datos de la portada real, para que cada ejemplo enseñe contenido de verdad. */
export async function demoData(first: string) {
  const user = await currentUser();
  const { t, tn, num, money, date } = await i18n();
  const year = currentYear();
  const cars = carsByIds(HERO_CARS);
  // Los coches de portada tienen su recorte hecho en public/hero/.
  let heroes: Shot[] = HERO_CARS.map((id) => cars.find((c) => c.id === id)).filter((c): c is Car => !!c).map((car) => ({
    car, img: `/hero/${car.id}.webp`,
    model: heroModel(car.id),
  }));
  const at = heroes.findIndex((h) => h.car.id.startsWith(first));
  if (at > 0) heroes = [...heroes.slice(at), ...heroes.slice(0, at)];
  return {
    t, tn, num, money, date, user, year, heroes,
    initialNight:(await pickedModo())==='noche',
    s: stats(),
    fresh: newReleases(year, 10),
    brands: topBrands(8),
    series: topSeries(year, 8),
    market: marketCars(8),
    tiers: tierTiles(['sth', 'th', 'rlc', 'redline']).filter((x) => x.car),
    site: SITE.name,
    garage: user ? '/garaje' : '/registro',
    nav: [['/descubrir', 'Explorar'], ['/novedades', 'Novedades'], ['/mercado', 'Mercado'], ['/garaje', 'Mi garaje'], ['/tratos', 'Chat']] as [string, string][],
  };
}
export type Demo = Awaited<ReturnType<typeof demoData>>;
