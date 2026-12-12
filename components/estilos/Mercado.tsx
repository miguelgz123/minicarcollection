import Link from 'next/link';
import { ShopCard } from '@/components/ShopCard';
import { carUrl } from '@/lib/format';
import { sales, shop, shopOf, type Shop } from '@/lib/market';
import { carsByIds, COUNTRIES, listings, makerCounts, marks, offersOf, releasesByTier, salesOf, type Car } from '@/lib/queries';
import { recommend } from '@/lib/recommend';
import { logoFabricante } from '@/lib/logos-fabricantes';
import { HERO_CARS, TRIO } from '@/lib/site';
import type { Demo } from './data';
import { Escaparate } from './Escaparate';
import { IcoTrend } from './iconos';
import { Mark, Pic } from './parts';
import { Slider } from './Slider';
import { Trio, type TrioItem } from './Trio';

// Portada de mercado. Cada bloque tiene su propio formato para que no sea una fila de coches detrás de otra:
// blísteres · cinta de ventas · escaparate con pestañas · mosaico · lo del usuario · pieza del día · podio · novedades.

const small = (id: string) => `/hero/s/${id}.webp`;

/** Cinta con las últimas ventas, como la de la bolsa. Se para al pasar por encima. */
function Ticker({ d }: { d: Demo }) {
  const { t, money } = d;
  const rows = sales('fecha', 14);
  if (rows.length < 6) return null;
  const list = (copy: boolean) => (
    <ul aria-hidden={copy || undefined}>
      {rows.map((s) => <li key={`${s.car_id}-${s.sold_at}`}><Link href={`${carUrl(s.car_id)}/historial`} tabIndex={copy ? -1 : undefined} prefetch={false}>{s.name} <b>{money(s.price)}</b></Link></li>)}
    </ul>
  );
  return <section className="mk-tick" aria-label={t('Últimas ventas')}><strong><Mark />{t('Últimas ventas')}</strong><div><div>{list(false)}{list(true)}</div></div></section>;
}

/**
 * Franja de fabricantes de coches en miniatura (Miguel, 11 dic): Hot Wheels, Matchbox, Tomica… Primero los que tienen
 * catálogo, de más a menos fichas, y luego los «en construcción». Logo a color de Wikimedia Commons (lib/logos-fabricantes.ts)
 * o, si no hay uno con licencia, el nombre en texto en la misma caja. Cada caja lleva a /descubrir filtrado por fabricante.
 * Se mueve sola en bucle como la cinta de ventas (dos copias, la segunda oculta a lectores y teclado) y se para con el
 * ratón o el foco; con menos movimiento, o si son pocas, es una rejilla fija.
 */
function Fabricantes({ d }: { d: Demo }) {
  const { t } = d;
  const list = makerCounts().map((m, i) => ({ ...m, i })).sort((a, b) => (b.n > 0 ? 1 : 0) - (a.n > 0 ? 1 : 0) || b.n - a.n || a.i - b.i);
  if (list.length < 3) return null;
  const moving = list.length >= 8;
  const row = (copy: boolean) => (
    <ul aria-hidden={copy || undefined}>
      {list.map(({ slug, name }) => {
        const logo = logoFabricante(slug);
        return (
          <li key={slug}>
            <Link href={`/descubrir?fab=${slug}`} prefetch={false} tabIndex={copy ? -1 : undefined} aria-label={t('Ver coches de {brand}', { brand: name })} title={name}
              className={logo ? 'logo' : 'txt'}>
              {logo
                ? <img src={logo.src} width={logo.w} height={logo.h} alt="" loading="lazy" decoding="async" style={logo.z ? { scale: logo.z } : undefined} />
                : <span>{name}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <section className={`mk-fab${moving ? ' mueve' : ''}`} aria-label={t('Marcas de coches en miniatura')}>
      <div><div>{row(false)}{moving && row(true)}</div></div>
    </section>
  );
}

/** Mosaico para entrar por lo que te gusta. Los coches son de la colección de cada hueco. */
function Mosaic({ d }: { d: Demo }) {
  const { t } = d;
  const any = d.s.active > 0;
  return (
    <section className="mk-mos" aria-label={t('Colecciones')}>
      <Link href={any ? '/mercado?tier=sth' : '/descubrir?tier=sth&vista=versiones'} className="m-foil"><span><b>Super Treasure Hunt</b>{t('La caza más difícil')}</span></Link>
      <Link href="/descubrir?tier=rlc&vista=versiones" className="m-rlc"><img src={small('21-pagani-huayra-r-2024-hwf21-spectraflame-indigo-blue')} alt="" loading="lazy" /><span><b>Red Line Club</b>{t('Tiradas limitadas')}</span></Link>
      <Link href="/descubrir?marca=Nissan" className="m-jdm"><img src={small('nissan-skyline-gt-r-bnr34-2023-hnt21-silver')} alt="" loading="lazy" /><span><b>Nissan</b>{t('Skyline, Silvia, Fairlady…')}</span></Link>
      <Link href={any ? '/mercado?max=5&orden=barato' : '/descubrir'} className="m-five"><em>{t('5 €')}</em><span><b>{t('Por 5 € o menos')}</b>{t('Para empezar')}</span></Link>
      <Link href="/descubrir?marca=Porsche" className="m-por"><img src={small('porsche-carrera-gt-2025-jbk91-fayence-yellow')} alt="" loading="lazy" /><span><b>Porsche</b>{t('911, 917, Carrera GT…')}</span></Link>
    </section>
  );
}

/** Un coche al día, entre los de portada que más se mueven: gráfica de ventas reales y quién lo vende ahora. */
function Spotlight({ d }: { d: Demo }) {
  const { t, tn, money } = d;
  const offers = offersOf(HERO_CARS);
  const live = HERO_CARS.filter((id) => offers[id] && !TRIO.some((x) => x.id === id)).map((id) => ({ id, s: salesOf(id) })).filter((x) => x.s.n >= 3);
  if (!live.length) return null;
  const { id, s } = live[Math.floor(Date.now() / 864e5) % live.length];
  const car = carsByIds([id])[0];
  const who = listings({ where: `l.status = 'active' AND l.car_id = ?`, params: [id], order: 'l.price ASC', limit: 4 });
  const p = s.points.map((x) => x.price);
  const lo = Math.min(...p), hi = Math.max(...p), span = hi - lo || 1;
  const xy = p.map((v, i) => [(i * 600) / (p.length - 1), 130 - ((v - lo) / span) * 110] as const);
  const line = xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  return (
    <section className="mk-day">
      <div className="mk-day-car">
        <span className="mk-day-bg" aria-hidden="true">{car.brand}</span>
        <img src={`/hero/${id}.webp`} alt={car.name} loading="lazy" decoding="async" />
      </div>
      <div className="mk-day-data">
        <p>{t('La pieza del día')}</p>
        <h2>{car.name}</h2>
        <dl>
          <div><dt>{t('Desde')}</dt><dd>{money(offers[id].from)}</dd></div>
          <div><dt>{t('Última venta')}</dt><dd>{money(p[p.length - 1])}</dd></div>
          <div><dt>{t('Venta media')}</dt><dd>{money(s.avg)}</dd></div>
        </dl>
        <figure>
          <svg viewBox="-6 0 612 140" preserveAspectRatio="none" role="img" aria-label={t('Precio de las últimas {n} ventas: de {lo} a {hi}', { n: p.length, lo: money(lo), hi: money(hi) })}>
            <polygon points={`0,140 ${line} 600,140`} /><polyline points={line} pathLength={1} />
          </svg>
          <figcaption><span>{d.date(s.points[0].date + ' 00:00:00')}</span><span>{tn(s.n, '{n} venta', '{n} ventas')}</span><span>{d.date(s.points[s.n - 1].date + ' 00:00:00')}</span></figcaption>
        </figure>
        <ul>
          {who.map((l) => <li key={l.id}><Link href={`/anuncio/${l.id}`}><span>@{l.seller}</span><span>{t(l.condition)} · {t(l.packaging)}</span><b>{money(l.price)}</b></Link></li>)}
        </ul>
        <Link href={carUrl(id)} className="fe-btn solid">{tn(offers[id].n, 'Ver {n} oferta', 'Ver las {n} ofertas')}</Link>
      </div>
    </section>
  );
}

// País de fabricación tal como lo escribe la wiki («Thailand») → nombre en español («Tailandia»), que luego se traduce.
const PAIS = new Map(Object.values(COUNTRIES).flatMap((c) => c.names.map((x) => [x.toLowerCase(), c.label] as const)));

/**
 * Datos curiosos del modelo para su cartón en la ruleta de la portada: 2-4 de la ficha, en este orden de interés y solo
 * los que tienen dato (serie con su número, color de fábrica, ruedas, dónde se fabricó; si falta alguno, base,
 * cristales, interior o el toy #). Nada de mercado (precios, vendedores) ni cifras del coche real.
 */
function curiosidades(c: Car, t: Demo['t']): [string, string][] {
  const pais = c.country ? PAIS.get(c.country.toLowerCase()) : undefined;
  const rows: [string, string | null][] = [
    [t('Serie'), c.series ? (c.series_number ? `${c.series} (${c.series_number})` : c.series) : null],
    [t('Color'), c.color], [t('Ruedas'), c.wheel_type], [t('Fabricado en'), pais ? t(pais) : c.country],
    [t('Base'), c.base_color], [t('Cristales'), c.window_color], [t('Interior'), c.interior_color], [t('Toy #'), c.toy_number],
  ];
  return rows.filter((r): r is [string, string] => !!r[1]).slice(0, 4);
}

/** Las tres ventas más altas, en un podio. */
function Podium({ d }: { d: Demo }) {
  const { t, money, date } = d;
  const top = sales('precio', 3);
  if (top.length < 3) return null;
  return (
    <section className="mk-pod">
      <header><h2>{t('Las ventas más altas')}</h2><p>{t('Lo máximo que se ha pagado aquí por un coche')}</p></header>
      <ol>
        {top.map((s, i) => (
          <li key={s.car_id} className={`pod${i + 1}`}>
            <Link href={carUrl(s.car_id)}>
              <span className="pod-img"><Pic car={s} w={520} /></span>
              <span className="pod-step"><em>{i + 1}</em><b>{money(s.price)}</b><strong>{s.name}</strong><small>{[s.year, date(s.sold_at)].filter(Boolean).join(' · ')}</small></span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function HomeMercado({ d, children }: { d: Demo; children?: React.ReactNode }) {
  const { t, tn, num, year } = d;
  const cars = carsByIds(TRIO.map((x) => x.id));
  const trio = TRIO.flatMap((x): TrioItem[] => {
    const c = cars.find((y) => y.id === x.id);
    return c ? [{ id: c.id, href: carUrl(c.id), img: small(c.id), name: c.name, sub: [c.year, c.brand].filter(Boolean).join(' · '), tone: x.tone, specs: curiosidades(c, t) }] : [];
  });

  // Escaparate: una selección por pestaña. Sin anuncios todavía, los coches más codiciados del año, sin precio inventado.
  const N = 7;
  const picks = d.user ? recommend(d.user.id, N) : [];
  const why = new Map(picks.map((c) => [c.id, t(c.why.text, c.why.vars)]));
  const hunts = d.s.active ? [] : releasesByTier(year, 'sth', 20).cars.filter((c) => c.image_url).slice(0, N).map((c): Shop => ({ ...c, low: null, sellers: 0, last: null }));
  const tabs = ([
    ['nuevo', t('Recién puestos'), shop('nuevo', N)], ['buscados', t('Los más buscados'), hunts], ['parati', t('Te pueden gustar'), shopOf(picks)],
    ['raro', t('Piezas codiciadas'), shop('raro', N)], ['barato', t('Por 5 € o menos'), shop('barato', N)],
  ] as [string, string, Shop[]][]).filter(([, , list]) => list.length >= 3);
  // Lotes, tiendas y particulares (Miguel, 11 dic): siempre que haya mercado, aunque estén vacías, con un aviso y el enlace a vender.
  if (d.s.active) tabs.push(['lote', t('Lotes'), shop('lote', N)], ['tienda', t('Tiendas'), shop('tienda', N)], ['particular', t('Particulares'), shop('particular', N)]);
  const MORE: Record<string, string> = { nuevo: '/mercado', raro: '/mercado?orden=caro', barato: '/mercado?max=5&orden=barato', lote: '/mercado?tipo=lote', tienda: '/mercado?vende=tienda', particular: '/mercado?vende=particular' };
  const EMPTY: Record<string, string> = { lote: t('Aún no hay lotes a la venta'), tienda: t('Aún no hay tiendas vendiendo'), particular: t('Aún no hay particulares vendiendo') };
  const wished = marks(d.user?.id, tabs.flatMap(([, , list]) => list.map((c) => c.id))).wished;

  return (
    <div className="fe mk">
      {/* Cabecera (boceto de Miguel, 11 dic): la ruleta de modelos bajo un arco, el titular a lo ancho y, debajo, lo que
          es la web a la izquierda y las dos entradas (Mercado de valores, Comprar / Vender) a la derecha. */}
      <section className="mk-hero">
        {trio.length === 3 && <Trio items={trio} label={t('Piezas destacadas')} />}
        <h1>{t('La colección & el mercado de los coches a escala')}</h1>
        <div className="mk-hero-foot">
          <div className="mk-points">
            <p><Mark />{d.s.active
              ? <><b>{num(d.s.active)}</b><span>{t('a la venta ahora, de coleccionista a coleccionista')}</span></>
              : <><b>{t('Compra y vende')}</b><span>{t('de coleccionista a coleccionista')}</span></>}</p>
            <p><Mark /><b>{num(d.s.cars)}</b><span>{t('coches en el catálogo')}</span></p>
            <p><Mark /><b>{t('Garaje digital')}</b><span>{t('para tener tu colección ordenada')}</span></p>
          </div>
          <div className="mk-acts">
            <Link href="/tendencias" className="mk-act"><IcoTrend />{t('Mercado de valores')}</Link>
            <Link href="/mercado" className="mk-act solid">{t('Comprar / Vender')}</Link>
          </div>
        </div>
      </section>

      <Ticker d={d} />
      <Fabricantes d={d} />

      {tabs.length > 0 && (
        <section className="mk-sec mk-show">
          <header><h2>{t('Escaparate')}</h2><Link href={d.s.active ? '/mercado' : '/descubrir'}>{d.s.active ? tn(d.s.active, 'Ver {n} a la venta', 'Ver los {n} a la venta') : t('Explorar el catálogo')} →</Link></header>
          <Escaparate label={t('Escaparate')} tabs={tabs.map(([id, name, list]) => ({
            id, name, panel: list.length ? <>
              <div className="es-grid">{list.map((c, i) => <ShopCard key={c.id} c={c} wished={!!wished[c.id]} i={i} big={i === 0} foot={id === 'parati' ? why.get(c.id) : undefined} />)}</div>
              {MORE[id] && <p className="es-more"><Link href={MORE[id]}>{t('Ver todos')} →</Link></p>}
            </> : <div className="es-empty"><p>{EMPTY[id]}</p><Link href="/vender" className="fe-btn solid">{t('Vender un coche')}</Link></div>,
          }))} />
        </section>
      )}

      {d.user && children}
      <Mosaic d={d} />
      <Spotlight d={d} />
      <Podium d={d} />

      <section className="fe-news">
        <Slider className="fe-news-sl" prev="‹" next="›" label={t('Novedades {year}', { year })}>
          {d.fresh.slice(0, 6).map((c) => (
            <Link key={c.id} href={carUrl(c.id)} className="fe-new">
              <div className="fe-new-txt"><span>{t('Novedades {year}', { year })}</span><h3>{c.name}</h3><em>{c.series}</em></div>
              <div className="fe-new-img"><Pic car={c} w={640} /></div>
            </Link>
          ))}
        </Slider>
      </section>

      {!d.user && children}

      <section className="mk-sell">
        <div><h2>{t('¿Tienes repetidos?')}</h2><p>{t('Publica en un minuto, pon tu precio y trata directamente con el comprador. Sin comisiones.')}</p></div>
        <Link href="/vender" className="fe-btn solid">{t('Vender un coche')}</Link>
      </section>
    </div>
  );
}
