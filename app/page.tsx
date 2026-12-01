import fs from 'node:fs';
import path from 'node:path';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { CarCard } from '@/components/ui';
import { get } from '@/lib/db';
import {
  carsByIds, currentYear, marketCars, marks, missingInSeries, moreOfMyModels, newReleases, seriesProgress, seriesUrl,
  stats, tierTiles, topBrands, wishlistOf,
} from '@/lib/queries';
import { TIER_LABEL, carUrl, eur, num } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { HERO_CARS, SITE } from '@/lib/site';

/** Coche de portada: uno de la lista curada, distinto cada día. */
function heroCar(pick?: number) {
  const cars = carsByIds(HERO_CARS);
  if (cars.length === 0) return newReleases(currentYear(), 1)[0];
  // `?pieza=N` fuerza una concreta, para revisar la lista.
  const day = pick ?? Math.floor(Date.now() / 864e5);
  return cars.find((c) => c.id === HERO_CARS[day % HERO_CARS.length]) ?? cars[0];
}

export default async function Home({ searchParams }: { searchParams: Promise<{ pieza?: string }> }) {
  const pieza = Number((await searchParams).pieza);
  const user = await currentUser();
  const s = stats();
  const year = currentYear();
  const hero = heroCar(Number.isInteger(pieza) && pieza >= 0 ? pieza : undefined);
  // Los coches de portada tienen su recorte ya hecho en public/hero/, para que la primera imagen sea inmediata.
  const heroCut = hero && fs.existsSync(path.join(process.cwd(), 'public', 'hero', `${hero.id}.webp`)) ? `/hero/${hero.id}.webp` : null;
  const fresh = newReleases(year, 10);
  const brands = topBrands(8);
  const onMarket = marketCars(10);
  const tiers = tierTiles(['sth', 'th', 'rlc', 'redline']);
  const mine = user
    ? get<{ units: number; selling: number }>(
        `SELECT COALESCE(SUM(g.qty),0) units, (SELECT COUNT(*) FROM listings WHERE seller_id = ? AND status = 'active') selling
         FROM garage g WHERE g.user_id = ?`,
        user.id, user.id,
      )
    : null;
  const wishes = user ? wishlistOf(user.id) : [];
  const onSale = wishes.filter((w) => w.listing_id).slice(0, 5);
  const missing = user ? missingInSeries(user.id, 1, 5) : [];
  const more = user ? moreOfMyModels(user.id, 5) : [];
  const following = user ? seriesProgress(user.id).filter((x) => x.total >= 2 && x.have >= 2).length : 0;
  const m = marks(user?.id, [...fresh, ...onMarket, ...more, ...onSale, ...missing.flatMap((x) => x.cars)].map((c) => c.id));

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">{user ? `Hola, ${user.username}` : 'Catálogo · Garaje · Mercado'}</p>
          <h1>
            Cada coche<br />tiene su <em>sitio</em>.
          </h1>
          <p className="lead">
            {num(s.cars)} Hot Wheels catalogados desde {s.miny}. Guarda los tuyos, descubre los que te faltan y encuentra a
            quien los vende.
          </p>
          <form action="/catalogo" className="hero-search" role="search">
            <input name="q" type="search" placeholder="Busca un modelo: Skyline, 911, Bone Shaker…" aria-label="Buscar en el catálogo" />
            <button className="btn">Buscar</button>
          </form>
          <p className="row">
            {user ? (
              <>
                <Link href="/garaje" className="btn ghost">Mi garaje · {num(mine?.units ?? 0)}</Link>
                <Link href="/garaje?ver=series" className="btn ghost">Mis series · {following}</Link>
                <Link href="/garaje?ver=deseos" className="btn ghost">Deseos · {wishes.length}</Link>
              </>
            ) : (
              <>
                <Link href="/registro" className="btn ghost">Crear mi garaje</Link>
                <Link href="/catalogo" className="link-arrow">Explorar el catálogo</Link>
              </>
            )}
          </p>
        </div>
        {hero && (
          <Link href={carUrl(hero.id)} className="hero-stage" aria-label={`Coche destacado: ${hero.name}`}>
            <span className="hero-year" aria-hidden="true">{hero.year ?? ''}</span>
            <span className="hero-car">
              {heroCut
                ? <img src={heroCut} alt={hero.name} className="cut" fetchPriority="high" />
                : <CarImage src={hero.image_url} alt={hero.name} color={hero.color} width={900} eager />}
            </span>
            <span className="hero-plate">
              <span className="eyebrow">Pieza del día</span>
              <strong>{hero.name}</strong>
              <span>{[hero.year, hero.series].filter(Boolean).join(' · ')}</span>
            </span>
          </Link>
        )}
      </section>

      <ul className="figures" aria-label="El catálogo en cifras">
        <li><strong>{num(s.cars)}</strong><span>coches catalogados</span></li>
        <li><strong>{num(s.castings)}</strong><span>modelos distintos</span></li>
        <li><strong>{s.miny}–{year}</strong><span>años cubiertos</span></li>
        <li><strong>{num(s.active)}</strong><span>a la venta ahora</span></li>
      </ul>

      {onSale.length > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">Tu lista de deseos</p><h2>Ya hay quien los vende</h2></div>
            <Link href="/garaje?ver=deseos" className="link-arrow">Ver mi lista</Link>
          </header>
          <div className="rail">
            {onSale.map((w) => (
              <CarCard key={w.id} car={w} href={`/anuncio/${w.listing_id}`} eager>
                <strong>desde {eur(w.min_price)}</strong>
              </CarCard>
            ))}
          </div>
        </section>
      )}

      {missing.map((ms) => (
        <section key={`${ms.series}-${ms.year}`}>
          <header className="sec-head">
            <div><p className="eyebrow">Te faltan {ms.total - ms.have} para completarla</p><h2>{ms.series} {ms.year}</h2></div>
            <Link href={seriesUrl(ms)} className="link-arrow">Tienes {ms.have} de {ms.total}</Link>
          </header>
          <div className="rail">{ms.cars.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      ))}

      <section>
        <header className="sec-head">
          <div><p className="eyebrow">Explora por marca</p><h2>Del asfalto a la escala 1:64</h2></div>
          <Link href="/catalogo" className="link-arrow">Todas las marcas</Link>
        </header>
        <div className="brands">
          {brands.map((b, i) => (
            <Link key={b.brand} href={`/catalogo?marca=${encodeURIComponent(b.brand)}`} className="brand">
              <span className="brand-n">{String(i + 1).padStart(2, '0')}</span>
              <span className="brand-img"><CarImage src={b.image_url} alt="" color={b.color} width={420} /></span>
              <strong>{b.brand}</strong>
              <span className="muted small">{num(b.models)} modelos · {num(b.n)} versiones</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <header className="sec-head">
          <div><p className="eyebrow">Recién salidos</p><h2>Novedades {year}</h2></div>
          <Link href={`/catalogo?year=${year}&sort=recientes`} className="link-arrow">Ver todas</Link>
        </header>
        <div className="rail">{fresh.map((c, i) => <CarCard key={c.id} car={c} marks={m} eager={i < 5 && !user} />)}</div>
      </section>

      <section className="split">
        <div>
          <p className="eyebrow">Tu garaje</p>
          <h2>Tu colección, expuesta como se merece</h2>
          <ul className="ticks">
            <li><strong>Añade un coche con un toque.</strong> Búscalo y pulsa +; no hay que rellenar nada.</li>
            <li><strong>Mira qué te falta.</strong> Cada serie te dice cuántos tienes y cuáles no.</li>
            <li><strong>Enséñala o guárdatela.</strong> Tu garaje es privado hasta que decidas compartirlo.</li>
          </ul>
          <p className="row">
            <Link href={user ? '/garaje' : '/registro'} className="btn">{user ? 'Ir a mi garaje' : 'Crear mi garaje gratis'}</Link>
          </p>
        </div>
        <div className="shelf" aria-hidden="true">
          {fresh.slice(0, 6).map((c) => (
            <span key={c.id} className="tile-img"><CarImage src={c.image_url} alt="" color={c.color} width={360} /></span>
          ))}
        </div>
      </section>

      {onMarket.length > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">Mercado</p><h2>Coches con vendedor ahora mismo</h2></div>
            <Link href="/mercado" className="link-arrow">Ir al mercado</Link>
          </header>
          <div className="rail">{onMarket.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      )}

      <section>
        <header className="sec-head">
          <div><p className="eyebrow">Los más buscados</p><h2>Las piezas que todos persiguen</h2></div>
        </header>
        <div className="tiers">
          {tiers.map((t) => t.car && (
            <Link key={t.tier} href={`/catalogo?tier=${t.tier}&vista=versiones&sort=recientes`} className="tier">
              <span className="tier-img"><CarImage src={t.car.image_url} alt="" color={t.car.color} width={420} /></span>
              <strong>{TIER_LABEL[t.tier]}</strong>
              <span className="muted small">{num(t.n)} en el catálogo</span>
            </Link>
          ))}
        </div>
      </section>

      {more.length > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">Porque ya los tienes</p><h2>Más versiones de tus modelos</h2></div>
          </header>
          <div className="rail">{more.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      )}

      {!user && (
        <section className="closing">
          <h2>Empieza por un coche.</h2>
          <p>Busca el primero que tengas a mano y guárdalo. El resto de tu colección viene detrás.</p>
          <p className="row center">
            <Link href="/registro" className="btn big-btn">Crear mi garaje gratis</Link>
            <Link href="/catalogo" className="link-arrow">Antes quiero mirar</Link>
          </p>
          <p className="muted small">{SITE.name} es un proyecto independiente, sin relación con Mattel.</p>
        </section>
      )}
    </div>
  );
}
