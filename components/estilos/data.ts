import { carsByIds, currentYear, marketCars, newReleases, stats, tierTiles, topBrands, topSeries, type Car } from '@/lib/queries';
import { HERO_CARS, SITE } from '@/lib/site';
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

export type Shot = { car: Car; img: string };

/** Los mismos datos de la portada real, para que cada ejemplo enseñe contenido de verdad. */
export async function demoData(first: string) {
  const user = await currentUser();
  const { t, tn, num, money } = await i18n();
  const year = currentYear();
  const cars = carsByIds(HERO_CARS);
  // Los coches de portada tienen su recorte hecho en public/hero/.
  let heroes: Shot[] = HERO_CARS.map((id) => cars.find((c) => c.id === id)).filter((c): c is Car => !!c).map((car) => ({ car, img: `/hero/${car.id}.webp` }));
  const at = heroes.findIndex((h) => h.car.id.startsWith(first));
  if (at > 0) heroes = [...heroes.slice(at), ...heroes.slice(0, at)];
  return {
    t, tn, num, money, user, year, heroes,
    s: stats(),
    fresh: newReleases(year, 10),
    brands: topBrands(8),
    series: topSeries(year, 8),
    market: marketCars(8),
    tiers: tierTiles(['sth', 'th', 'rlc', 'redline']).filter((x) => x.car),
    site: SITE.name,
    garage: user ? '/garaje' : '/registro',
    nav: [['/catalogo', 'Explorar'], ['/novedades', 'Novedades'], ['/mercado', 'Mercado'], ['/garaje', 'Mi garaje'], ['/tratos', 'Tratos']] as [string, string][],
  };
}
export type Demo = Awaited<ReturnType<typeof demoData>>;
