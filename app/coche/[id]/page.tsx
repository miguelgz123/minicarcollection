import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { CarCard, PriceChart, TierBadge } from '@/components/ui';
import { all } from '@/lib/db';
import { getCar, listings, marks, salesOf, seriesContext, seriesUrl, type Car } from '@/lib/queries';
import { SubmitButton, WishButton } from '@/components/client';
import { CONDITIONS, KIND_LABEL, PACKAGINGS, dateEs, eur } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { addToGarage } from '@/app/actions';

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const car = getCar(decodeURIComponent((await params).id));
  return { title: car ? [car.name, car.year].filter(Boolean).join(' ') : 'Coche no encontrado' };
}

export default async function CarPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string }> }) {
  const { id } = await params;
  const justAdded = (await searchParams).ok === 'add';
  const car = getCar(decodeURIComponent(id));
  if (!car) notFound();
  const user = await currentUser();
  const sales = salesOf(car.id);
  const forSale = listings({ where: `l.status = 'active' AND l.car_id = ?`, params: [car.id], order: 'l.price ASC' });
  const sold = listings({ where: `l.status = 'sold' AND l.car_id = ?`, params: [car.id], order: 'l.sold_at DESC', limit: 8 });
  const others = all<Car>(
    'SELECT * FROM cars WHERE casting = ? AND id != ? ORDER BY (image_url IS NULL), year DESC LIMIT 12',
    car.casting, car.id,
  );
  const m = marks(user?.id, [car.id, ...others.map((c) => c.id)]);
  const ctx = seriesContext(user?.id, car);
  const owned = user ? all<{ n: number }>('SELECT COALESCE(SUM(qty),0) n FROM garage WHERE user_id = ? AND car_id = ?', user.id, car.id)[0].n : 0;
  const specs: [string, string | null | number][] = [
    ['Clase', car.kind !== 'car' ? KIND_LABEL[car.kind] ?? null : null], ['Año', car.year], ['Serie', car.series], ['Nº en la serie', car.series_number], ['Nº de colección', car.collector_number],
    ['Toy #', car.toy_number], ['Color', car.color], ['Tampo (decoración)', car.tampo], ['Base', car.base_color],
    ['Cristales', car.window_color], ['Interior', car.interior_color], ['Ruedas', car.wheel_type],
    ['Fabricado en', car.country], ['Notas', car.notes],
  ];
  return (
    <>
      <p className="crumbs">
        <Link href="/catalogo">Catálogo</Link>
        {car.casting && <> › </>}
        {car.casting && <Link href={`/catalogo?casting=${encodeURIComponent(car.casting)}`}>{car.casting}</Link>}
      </p>
      <div className="detail">
        <div className="detail-img">
          <CarImage src={car.image_url} alt={car.name} color={car.color} width={900} eager />
        </div>
        <div>
          <TierBadge tier={car.tier} />
          <h1>{car.name}</h1>
          <p className="muted">
            {car.year}
            {car.series && <> · <Link href={`/catalogo?series=${encodeURIComponent(car.series)}`}>{car.series}</Link></>}
            {car.color && <> · {car.color}</>}
          </p>
          {ctx && car.series && (
            <p className="series-ctx">
              <Link href={seriesUrl({ series: car.series, year: car.year })}>
                Serie de {ctx.total} versiones{user ? ` · tienes ${ctx.have}` : ''} →
              </Link>
            </p>
          )}
          <div className="price-box">
            <div>
              <span className="muted small">A la venta</span>
              <strong className="big">{forSale.length ? `desde ${eur(forSale[0].price)}` : 'Nadie lo vende'}</strong>
              {forSale.length > 0 && <span className="muted small">{forSale.length} {forSale.length === 1 ? 'vendedor' : 'vendedores'}</span>}
            </div>
            <div>
              <span className="muted small">Precio medio de venta</span>
              <strong>{sales.avg != null ? eur(sales.avg) : 'Sin ventas aún'}</strong>
              {sales.n > 0 && <span className="muted small">{sales.n} {sales.n === 1 ? 'venta registrada' : 'ventas registradas'}</span>}
            </div>
          </div>

          {owned > 0 && (
            <p className="flash ok" role="status">
              {justAdded ? '✓ Añadido. ' : ''}Tienes {owned} en tu garaje. <Link href="/garaje">Ver mi garaje →</Link>
            </p>
          )}
          <details className="panel" open={owned === 0}>
            <summary>{owned > 0 ? 'Añadir otra unidad' : 'Añadir a mi garaje'}</summary>
            <form action={addToGarage} className="form-grid">
              <input type="hidden" name="car_id" value={car.id} />
              <label>Estado<select name="condition" defaultValue="Como nuevo">{CONDITIONS.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Formato<select name="packaging">{PACKAGINGS.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Unidades<input name="qty" type="number" min="1" max="99" defaultValue="1" /></label>
              <label>Pagué por unidad (€)<input name="paid" inputMode="decimal" placeholder="opcional" /></label>
              <SubmitButton pendingText="Añadiendo…">Añadir al garaje</SubmitButton>
            </form>
            {!user && <p className="muted small">Te pediremos entrar o crear tu garaje; es un momento.</p>}
          </details>
          <p className="row">
            {owned === 0 && <WishButton carId={car.id} name={car.name} on={!!m.wished[car.id]} label />}
            <Link className="btn ghost" href={`/vender?coche=${encodeURIComponent(car.id)}`}>Vender este coche</Link>
            {forSale.length > 0 && <a className="btn ghost" href="#en-venta">Ver {forSale.length} a la venta</a>}
          </p>
        </div>
      </div>

      <section className="two">
        <div className="panel">
          <h2>Evolución del precio</h2>
          {sales.points.length >= 2 ? (
            <PriceChart points={sales.points} />
          ) : (
            <p className="empty">Todavía no hay ventas suficientes de este coche para dibujar su evolución. El gráfico se construye solo con ventas reales hechas aquí.</p>
          )}
        </div>
        <div className="panel">
          <h2>Ficha</h2>
          <dl className="specs">
            {specs.filter(([, v]) => v != null && v !== '').map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          {car.source_url && (
            <p className="small muted">Fuente: <a href={car.source_url} target="_blank" rel="noreferrer">Hot Wheels Wiki</a></p>
          )}
        </div>
      </section>

      <section id="en-venta">
        <h2>A la venta ({forSale.length})</h2>
        {forSale.length === 0 ? (
          <p className="empty">Nadie vende este coche ahora mismo. <Link href={`/vender?coche=${encodeURIComponent(car.id)}`}>¿Tienes uno? Véndelo</Link>.</p>
        ) : (
          <div className="table-wrap"><table className="table">
            <thead><tr><th>Precio</th><th>Estado</th><th>Formato</th><th>Vendedor</th><th /></tr></thead>
            <tbody>
              {forSale.map((l) => (
                <tr key={l.id}>
                  <td><strong>{eur(l.price)}</strong></td><td>{l.condition}</td><td>{l.packaging}</td>
                  <td>{l.seller_public ? <Link href={`/u/${encodeURIComponent(l.seller)}`}>@{l.seller}</Link> : `@${l.seller}`}{l.seller_location && <span className="muted"> · {l.seller_location}</span>}</td>
                  <td><Link className="btn sm" href={`/anuncio/${l.id}`}>Ver anuncio</Link></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        {sold.length > 0 && (
          <>
            <h3>Últimas ventas en Garaje 1:64</h3>
            <div className="table-wrap"><table className="table">
              <tbody>
                {sold.map((l) => (
                  <tr key={l.id}><td>{dateEs(l.sold_at)}</td><td><strong>{eur(l.price)}</strong></td><td>{l.condition} · {l.packaging}</td></tr>
                ))}
              </tbody>
            </table></div>
          </>
        )}
      </section>

      {others.length > 0 && (
        <section>
          <div className="sec-head">
            <h2>Otras versiones de {car.casting}</h2>
            <Link href={`/catalogo?casting=${encodeURIComponent(car.casting ?? '')}`}>Ver todas →</Link>
          </div>
          <div className="grid">{others.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      )}
    </>
  );
}
