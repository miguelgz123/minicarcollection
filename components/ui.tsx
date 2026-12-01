import Link from 'next/link';
import { CarImage } from './CarImage';
import { QuickAdd, WishButton } from './client';
import type { Marks } from '@/lib/queries';
import { TIER_LABEL, carUrl, eur, pct } from '@/lib/format';

const NUM = new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions);

type CardCar = {
  id: string; name: string; year: number | null; series: string | null; color: string | null;
  image_url: string | null; tier: string;
};

export function Trend({ value }: { value: number }) {
  const cls = value > 0.05 ? 'up' : value < -0.05 ? 'down' : 'flat';
  return <span className={`trend ${cls}`}>{cls === 'up' ? '▲' : cls === 'down' ? '▼' : '•'} {pct(value)}</span>;
}

export function TierBadge({ tier }: { tier: string }) {
  if (tier === 'mainline') return null;
  return <span className={`badge tier-${tier}`}>{TIER_LABEL[tier] ?? tier}</span>;
}

/** Lo único que se dice del precio de un coche: cuántos lo venden aquí y desde cuánto. */
export function OfferLine({ offer }: { offer?: { n: number; from: number } }) {
  if (!offer) return null;
  return (
    <>
      <strong>desde {eur(offer.from)}</strong>
      <span className="offer-n">{offer.n} {offer.n === 1 ? 'vendedor' : 'vendedores'}</span>
    </>
  );
}

/** `marks` (qué tiene y qué desea el usuario) activa los botones de garaje y de deseo. */
export function CarCard({ car, children, href, marks, eager }: { car: CardCar; children?: React.ReactNode; href?: string; marks?: Marks; eager?: boolean }) {
  const owned = marks?.owned[car.id] ?? 0;
  return (
    <article className="card">
      <Link href={href ?? carUrl(car.id)} className="card-link">
        <div className="card-img">
          <CarImage src={car.image_url} alt={car.name} color={car.color} eager={eager} />
          <TierBadge tier={car.tier} />
        </div>
        <div className="card-body">
          <h3>{car.name}</h3>
          <p className="muted">{[car.year, car.series].filter(Boolean).join(' · ') || 'Sin datos de serie'}</p>
          {car.color && <p className="muted small">{car.color}</p>}
        </div>
      </Link>
      {marks && (
        <div className="card-actions">
          {owned === 0 && <WishButton carId={car.id} name={car.name} on={!!marks.wished[car.id]} />}
          <QuickAdd carId={car.id} name={car.name} owned={owned} />
        </div>
      )}
      <div className="card-foot">
        {children ?? <OfferLine offer={marks?.offers[car.id]} />}
      </div>
    </article>
  );
}

/** Pieza de la vitrina del garaje: la foto manda; debajo, lo justo para reconocerla. */
export function ShowTile({ item, eager, href }: {
  item: CardCar & { gid: number; qty: number; listing_id: number | null; model?: string | null };
  eager?: boolean; href?: string;
}) {
  return (
    <Link href={href ?? `/garaje/${item.gid}`} className="tile">
      <span className="tile-img">
        <CarImage src={item.image_url} alt={item.name} color={item.color} width={360} eager={eager} />
        <TierBadge tier={item.tier} />
        {item.qty > 1 && <span className="tile-qty" aria-label={`${item.qty} unidades`}>×{item.qty}</span>}
        {item.listing_id && <span className="tile-sale">En venta</span>}
        {item.model && item.model !== 'pending' && item.model !== 'failed' && <span className="tile-3d" title="Tiene modelo 3D">3D</span>}
      </span>
      <span className="tile-cap">
        <b>{item.name}</b>
        <span>{[item.year, item.series].filter(Boolean).join(' · ') || '—'}</span>
      </span>
    </Link>
  );
}

/** Tarjeta de un modelo (casting) que agrupa todas sus versiones. */
export function ModelCard({ m, href, eager }: {
  m: { casting: string; n: number; miny: number | null; maxy: number | null; image_url: string | null; color: string | null; owned: number; offers: number; from: number | null };
  href: string; eager?: boolean;
}) {
  const years = m.miny == null ? 'Año sin datar' : m.miny === m.maxy ? String(m.miny) : `${m.miny}–${m.maxy}`;
  return (
    <article className="card">
      <Link href={href} className="card-link">
        <div className="card-img">
          <CarImage src={m.image_url} alt={m.casting} color={m.color} eager={eager} />
          {m.owned > 0 && <span className="badge own">Tienes {m.owned}</span>}
        </div>
        <div className="card-body">
          <h3>{m.casting}</h3>
          <p className="muted">{m.n === 1 ? '1 versión' : `${NUM.format(m.n)} versiones`} · {years}</p>
        </div>
      </Link>
      <div className="card-foot">
        <OfferLine offer={m.offers ? { n: m.offers, from: m.from ?? 0 } : undefined} />
      </div>
    </article>
  );
}

export function PriceChart({ points, height = 220 }: { points: { date: string; price: number }[]; height?: number }) {
  if (points.length < 2) return null;
  const W = 720, H = height, L = 78, R = 12, T = 12, B = 26;
  const ps = points.map((p) => p.price);
  let min = Math.min(...ps), max = Math.max(...ps);
  const pad = (max - min) * 0.15 || max * 0.1 || 1;
  min = Math.max(0, min - pad); max += pad;
  const x = (i: number) => L + (i * (W - L - R)) / (points.length - 1);
  const y = (v: number) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.price).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1)},${H - B} L${L},${H - B} Z`;
  const up = ps[ps.length - 1] >= ps[0];
  const stroke = up ? 'var(--up)' : 'var(--down)';
  const month = (d: string) => {
    const [yy, mm, dd] = d.split('-').map(Number);
    return new Date(Date.UTC(yy, mm - 1, dd || 1)).toLocaleDateString('es-ES', { day: dd ? 'numeric' : undefined, month: 'short', year: '2-digit', timeZone: 'UTC' });
  };
  const ticks = [min + (max - min) * 0.1, (min + max) / 2, max - (max - min) * 0.1];
  const xt = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Evolución del precio">
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" />
          <text x={L - 8} y={y(t) + 4} textAnchor="end">{eur(t).replace(',00', '')}</text>
        </g>
      ))}
      {xt.map((i) => (
        <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
          {month(points[i].date)}
        </text>
      ))}
      <path d={area} fill={stroke} opacity=".12" />
      <path d={line} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.price)} r="7" fill="transparent">
          <title>{`${month(p.date)}: ${eur(p.price)}`}</title>
        </circle>
      ))}
      <circle cx={x(points.length - 1)} cy={y(ps[ps.length - 1])} r="4" fill={stroke} />
    </svg>
  );
}


export function Flash({ ok, error }: { ok?: string; error?: string }) {
  const msgs: Record<string, string> = {
    add: 'Coche añadido a tu garaje.', del: 'Coche retirado del garaje.', buy: '¡Compra hecha! El coche ya está en tu garaje.',
    pub: 'Anuncio publicado.', edit: 'Cambios guardados.', pub_on: 'Tu garaje ya es público: cualquiera con el enlace puede verlo.', pub_off: 'Tu garaje vuelve a ser privado.', foto: 'Foto guardada: así se verá en tu garaje.', foto_del: 'Foto quitada: vuelve la del catálogo.', cancel: 'Anuncio retirado.', dup: 'Ese coche ya tenía un anuncio activo.',
  };
  if (error) return <p className="flash err" role="alert">{error === '1' ? 'No se pudo completar la operación.' : error === 'foto' ? 'No se pudo guardar la foto. Prueba con otra.' : error}</p>;
  if (ok && msgs[ok]) return <p className="flash ok" role="status">{msgs[ok]}</p>;
  return null;
}
