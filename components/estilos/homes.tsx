import Link from 'next/link';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { seriesUrl } from '@/lib/queries';
import type { Tema } from '@/lib/estilo';
import type { Demo } from './data';
import { Arrow, Hero, Pic } from './parts';
import { Ronda } from './Ronda';
import { Slider } from './Slider';

// Portadas de los estilos desarrollados. La cabecera y el pie los pone el marco del sitio (chrome.tsx),
// porque son los mismos en todas las páginas.
const brandUrl = (b: string) => `/catalogo?marca=${encodeURIComponent(b)}`;
const tierUrl = (x: string) => `/catalogo?tier=${x}&vista=versiones&sort=recientes`;
const sub = (c: { year: number | null; series: string | null }) => [c.year, c.series].filter(Boolean).join(' · ');

function figs(d: Demo) {
  const { t, num } = d;
  return [
    [num(d.s.cars), t('coches catalogados')], [num(d.s.castings), t('modelos distintos')],
    // Sin anuncios todavía, en su lugar va cuántos coches tienen foto: un cero no invita a nada.
    [`${d.s.miny}–${d.year}`, t('años cubiertos')], d.s.active ? [num(d.s.active), t('a la venta ahora')] : [num(d.s.photos), t('con foto')],
  ];
}

/* ------------------------------------------------------------------ FERRARI */
function Ferrari({ d, children }: { d: Demo; children?: React.ReactNode }) {
  const { t, tn, num, heroes: H } = d;
  const tiles = [
    { k: t('Catálogo'), h: t('{n} coches', { n: num(d.s.cars) }), href: '/catalogo', shot: H[4], tone: 'red' },
    { k: t('Mercado'), h: d.s.active ? t('{n} a la venta', { n: num(d.s.active) }) : t('Compra y vende'), href: '/mercado', shot: H[5], tone: 'grey' },
    { k: t('Mi garaje'), h: t('Tu colección'), href: d.garage, shot: H[6], tone: 'black' },
    { k: t('Los más buscados'), h: t('Treasure Hunts'), href: tierUrl('th'), shot: H[7], tone: 'yellow' },
  ];
  return (
    <div className="fe">
      <section className="fe-hero">
        <div className="fe-stage"><Hero h={H[0]} eager spin /></div>
        <div className="fe-hero-txt">
          <h1>{t('Cada coche tiene su sitio')}</h1>
          <div className="fe-btns">
            <Link href={carUrl(H[0].car.id)} className="fe-btn">{H[0].car.name}</Link>
            <Link href="/catalogo" className="fe-btn">{t('Explorar el catálogo')}</Link>
          </div>
        </div>
      </section>

      <Slider className="fe-slides" label={t('Piezas destacadas')}>
        {H.slice(1, 4).map((h) => (
          <article key={h.car.id} className="fe-slide">
            <div className="fe-stage night"><Hero h={h} spin /></div>
            <div className="fe-slide-txt">
              <span className="fe-kicker">{h.car.series ?? t('Pieza del día')}</span>
              <h2>{h.car.name}</h2>
              <Link href={carUrl(h.car.id)} className="fe-btn">{t('Descubrir')}</Link>
            </div>
          </article>
        ))}
      </Slider>

      {children}

      <section className="fe-range">
        <span className="fe-kicker">{t('Piezas destacadas')}</span>
        <h2>{t('La gama')}</h2>
        <Ronda label={t('La gama')} items={H.slice(0, 10).map((h) => ({
          id: h.car.id, href: carUrl(h.car.id), img: h.img, name: h.car.casting ?? h.car.name, sub: [h.car.year, h.car.brand].filter(Boolean).join(' · '),
        }))} />
        <Link href="/catalogo" className="fe-all">{t('Explorar el catálogo')}</Link>
      </section>

      <section className="fe-news">
        <Slider className="fe-news-sl" prev="‹" next="›" label={t('Novedades {year}', { year: d.year })}>
          {d.fresh.slice(0, 6).map((c) => (
            <Link key={c.id} href={carUrl(c.id)} className="fe-new">
              <div className="fe-new-txt">
                <span>{t('Novedades {year}', { year: d.year })}</span>
                <h3>{c.name}</h3>
                <em>{c.series}</em>
              </div>
              <div className="fe-new-img"><Pic car={c} w={640} /></div>
            </Link>
          ))}
        </Slider>
        <Link href="/novedades" className="fe-all">{t('Todas las novedades')}</Link>
      </section>

      <section className="fe-tiles">
        {tiles.map((x) => (
          <Link key={x.k} href={x.href} className={`fe-tile ${x.tone}`}>
            <Hero h={x.shot} />
            <span className="fe-kicker">{x.k}</span>
            <h3>{x.h}</h3>
            <span className="fe-more">{t('Descubrir')}<i>›</i></span>
          </Link>
        ))}
      </section>

      {d.market.length > 0 && (
        <section className="fe-market">
          <header><h2>{t('Mercado')}</h2><Link href="/mercado" className="fe-all">{t('Ir al mercado')}</Link></header>
          <div className="fe-market-grid">
            {d.market.slice(0, 4).map((c) => (
              <Link key={c.id} href={carUrl(c.id)} className="fe-item">
                <span className="fe-item-img"><Pic car={c} /></span>
                <strong>{c.name}</strong>
                <span>{sub(c)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="fe-brands">
        <h2>{t('Por marca')}</h2>
        <div>
          {d.brands.map((b) => (
            <Link key={b.brand} href={brandUrl(b.brand)}>
              <strong>{b.brand}</strong>
              <span>{tn(b.models, '{n} modelo', '{n} modelos')} · {tn(b.n, '{n} versión', '{n} versiones')}</span>
              <i>›</i>
            </Link>
          ))}
        </div>
      </section>

      <section className="fe-figs">{figs(d).map(([n, l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}</section>

      <section className="fe-cta">
        <div className="fe-stage night"><Hero h={H[10] ?? H[8]} /></div>
        <div className="fe-slide-txt">
          <span className="fe-kicker">{t('Mi garaje')}</span>
          <h2>{t('Tu colección, expuesta como se merece')}</h2>
          <div className="fe-btns">
            <Link href={d.garage} className="fe-btn solid">{d.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}</Link>
            <Link href="/vender" className="fe-btn">{t('Vender un coche')}</Link>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------- ASTON MARTIN */
function AstonMartin({ d }: { d: Demo }) {
  const { t, tn, heroes: H } = d;
  const words = [t('Pieza'), t('Icono'), t('Leyenda'), t('Clásico'), t('Rareza')];
  return (
    <div className="am">
      <Slider className="am-hero" label={t('Piezas destacadas')}>
        {H.slice(0, 3).map((h, i) => (
          <article key={h.car.id} className="am-slide">
            <div className={`am-stage s${i}`}><Hero h={h} eager={i === 0} /></div>
            <div className="am-slide-txt">
              {i === 0 ? <h1>{h.car.name}</h1> : <h2>{h.car.name}</h2>}
              <div className="am-btns">
                <Link href="/vender" className="am-btn glass">{t('Vender el mío')}</Link>
                <Link href={carUrl(h.car.id)} className="am-btn white">{t('Explorar')}</Link>
              </div>
            </div>
          </article>
        ))}
      </Slider>

      <section className="am-intro">
        <span>{d.site}</span>
        <p>{t('{n} Hot Wheels catalogados desde {year}. Guarda los tuyos, descubre los que te faltan y encuentra a quien los vende.', { n: d.num(d.s.cars), year: d.s.miny })}</p>
      </section>

      <Slider className="am-models" label={t('Coches con vendedor ahora mismo')}>
        {H.slice(3, 8).map((h, i) => (
          <article key={h.car.id} className="am-model">
            <div className={`am-stage m${i % 3}`}><Hero h={h} /></div>
            <div className="am-model-txt">
              <span>{words[i % words.length]}. {t('Única')}.</span>
              <h2>{h.car.name}</h2>
              <div className="am-btns">
                <Link href={carUrl(h.car.id)} className="am-btn white">{t('Explorar')}</Link>
                <Link href={d.garage} className="am-btn dark">{t('+ Lo tengo')}</Link>
              </div>
            </div>
          </article>
        ))}
      </Slider>

      <section className="am-split">
        <div className="am-split-img"><div className="am-stage m0"><Hero h={H[8]} /></div></div>
        <div className="am-split-txt">
          <em>{t('Mi garaje')}</em>
          <h2>{t('Tu colección, expuesta como se merece')}</h2>
          <p>{t('Añade un coche con un toque. Mira qué te falta en cada serie. Enséñala o guárdatela: tu garaje es privado hasta que decidas compartirlo.')}</p>
          <div className="am-btns">
            <Link href={d.garage} className="am-btn green">{d.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}</Link>
            <Link href="/usuarios" className="am-btn line">{t('Coleccionistas')}</Link>
          </div>
        </div>
      </section>

      <section className="am-stories">
        <header><h2>{t('Novedades')}</h2><Link href="/novedades" className="am-btn green">{t('Todas las novedades')}</Link></header>
        <div className="am-grid">
          {d.fresh.slice(0, 6).map((c) => (
            <Link key={c.id} href={carUrl(c.id)} className="am-story">
              <span className="am-story-img"><Pic car={c} w={640} /></span>
              <em>{c.series ?? t('Novedades')}</em>
              <h3>{c.name}</h3>
              <small>{[c.year, c.color].filter(Boolean).join(' · ')}</small>
            </Link>
          ))}
        </div>
      </section>

      <section className="am-brands">
        <header><em>{t('Por marca')}</em><h2>{t('Del asfalto a la escala 1:64')}</h2></header>
        <div>
          {d.brands.map((b) => (
            <Link key={b.brand} href={brandUrl(b.brand)}>
              <strong>{b.brand}</strong>
              <span>{tn(b.models, '{n} modelo', '{n} modelos')}</span>
              <Arrow />
            </Link>
          ))}
        </div>
      </section>

      {d.market.length > 0 && (
        <section className="am-news">
          <header><span>{t('Mercado')}</span><Link href="/mercado">{t('Ir al mercado')} <Arrow /></Link></header>
          <div className="am-rail">
            {d.market.slice(0, 6).map((c) => (
              <Link key={c.id} href={carUrl(c.id)} className="am-item">
                <span className="am-item-img"><Pic car={c} w={640} /></span>
                <span className="am-item-row"><small>{c.year}</small><span>{c.name}<br />{c.series}</span></span>
                <b>{t('Explorar')} +</b>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="am-split rev">
        <div className="am-split-img"><div className="am-stage m2"><Hero h={H[9]} /></div></div>
        <div className="am-split-txt">
          <em>{t('Mercado')}</em>
          <h2>{t('Coches con vendedor ahora mismo')}</h2>
          <p>{t('{n} a la venta ahora. Trato directo entre coleccionistas.', { n: d.num(d.s.active) })}</p>
          <div className="am-btns">
            <Link href="/mercado" className="am-btn green">{t('Ir al mercado')}</Link>
            <Link href="/vender" className="am-btn line">{t('Vender un coche')}</Link>
          </div>
        </div>
      </section>

      <section className="am-band">
        <h2>{t('Cada coche tiene su sitio')}</h2>
        <div>{figs(d).map(([n, l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}</div>
        <Link href="/catalogo" className="am-btn white">{t('Explorar el catálogo')}</Link>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ McLAREN */
function McLaren({ d }: { d: Demo }) {
  const { t, tn, num, heroes: H } = d;
  return (
    <div className="mc">
      <section className="mc-hero">
        <div className="mc-stage"><Hero h={H[0]} eager /></div>
        <div className="mc-hero-txt">
          <h1>{t('Cada coche')}<br />{t('tiene su sitio')}</h1>
          <Link href="/catalogo" className="mc-btn">{t('Catálogo')}</Link>
        </div>
        <Link href={carUrl(H[0].car.id)} className="mc-hero-tag"><span>{t('Pieza del día')}</span>{H[0].car.name}</Link>
      </section>

      <section className="mc-explore">
        <span className="mc-label">{t('Explora nuestra búsqueda de la pieza perfecta')}</span>
        <Slider className="mc-sl" label={t('Piezas destacadas')}>
          {H.slice(1, 7).map((h, i) => (
            <Link key={h.car.id} href={carUrl(h.car.id)} className={`mc-card c${i % 3}`}>
              <span className="mc-card-img"><Hero h={h} /></span>
              <span className="mc-card-k">{sub(h.car)}</span>
              <strong>{h.car.name}</strong>
              <b>{t('Descubrir')} ›</b>
            </Link>
          ))}
        </Slider>
      </section>

      <section className="mc-band">
        <span className="mc-label">{t('Mi garaje')}</span>
        <p>{t('Guardamos cada versión, cada serie, cada detalle hasta que la colección es inconfundiblemente tuya. {n} coches catalogados, y sitio para todos los tuyos.', { n: num(d.s.cars) })}</p>
        <Link href={d.garage} className="mc-btn grey">{d.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}</Link>
      </section>

      <section className="mc-wide">
        <div className="mc-stage wide"><Hero h={H[7]} /></div>
        <div className="mc-hero-txt">
          <h2>{t('Coches con vendedor')}<br />{t('ahora mismo')}</h2>
          <Link href="/mercado" className="mc-btn">{t('Mercado')}</Link>
        </div>
      </section>

      <section className="mc-index">
        <span className="mc-label">{t('Por marca')}</span>
        <div>
          {d.brands.map((b, i) => (
            <Link key={b.brand} href={brandUrl(b.brand)}>
              <small>{String(i + 1).padStart(2, '0')}</small>
              <strong>{b.brand}</strong>
              <span>{tn(b.models, '{n} modelo', '{n} modelos')} · {tn(b.n, '{n} versión', '{n} versiones')}</span>
              <Arrow />
            </Link>
          ))}
        </div>
      </section>

      <section className="mc-duo">
        {d.tiers.slice(0, 2).map((x, i) => (
          <Link key={x.tier} href={tierUrl(x.tier)} className={`mc-tall k${i}`}>
            <span className="mc-tall-img"><Hero h={H[8 + i]} /></span>
            <span className="mc-label">{t('{n} en el catálogo', { n: num(x.n) })}</span>
            <h2>{t(TIER_LABEL[x.tier])}</h2>
            <span className="mc-btn">{t('Descubrir')}</span>
          </Link>
        ))}
      </section>

      <section className="mc-grid">
        <header><span className="mc-label">{t('Novedades {year}', { year: d.year })}</span><Link href="/novedades" className="mc-label">{t('Todas las novedades')} ›</Link></header>
        <div>
          {d.fresh.slice(0, 8).map((c) => (
            <Link key={c.id} href={carUrl(c.id)} className="mc-new">
              <span className="mc-new-img"><Pic car={c} /></span>
              <strong>{c.name}</strong>
              <small>{c.series}</small>
            </Link>
          ))}
        </div>
      </section>

      <section className="mc-figs">
        <span className="mc-label">{t('El catálogo en cifras')}</span>
        <div>{figs(d).map(([n, l]) => <div key={l}><strong>{n}</strong><span>{l}</span></div>)}</div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ BUGATTI */
function Bugatti({ d }: { d: Demo }) {
  const { t, tn, num, heroes: H } = d;
  const maison = [
    { h: t('Catálogo'), s: t('{n} coches catalogados', { n: num(d.s.cars) }), href: '/catalogo', shot: H[1] },
    { h: t('Novedades {year}', { year: d.year }), s: t('Recién salidos'), href: '/novedades', shot: H[2] },
    { h: t('Mi garaje'), s: t('Tu colección, expuesta como se merece'), href: d.garage, shot: H[3] },
  ];
  const steps = [
    [t('Añádelo'), t('Añade un coche con un toque desde el catálogo o desde su ficha.')],
    [t('Complétalo'), t('Mira qué te falta en cada serie y qué coleccionistas lo venden.')],
    [t('Enséñalo'), t('Tu garaje es privado hasta que decidas compartirlo.')],
  ];
  return (
    <div className="bu">
      <section className="bu-hero">
        <div className="bu-stage"><Hero h={H[0]} eager /></div>
        <div className="bu-hero-txt">
          <h1>{H[0].car.name}</h1>
          <span className="bu-mono">{t('Cada coche tiene su sitio')}</span>
          <Link href={carUrl(H[0].car.id)} className="bu-pill">{t('Descubrir la pieza del día')}</Link>
        </div>
      </section>

      <section className="bu-figs">{figs(d).map(([n, l]) => <div key={l}><strong>{n}</strong><span className="bu-mono">{l}</span></div>)}</section>

      <section className="bu-sec">
        <h2>{t('La casa {name}', { name: d.site })}</h2>
        <div className="bu-trio">
          {maison.map((x) => (
            <Link key={x.h} href={x.href} className="bu-card">
              <span className="bu-card-img"><Hero h={x.shot} /></span>
              <h3>{x.h}</h3>
              <span className="bu-mono">{x.s}</span>
              <b>{t('Ver más')}</b>
            </Link>
          ))}
        </div>
      </section>

      <section className="bu-feature">
        <div className="bu-stage soft"><Hero h={H[4]} /></div>
        <div className="bu-feature-txt">
          <h2>{t('Coches con vendedor')}</h2>
          <span className="bu-mono">{t('{n} a la venta ahora. Trato directo entre coleccionistas.', { n: num(d.s.active) })}</span>
          <Link href="/mercado" className="bu-pill">{t('Ir al mercado')}</Link>
        </div>
      </section>

      <section className="bu-sec">
        <h2>{t('Las piezas que todos persiguen')}</h2>
        <div className="bu-duo">
          {d.tiers.slice(0, 2).map((x, i) => (
            <Link key={x.tier} href={tierUrl(x.tier)} className="bu-card">
              <span className="bu-card-img wide"><Hero h={H[5 + i]} /></span>
              <h3>{t(TIER_LABEL[x.tier])}</h3>
              <span className="bu-mono">{t('{n} en el catálogo', { n: num(x.n) })}</span>
              <b>{t('Ver más')}</b>
            </Link>
          ))}
        </div>
      </section>

      <section className="bu-sec bu-new">
        <h2>{t('Novedades {year}', { year: d.year })}</h2>
        <Slider className="bu-new-sl" label={t('Novedades {year}', { year: d.year })}>
          {d.fresh.slice(0, 8).map((c) => (
            <Link key={c.id} href={carUrl(c.id)} className="bu-new-card">
              <span className="bu-new-img"><Pic car={c} /></span>
              <h3>{c.name}</h3>
              <span className="bu-mono">{c.series}</span>
            </Link>
          ))}
        </Slider>
        <Link href="/novedades" className="bu-pill">{t('Todas las novedades')}</Link>
      </section>

      <section className="bu-sec">
        <h2>{t('Por marca')}</h2>
        <div className="bu-box">
          {d.brands.slice(0, 8).map((b) => (
            <Link key={b.brand} href={brandUrl(b.brand)} className="bu-brand">
              <span className="bu-brand-img"><Pic car={{ image_url: b.image_url, name: b.brand, color: b.color }} w={420} /></span>
              <h3>{b.brand}</h3>
              <span className="bu-mono">{tn(b.models, '{n} modelo', '{n} modelos')} · {tn(b.n, '{n} versión', '{n} versiones')}</span>
            </Link>
          ))}
        </div>
      </section>

      {d.series.length > 0 && (
        <section className="bu-sec">
          <h2>{t('Series de {year}', { year: d.year })}</h2>
          <div className="bu-list">
            {d.series.map((x, i) => (
              <Link key={x.series} href={seriesUrl({ series: x.series, year: d.year })}>
                <small>{String(i + 1).padStart(2, '0')}</small><strong>{x.series}</strong><span className="bu-mono">{tn(x.n, '{n} coche', '{n} coches')}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="bu-sec bu-steps">
        <h2>{t('Mi garaje')}</h2>
        <ol>
          {steps.map(([h, p], i) => <li key={h}><small>{String(i + 1).padStart(2, '0')}</small><h3>{h}</h3><span className="bu-mono">{p}</span></li>)}
        </ol>
        <Link href={d.garage} className="bu-pill">{d.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}</Link>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------- PAGANI */
function Pagani({ d }: { d: Demo }) {
  const { t, num, heroes: H } = d;
  return (
    <div className="pa">
      <section className="pa-scene">
        <div className="pa-stage"><Hero h={H[0]} eager /></div>
        <div className="pa-mid">
          <h1>{t('Acto primero, escena una')}:<br />{H[0].car.name}.</h1>
          <div className="pa-links"><Link href={carUrl(H[0].car.id)}>{t('Descubrir')}</Link><i /><Link href="/catalogo">{t('Catálogo')}</Link></div>
        </div>
        <span className="pa-scroll"><i />{t('Desliza')}</span>
      </section>

      <section className="pa-scene dim">
        <div className="pa-stage"><Hero h={H[1]} /></div>
        <div className="pa-three">
          <Link href="/catalogo">{t('Catálogo')}</Link><i />
          <Link href={d.garage}>{t('Garaje')}</Link><i />
          <Link href="/mercado">{t('Mercado')}</Link>
        </div>
        <div className="pa-quote">{t('Cada coche tiene su sitio; el nuestro es encontrárselo.')}</div>
      </section>

      <section className="pa-scene">
        <div className="pa-stage"><Hero h={H[2]} /></div>
        <div className="pa-mid">
          <h2>{t('Acto segundo')}:<br />{t('{n} coches, desde {year}', { n: num(d.s.cars), year: d.s.miny })}.</h2>
          <div className="pa-links"><Link href="/novedades">{t('Novedades {year}', { year: d.year })}</Link><i /><Link href="/catalogo">{t('Todas las marcas')}</Link></div>
        </div>
      </section>

      <section className="pa-scene dim">
        <div className="pa-stage"><Hero h={H[5]} /></div>
        <div className="pa-cast pa-new">
          <h2>{t('Novedades {year}', { year: d.year })}</h2>
          <div>
            {d.fresh.slice(0, 4).map((c) => (
              <Link key={c.id} href={carUrl(c.id)}>
                <span className="pa-thumb"><Pic car={c} /></span>
                {c.name}<small>{c.series}</small>
              </Link>
            ))}
          </div>
          <div className="pa-links"><Link href="/novedades">{t('Todas las novedades')}</Link></div>
        </div>
      </section>

      <section className="pa-scene">
        <div className="pa-stage"><Hero h={H[3]} /></div>
        <div className="pa-mid low">
          <h2>{t('Acto tercero')}:<br />{t('las piezas que todos persiguen')}.</h2>
          <div className="pa-links">
            {d.tiers.slice(0, 3).map((x, i) => <span key={x.tier}>{i > 0 && <i />}<Link href={tierUrl(x.tier)}>{t(TIER_LABEL[x.tier])}</Link></span>)}
          </div>
        </div>
      </section>

      <section className="pa-scene dim">
        <div className="pa-stage"><Hero h={H[6]} /></div>
        <div className="pa-cast">
          <h2>{t('El reparto')}</h2>
          <div>{d.brands.slice(0, 8).map((b) => <Link key={b.brand} href={brandUrl(b.brand)}>{b.brand}<small>{num(b.n)}</small></Link>)}</div>
        </div>
      </section>

      <section className="pa-scene">
        <div className="pa-stage"><Hero h={H[7]} /></div>
        <div className="pa-mid">
          <h2>{t('Acto cuarto')}:<br />{t('{n} a la venta', { n: num(d.s.active) })}.</h2>
          <div className="pa-links"><Link href="/mercado">{t('Ir al mercado')}</Link><i /><Link href="/vender">{t('Vender un coche')}</Link></div>
        </div>
      </section>

      <section className="pa-scene dim">
        <div className="pa-stage"><Hero h={H[8]} /></div>
        <div className="pa-cast pa-nums">
          <h2>{t('El catálogo en cifras')}</h2>
          <div>{figs(d).map(([n, l]) => <span key={l}>{n}<small>{l}</small></span>)}</div>
        </div>
      </section>

      <section className="pa-scene">
        <div className="pa-stage"><Hero h={H[4]} /></div>
        <div className="pa-mid">
          <h2>{t('Acto final')}:<br />{t('el tuyo')}.</h2>
          <div className="pa-links"><Link href={d.garage}>{d.user ? t('Ir a mi garaje') : t('Crear mi garaje')}</Link><i /><Link href="/usuarios">{t('Coleccionistas')}</Link></div>
        </div>
      </section>
    </div>
  );
}

export const HOME: Record<Tema, (p: { d: Demo; children?: React.ReactNode }) => React.ReactNode> = {
  ferrari: Ferrari, 'aston-martin': AstonMartin, mclaren: McLaren, bugatti: Bugatti, pagani: Pagani,
};
