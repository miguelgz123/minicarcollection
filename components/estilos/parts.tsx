import { CarImage } from '@/components/CarImage';
import type { Car } from '@/lib/queries';
import { ESTILOS, type Shot } from './data';
import { Expositor } from './Expositor';

/** Foto de portada ya recortada. Con `spin`, si el coche tiene modelo 3D, es un expositor que gira. */
export function Hero({ h, eager, spin }: { h: Shot; eager?: boolean; spin?: boolean }) {
  if (spin && h.model) return <Expositor model={h.model} img={h.img} alt={h.car.name} eager={eager} />;
  return <img src={h.img} alt={h.car.name} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />;
}
/** Foto de catálogo (se recorta en el navegador). */
export function Pic({ car, w = 520 }: { car: Pick<Car, 'image_url' | 'name' | 'color'>; w?: number }) {
  return <CarImage src={car.image_url} alt={car.name} color={car.color} width={w} />;
}
/** Las tres franjas del sitio. */
export function Mark() {
  return <span className="e-mark" aria-hidden="true"><i /><i /><i /></span>;
}
export const Arrow = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>;
export const Burger = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h18M3 15h18" /></svg>;
/** Iconos de la barra superior; viven en iconos.tsx para poder usarlos también en componentes de cliente. */
export { IcoHome, IcoSearch, IcoTrend, IcoCart, IcoGarage, IcoUser, IcoSun, IcoMoon, IcoGlobe } from './iconos';

/** Barra para saltar entre los ocho ejemplos. */
export function Switcher({ slug }: { slug: string }) {
  const i = ESTILOS.findIndex((e) => e.slug === slug);
  const prev = ESTILOS[(i + ESTILOS.length - 1) % ESTILOS.length];
  const next = ESTILOS[(i + 1) % ESTILOS.length];
  return (
    <nav className="e-sw" aria-label="Ejemplos de diseño">
      <a href={`/estilos/${prev.slug}`} aria-label={`Anterior: ${prev.name}`}>←</a>
      <a href="/estilos" className="e-sw-name">{i + 1}/{ESTILOS.length} · {ESTILOS[i].name}</a>
      <a href={`/estilos/${next.slug}`} aria-label={`Siguiente: ${next.name}`}>→</a>
    </nav>
  );
}
