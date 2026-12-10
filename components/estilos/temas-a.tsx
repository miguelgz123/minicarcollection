import Link from 'next/link';
import { carUrl } from '@/lib/format';
import type { Demo } from './data';
import { Arrow, Burger, Hero } from './parts';

/* ------------------------------------------------------------------ PORSCHE */
export function Porsche({ d }: { d: Demo }) {
  const { t, num, heroes: H } = d;
  const cards = [
    { h: `${t('Catálogo')}.`, href: '/descubrir', shot: H[1] },
    { h: `${t('Novedades {year}', { year: d.year })}.`, href: '/novedades', shot: H[2] },
    { h: `${t('Mercado')}.`, href: '/mercado', shot: H[3] },
  ];
  return (
    <div className="po">
      <header className="po-top">
        <Link href="/descubrir" className="po-menu"><Burger />{t('Menú')}</Link>
        <Link href="/" className="po-logo">{d.site}</Link>
        <span className="po-icons">
          <Link href="/descubrir" aria-label={t('Buscar')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></svg></Link>
          <Link href={d.garage} aria-label={t('Mi garaje')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 3.500-6 7-6s6 2 7 6" /></svg></Link>
        </span>
      </header>

      <section className="po-hero">
        <div className="po-stage"><Hero h={H[0]} eager /></div>
        <h1>{t('Cada coche tiene su sitio.')}</h1>
        <Link href={carUrl(H[0].car.id)} className="po-hero-link">{H[0].car.name}<i><Arrow /></i></Link>
      </section>

      <section className="po-light">
        <div className="po-trio">
          {cards.map((c) => (
            <Link key={c.h} href={c.href} className="po-card">
              <Hero h={c.shot} />
              <strong>{c.h}</strong>
              <i><Arrow /></i>
            </Link>
          ))}
        </div>
        <p className="po-note">{t('{n} coches en miniatura catalogados desde {year}. Guarda los tuyos, descubre los que te faltan y encuentra a quien los vende.', { n: num(d.s.cars), year: d.s.miny })}</p>
        <h2 className="po-big">{t('Tu colección empieza aquí.')}</h2>
      </section>

      <section className="po-dark">
        <div className="po-models">
          {H.slice(4, 10).map((h) => (
            <Link key={h.car.id} href={carUrl(h.car.id)} className="po-model">
              <span className="po-model-name">{h.car.casting ?? h.car.name}</span>
              <span className="po-model-img"><Hero h={h} /></span>
              <span className="po-tags">{[h.car.year, h.car.brand, h.car.color].filter(Boolean).map((x) => <em key={String(x)}>{x}</em>)}</span>
              <span className="po-model-line">{h.car.series ?? t('Del asfalto a la escala 1:64')}.</span>
              <i><Arrow /></i>
            </Link>
          ))}
        </div>
      </section>

      <section className="po-light po-find">
        <h2 className="po-big">{t('Encuentra el tuyo.')}</h2>
        <div className="po-figs">
          <div><strong>{num(d.s.cars)}</strong><span>{t('coches catalogados')}</span></div>
          <div><strong>{num(d.s.castings)}</strong><span>{t('modelos distintos')}</span></div>
          <div><strong>{d.s.miny}–{d.year}</strong><span>{t('años cubiertos')}</span></div>
          <div><strong>{num(d.s.active)}</strong><span>{t('a la venta ahora')}</span></div>
        </div>
        <div className="po-cta">
          <Link href={d.garage} className="po-btn">{d.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}</Link>
          <Link href="/mercado" className="po-btn ghost">{t('Ir al mercado')}</Link>
        </div>
      </section>

      <footer className="po-foot">
        <span className="po-logo">{d.site}</span>
        <nav>{d.nav.map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}</nav>
        <small>{t('Proyecto independiente de coleccionistas. Hot Wheels y Matchbox son marcas de Mattel, Inc.; las demás marcas pertenecen a sus titulares. Este sitio no está afiliado ni patrocinado por Mattel ni por los demás fabricantes. Datos e imágenes de catálogo de wikis de coleccionistas en Fandom (CC BY-SA); el detalle de la fuente está en cada ficha.')}</small>
      </footer>
    </div>
  );
}
