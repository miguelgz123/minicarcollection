import Link from 'next/link';
import { carUrl } from '@/lib/format';
import type { Demo } from './data';
import { Arrow, Burger, Hero, Mark, Pic } from './parts';
import { Slider } from './Slider';

const brandUrl = (b: string) => `/descubrir?marca=${encodeURIComponent(b)}`;
const LEGAL = 'Proyecto independiente de coleccionistas. Hot Wheels y Matchbox son marcas de Mattel, Inc.; las demás marcas pertenecen a sus titulares. Este sitio no está afiliado ni patrocinado por Mattel ni por los demás fabricantes. Datos e imágenes de catálogo de wikis de coleccionistas en Fandom (CC BY-SA); el detalle de la fuente está en cada ficha.';

/* ----------------------------------------------------------------- MASERATI */
export function Maserati({ d }: { d: Demo }) {
  const { t, num, heroes: H } = d;
  const subs = [t('Cada coche tiene su sitio'), t('Recién salidos, ya catalogados'), t('Las piezas que todos persiguen'), t('Del asfalto a la escala 1:64')];
  return (
    <div className="ma">
      <header className="ma-top">
        <span className="ma-left">
          <Link href="/descubrir" className="ma-menu" aria-label={t('Menú')}><Burger /></Link>
          {d.nav.slice(0, 4).map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}
        </span>
        <Link href="/" className="ma-logo" aria-label={d.site}><Mark /></Link>
        <span className="ma-right">
          <Link href="/descubrir">{t('Buscar un coche')}</Link>
          <Link href={d.garage} className="ma-btn">{d.user ? t('Mi garaje') : t('Crear mi garaje')}</Link>
        </span>
      </header>

      <Slider className="ma-hero" prev="‹" next="›" label={t('Piezas destacadas')}>
        {H.slice(0, 4).map((h, i) => (
          <article key={h.car.id} className="ma-slide">
            <div className={`ma-stage s${i}`}><Hero h={h} eager={i === 0} /></div>
            <Link href={carUrl(h.car.id)} className="ma-slide-txt">
              <span>{subs[i]}</span>
              {i === 0 ? <h1>{h.car.name}</h1> : <h2>{h.car.name}</h2>}
            </Link>
          </article>
        ))}
      </Slider>

      <section className="ma-title">
        <h2>{t('El catálogo, cada día')}</h2>
        <span>{t('{n} coches en miniatura catalogados desde {year}', { n: num(d.s.cars), year: d.s.miny })}</span>
      </section>
      <section className="ma-film">
        <div className="ma-stage film"><Hero h={H[4]} /></div>
        <Link href="/descubrir">{t('Explorar el catálogo')}</Link>
      </section>

      <section className="ma-range">
        <h2>{t('Una gama')}<br />{t('extraordinaria')}</h2>
        <Slider className="ma-range-sl" prev="‹" next="›" label={t('Novedades {year}', { year: d.year })}>
          {H.slice(5, 10).map((h, i) => (
            <article key={h.car.id} className="ma-car">
              <div className={`ma-car-img k${i % 3}`}><Hero h={h} /></div>
              <h3>{h.car.name}</h3>
              <span>{[h.car.year, h.car.series].filter(Boolean).join(' · ')}</span>
              <Link href={carUrl(h.car.id)} className="ma-btn">{t('Descubrir')}</Link>
            </article>
          ))}
        </Slider>
      </section>

      <section className="ma-dark">
        <em>{t('Mi garaje')}</em>
        <h2>{t('De la vitrina')}<br />{t('a tu colección')}</h2>
        <p>{t('Añade un coche con un toque. Mira qué te falta en cada serie. Enséñala o guárdatela: tu garaje es privado hasta que decidas compartirlo.')}</p>
        <Link href={d.garage} className="ma-btn">{d.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}</Link>
      </section>

      <section className="ma-figs">
        <div><strong>{num(d.s.cars)}</strong><span>{t('coches catalogados')}</span></div>
        <div><strong>{num(d.s.castings)}</strong><span>{t('modelos distintos')}</span></div>
        <div><strong>{d.s.miny}–{d.year}</strong><span>{t('años cubiertos')}</span></div>
        <div><strong>{num(d.s.active)}</strong><span>{t('a la venta ahora')}</span></div>
      </section>

      <footer className="ma-foot">
        <Link href="/" className="ma-logo"><Mark /></Link>
        <nav>{d.nav.map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}</nav>
        <small>{t(LEGAL)}</small>
      </footer>
    </div>
  );
}

/* --------------------------------------------------------------- KOENIGSEGG */
export function Koenigsegg({ d }: { d: Demo }) {
  const { t, tn, num, heroes: H } = d;
  return (
    <div className="ko">
      <header className="ko-top">
        <Link href="/" className="ko-logo"><Mark />{d.site}</Link>
        <Link href="/descubrir" className="ko-menu" aria-label={t('Menú')}><Burger /></Link>
      </header>

      <Slider className="ko-hero" label={t('Piezas destacadas')} labels={H.slice(0, 5).map((h) => h.car.name)}>
        {H.slice(0, 5).map((h, i) => (
          <article key={h.car.id} className="ko-slide">
            <div className={`ko-stage s${i % 3}`}><Hero h={h} eager={i === 0} /></div>
            <div className="ko-slide-txt">
              {i === 0 ? <h1><span>{t('Cada coche')}</span><span>{t('tiene su sitio')}</span></h1> : <h2><span>{h.car.name.split(' ').slice(0, 2).join(' ')}</span><span>{h.car.name.split(' ').slice(2).join(' ') || h.car.year}</span></h2>}
              <Link href={carUrl(h.car.id)} className="ko-btn">{t('Descubrir')}<Arrow /></Link>
            </div>
            <span className="ko-cap">{h.car.name}</span>
          </article>
        ))}
      </Slider>

      <section className="ko-black">
        <span className="ko-label">{t('El catálogo')}<br />{t('en cifras')}</span>
        <h2><span>{num(d.s.cars)}</span><span>{t('coches')}</span></h2>
        <div className="ko-copy">
          <p>{t('{n} coches en miniatura catalogados desde {year}. Guarda los tuyos, descubre los que te faltan y encuentra a quien los vende.', { n: num(d.s.cars), year: d.s.miny })}</p>
          <Link href="/descubrir" className="ko-btn">{t('Explorar el catálogo')}<Arrow /></Link>
        </div>
        <div className="ko-shot"><Hero h={H[5]} /></div>
      </section>

      <section className="ko-white">
        <div className="ko-shot tall"><Hero h={H[6]} /></div>
        <div className="ko-side">
          <span className="ko-label">{t('Mi garaje')}</span>
          <h2><span>{t('Tu colección')}</span><span>{t('expuesta como')}</span><span>{t('se merece')}</span></h2>
          <p>{t('Añade un coche con un toque, mira qué te falta en cada serie y enséñala solo si quieres.')}</p>
          <Link href={d.garage} className="ko-btn">{d.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}<Arrow /></Link>
        </div>
      </section>

      <section className="ko-specs">
        <span className="ko-label">{t('Por marca')}</span>
        <ol>
          {d.brands.slice(0, 8).map((b, i) => (
            <li key={b.brand}>
              <Link href={brandUrl(b.brand)}>
                <span>{String(i + 1).padStart(2, '0')}_{String(Math.min(8, d.brands.length)).padStart(2, '0')}</span>
                <strong>{b.brand}</strong>
                <em>{tn(b.models, '{n} modelo', '{n} modelos')}</em>
                <em>{tn(b.n, '{n} versión', '{n} versiones')}</em>
                <Arrow />
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="ko-black ko-market">
        <span className="ko-label">{t('Mercado')}</span>
        <h2><span>{t('Con vendedor')}</span><span>{t('ahora mismo')}</span></h2>
        <div className="ko-cards">
          {d.market.slice(0, 4).map((c) => (
            <Link key={c.id} href={carUrl(c.id)} className="ko-card">
              <span className="ko-card-img"><Pic car={c} /></span>
              <strong>{c.name}</strong>
              <small>{[c.year, c.series].filter(Boolean).join(' · ')}</small>
            </Link>
          ))}
        </div>
        <Link href="/mercado" className="ko-btn">{t('Ir al mercado')}<Arrow /></Link>
      </section>

      <footer className="ko-foot">
        <Link href="/" className="ko-logo"><Mark />{d.site}</Link>
        <nav>{d.nav.map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}</nav>
        <small>{t(LEGAL)}</small>
      </footer>
    </div>
  );
}
