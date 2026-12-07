import Link from 'next/link';
import { WishButton } from '@/components/client';
import { TierBadge } from '@/components/ui';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { sales, shop, tierCounts, type Sale, type Shop } from '@/lib/market';
import { carsByIds, marks, offersOf, releasesByTier } from '@/lib/queries';
import { TRIO } from '@/lib/site';
import type { Demo } from './data';
import { Pic } from './parts';
import { Ronda } from './Ronda';
import { Slider } from './Slider';
import { Trio } from './Trio';

// Portada de mercado: lo primero son los coches en venta con su precio. Orden: blísteres, accesos por tipo, lo último
// a la venta, lo del usuario, piezas codiciadas, ventas cerradas, baratos, novedades, la gama y el resto del mercado.

type Wished = Record<string, boolean>;

/** Ficha de producto: foto, nombre y, sobre todo, el precio. */
function Card({ c, d, wished }: { c: Shop; d: Demo; wished: Wished }) {
  const { t, tn, money } = d;
  return (
    <article className="sp">
      <Link href={carUrl(c.id)}>
        <span className="sp-img"><Pic car={c} w={420} /><TierBadge tier={c.tier} /></span>
        <strong>{c.name}</strong>
        <span className="sp-sub">{[c.year, c.series].filter(Boolean).join(' · ')}</span>
        {c.low != null ? (
          <span className="sp-price"><small>{t('Desde')}</small><b>{money(c.low)}</b></span>
        ) : <span className="sp-price none"><small>{t('Sin vendedores')}</small><b>{t('Sé el primero')}</b></span>}
        <span className="sp-foot">{[c.sellers > 0 && tn(c.sellers, '{n} vendedor', '{n} vendedores'), c.last != null && t('Última venta {price}', { price: money(c.last) })].filter(Boolean).join(' · ') || ' '}</span>
      </Link>
      <WishButton carId={c.id} name={c.name} on={!!wished[c.id]} />
    </article>
  );
}

function Rail({ title, sub, href, more, cars, d, wished, grid }: { title: string; sub?: string; href: string; more: string; cars: Shop[]; d: Demo; wished: Wished; grid?: boolean }) {
  if (!cars.length) return null;
  return (
    <section className="mk-sec">
      <header><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div><Link href={href}>{more} →</Link></header>
      <div className={grid ? 'mk-grid' : 'mk-rail'}>{cars.map((c) => <Card key={c.id} c={c} d={d} wished={wished} />)}</div>
    </section>
  );
}

function Table({ title, rows, d, rank }: { title: string; rows: Sale[]; d: Demo; rank?: boolean }) {
  const { t, money, date } = d;
  return (
    <div>
      <h2>{title}</h2>
      <ol>
        {rows.map((s, i) => (
          <li key={`${s.car_id}-${s.sold_at}`}>
            <Link href={carUrl(s.car_id)}>
              {rank && <em>{i + 1}</em>}
              <span className="mk-th"><Pic car={s} w={160} /></span>
              <span className="mk-what"><strong>{s.name}</strong><small>{[s.year, t(s.condition), t(s.packaging)].filter(Boolean).join(' · ')}</small></span>
              <span className="mk-sum"><b>{money(s.price)}</b><small>{date(s.sold_at)}</small></span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function HomeMercado({ d, children }: { d: Demo; children?: React.ReactNode }) {
  const { t, tn, num, money, heroes: H, year } = d;
  const cars = carsByIds(TRIO.map((x) => x.id));
  const offers = offersOf(TRIO.map((x) => x.id));
  const trio = TRIO.flatMap((x) => {
    const c = cars.find((y) => y.id === x.id);
    const o = offers[x.id];
    return c ? [{
      id: c.id, href: carUrl(c.id), img: `/hero/s/${c.id}.webp`, name: c.name, sub: [c.year, c.brand].filter(Boolean).join(' · '), num: c.toy_number ?? '', tone: x.tone,
      price: o ? t('Desde {price}', { price: money(o.from) }) : null, note: o ? tn(o.n, '{n} vendedor', '{n} vendedores') : t('Nadie lo vende aún. ¿Lo tienes?'),
    }] : [];
  });

  const all = shop('nuevo', 34);
  const fresh = all.slice(0, 10);
  const rare = shop('raro', 10);
  const cheap = shop('barato', 10);
  // Sin repetir lo que ya ha salido arriba.
  const seen = new Set([...fresh, ...rare, ...cheap].map((c) => c.id));
  const rest = all.filter((c) => !seen.has(c.id)).slice(0, 18);
  // Mercado aún vacío: se enseñan los coches más codiciados del año, sin precio inventado.
  const hunts: Shop[] = fresh.length ? [] : releasesByTier(year, 'sth', 20).cars.filter((c) => c.image_url).slice(0, 10).map((c) => ({ ...c, low: null, sellers: 0, last: null }));
  const wished = marks(d.user?.id, [...all, ...rare, ...cheap, ...hunts].map((c) => c.id)).wished;
  const counts = tierCounts();
  const last = sales('fecha', 6);
  const high = sales('precio', 6);

  return (
    <div className="fe mk">
      <section className="mk-hero">
        <div className="mk-hero-txt">
          <h1>{t('El mercado de los coches a escala')}</h1>
          <p>{d.s.active ? t('{n} a la venta ahora, de coleccionista a coleccionista. Y {total} coches en el catálogo.', { n: num(d.s.active), total: num(d.s.cars) }) : t('Compra y vende de coleccionista a coleccionista. Con {total} coches en el catálogo.', { total: num(d.s.cars) })}</p>
          <div className="mk-btns">
            <Link href="/mercado" className="fe-btn solid">{t('Comprar')}</Link>
            <Link href="/vender" className="fe-btn">{t('Vender')}</Link>
          </div>
          <p className="mk-hot">
            <span>{t('Busca por marca')}</span>
            {d.brands.slice(0, 6).map((b) => <Link key={b.brand} href={`/catalogo?marca=${encodeURIComponent(b.brand)}`}>{b.brand}</Link>)}
          </p>
        </div>
        {trio.length === 3 && <Trio items={trio} label={t('Piezas destacadas')} />}
      </section>

      <nav className="mk-cats" aria-label={t('Tipos de coche')}>
        {['sth', 'th', 'rlc', 'redline', 'premium', 'vintage', 'mainline'].map((k) => (
          <Link key={k} href={counts[k] ? `/mercado?tier=${k}` : `/catalogo?tier=${k}&vista=versiones`}>
            <strong>{t(TIER_LABEL[k])}</strong>
            <span>{counts[k] ? tn(counts[k], '{n} a la venta', '{n} a la venta') : t('Ver catálogo')}</span>
          </Link>
        ))}
      </nav>

      <Rail title={t('Recién puestos a la venta')} href="/mercado" more={t('Ver todos')} cars={fresh} d={d} wished={wished} />
      <Rail title={t('Los más buscados')} sub={t('Todavía no hay anuncios. Si tienes uno de estos, sé el primero en venderlo.')} href="/vender" more={t('Vender un coche')} cars={hunts} d={d} wished={wished} />

      {d.user && children}

      <Rail title={t('Piezas codiciadas')} sub={t('Super Treasure Hunt, Red Line Club, Redline y exclusivos')} href="/mercado?orden=caro" more={t('Ver todos')} cars={rare} d={d} wished={wished} />

      {last.length >= 3 && (
        <section className="mk-tables">
          <Table title={t('Últimas ventas')} rows={last} d={d} />
          <Table title={t('Las ventas más altas')} rows={high} d={d} rank />
        </section>
      )}

      <Rail title={t('Por 5 € o menos')} sub={t('Para empezar o completar una serie')} href="/mercado?max=5&orden=barato" more={t('Ver todos')} cars={cheap} d={d} wished={wished} />

      <section className="fe-news">
        <Slider className="fe-news-sl" prev="‹" next="›" label={t('Novedades {year}', { year })}>
          {d.fresh.slice(0, 6).map((c) => (
            <Link key={c.id} href={carUrl(c.id)} className="fe-new">
              <div className="fe-new-txt"><span>{t('Novedades {year}', { year })}</span><h3>{c.name}</h3><em>{c.series}</em></div>
              <div className="fe-new-img"><Pic car={c} w={640} /></div>
            </Link>
          ))}
        </Slider>
        <Link href="/novedades" className="fe-all">{t('Todas las novedades')}</Link>
      </section>

      <Rail grid title={t('Más coches a la venta')} href="/mercado" more={tn(d.s.active, 'Ver {n}', 'Ver los {n}')} cars={rest} d={d} wished={wished} />

      <section className="fe-range">
        <h2>{t('La gama')}</h2>
        <Ronda label={t('La gama')} items={H.slice(0, 10).map((h) => ({
          id: h.car.id, href: carUrl(h.car.id), img: h.img.replace('/hero/', '/hero/s/'), name: h.car.casting ?? h.car.name, sub: [h.car.year, h.car.brand].filter(Boolean).join(' · '),
        }))} />
        <Link href="/catalogo" className="fe-all">{t('Explorar el catálogo')}</Link>
      </section>

      {!d.user && children}

      <section className="mk-sell">
        <div><h2>{t('¿Tienes repetidos?')}</h2><p>{t('Publica en un minuto, pon tu precio y trata directamente con el comprador. Sin comisiones.')}</p></div>
        <Link href="/vender" className="fe-btn solid">{t('Vender un coche')}</Link>
      </section>
    </div>
  );
}
