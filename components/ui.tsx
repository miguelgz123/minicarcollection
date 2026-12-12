import { EN } from '@/lib/i18n/en';
import Link from 'next/link';
import { CarImage } from './CarImage';
import { QuickAdd, WishButton } from './client';
import { PrecioModeloLinea, PrecioTarjeta } from './PrecioRef';
import type { Marks } from '@/lib/queries';
import type { Precio, PrecioModelo } from '@/lib/precios';
import { TIER_LABEL, carUrl } from '@/lib/format';
import { i18n } from '@/lib/i18n';

type CardCar = {
  id: string; name: string; year: number | null; series: string | null; color: string | null;
  image_url: string | null; tier: string;
};

export async function TierBadge({ tier }: { tier: string }) {
  if (tier === 'mainline') return null;
  const { t } = await i18n();
  return <span className={`badge tier-${tier}`}>{TIER_LABEL[tier] ? t(TIER_LABEL[tier]) : tier}</span>;
}

/** Reputación de un usuario: nota media y nº de valoraciones, siempre de tratos terminados. */
export async function Stars({ score, bare }: { score?: { avg: number; n: number }; bare?: boolean }) {
  const { t, tn, decimal } = await i18n();
  if (!score || score.n === 0) return <span className="muted small">{t('Sin valoraciones aún')}</span>;
  const full = Math.round(score.avg);
  return (
    <span className="stars" title={t('{n} de 5', { n: decimal(score.avg) })}>
      <span aria-hidden="true"><b>{'★'.repeat(full)}</b>{'★'.repeat(5 - full)}</span>
      {bare
        ? <span className="sr">{t('{n} de 5', { n: full })}</span>
        : <span className="small"> {decimal(score.avg)} · {tn(score.n, '{n} valoración', '{n} valoraciones')}</span>}
    </span>
  );
}

/** Lo único que se dice del precio de un coche: cuántos lo venden aquí y desde cuánto. */
async function OfferLine({ offer }: { offer?: { n: number; from: number } }) {
  if (!offer) return null;
  const { t, tn, money } = await i18n();
  return (
    <>
      <strong>{t('desde {price}', { price: money(offer.from) })}</strong>
      <span className="offer-n">{tn(offer.n, '{n} vendedor', '{n} vendedores')}</span>
    </>
  );
}

/** `marks` (qué tiene y qué desea el usuario) activa los botones de garaje y de deseo. */
/** `precio`: la mediana ya leída para toda la página (preciosTarjetasDe); sin ella la tarjeta no enseña precio. */
export async function CarCard({ car, children, href, marks, eager, precio }: { car: CardCar; children?: React.ReactNode; href?: string; marks?: Marks; eager?: boolean; precio?: Precio | null }) {
  const { t } = await i18n();
  const owned = marks?.owned[car.id] ?? 0;
  return (
    <article className="card">
      <Link href={href ?? carUrl(car.id)} className="card-link">
        <div className="card-img">
          <CarImage src={car.image_url} alt="" color={car.color} eager={eager} />
          <TierBadge tier={car.tier} />
        </div>
        <div className="card-body">
          <h3>{car.name}</h3>
          <p className="muted">{[car.year, car.series].filter(Boolean).join(' · ') || t('Sin datos de serie')}</p>
          {car.color && <p className="muted small">{car.color}</p>}
          <PrecioTarjeta p={precio} />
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
export async function ShowTile({ item, eager, href }: {
  item: CardCar & { gid: number; qty: number; listing_id: number | null; model?: string | null };
  eager?: boolean; href?: string;
}) {
  const { t, tn } = await i18n();
  return (
    <Link href={href ?? `/garaje/${item.gid}`} className="tile">
      <span className="tile-img">
        <CarImage src={item.image_url} alt="" color={item.color} width={360} eager={eager} />
        <TierBadge tier={item.tier} />
        {item.qty > 1 && <span className="tile-qty" aria-label={tn(item.qty, '{n} unidad', '{n} unidades')}>×{item.qty}</span>}
        {item.listing_id && <span className="tile-sale">{t('En venta')}</span>}
        {item.model && item.model !== 'pending' && item.model !== 'failed' && <span className="tile-3d" title={t('Tiene modelo 3D')}>3D</span>}
      </span>
      <span className="tile-cap">
        <b>{item.name}</b>
        <span>{[item.year, item.series].filter(Boolean).join(' · ') || '—'}</span>
      </span>
    </Link>
  );
}

/** Tarjeta de un modelo (casting) que agrupa todas sus versiones. */
export async function ModelCard({ m, href, eager, precio }: {
  m: { casting: string; n: number; miny: number | null; maxy: number | null; image_url: string | null; color: string | null; owned: number; offers: number; from: number | null };
  href: string; eager?: boolean;
  /** Medianas de sus versiones, de una sola fuente (preciosModelosDe). */
  precio?: PrecioModelo | null;
}) {
  const { t, tn } = await i18n();
  const years = m.miny == null ? t('Año sin datar') : m.miny === m.maxy ? String(m.miny) : `${m.miny}–${m.maxy}`;
  return (
    <article className="card">
      <Link href={href} className="card-link">
        <div className="card-img">
          <CarImage src={m.image_url} alt="" color={m.color} eager={eager} />
          {m.owned > 0 && <span className="badge own">{t('Tienes {n}', { n: m.owned })}</span>}
        </div>
        <div className="card-body">
          <h3>{m.casting}</h3>
          <p className="muted">{tn(m.n, '{n} versión', '{n} versiones')} · {years}</p>
          <PrecioModeloLinea p={precio} />
        </div>
      </Link>
      <div className="card-foot">
        <OfferLine offer={m.offers ? { n: m.offers, from: m.from ?? 0 } : undefined} />
      </div>
    </article>
  );
}

export async function PriceChart({ points, height = 220 }: { points: { date: string; price: number }[]; height?: number }) {
  if (points.length < 2) return null;
  const { t, money, tag } = await i18n();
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
  const stroke = up ? 'var(--up-ink)' : 'var(--down-ink)';
  const month = (d: string) => {
    const [yy, mm, dd] = d.split('-').map(Number);
    return new Date(Date.UTC(yy, mm - 1, dd || 1)).toLocaleDateString(tag, { day: dd ? 'numeric' : undefined, month: 'short', year: '2-digit', timeZone: 'UTC' });
  };
  const ticks = [min + (max - min) * 0.1, (min + max) / 2, max - (max - min) * 0.1].map((v) => (max - min > 6 ? Math.round(v) : v));
  const xt = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t('Evolución del precio')}>
      {ticks.map((tick, i) => (
        <g key={i}>
          <line x1={L} x2={W - R} y1={y(tick)} y2={y(tick)} className="grid" />
          <text x={L - 8} y={y(tick) + 4} textAnchor="end">{money(tick).replace(/[.,]00(?!\d)/, '')}</text>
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
          <title>{`${month(p.date)}: ${money(p.price)}`}</title>
        </circle>
      ))}
      <circle cx={x(points.length - 1)} cy={y(ps[ps.length - 1])} r="4" fill={stroke} />
    </svg>
  );
}


/** Anterior y siguiente, cuando una colección no cabe en una página. */
export async function MorePages({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  const { t } = await i18n();
  if (pages < 2) return null;
  return (
    <p className="row between">
      {page > 1 ? <Link href={href(page - 1)} className="btn ghost">{t('← Anterior')}</Link> : <span />}
      <span className="muted">{t('Página {n} de {total}', { n: page, total: pages })}</span>
      {page < pages ? <Link href={href(page + 1)} className="btn ghost">{t('Siguiente →')}</Link> : <span />}
    </p>
  );
}

export async function Flash({ ok, error }: { ok?: string; error?: string }) {
  const { t } = await i18n();
  const msgs: Record<string, string> = {
    add: 'Coche añadido a tu garaje.', del: 'Coche retirado del garaje.', buy: '¡Compra hecha! El coche ya está en tu garaje.',
    pub: 'Anuncio publicado.', edit: 'Cambios guardados.', pub_on: 'Tu garaje ya es público: cualquiera con el enlace puede verlo.', pub_off: 'Tu garaje vuelve a ser privado.', foto: 'Foto guardada: así se verá en tu garaje.', foto_del: 'Foto quitada: vuelve la del catálogo.', cancel: 'Anuncio retirado.', perfil: 'Perfil guardado.', dup: 'Ese coche ya tenía un anuncio activo.',
  };
  // Los errores llegan en la dirección: solo se enseñan las frases que escribe la propia web (las del diccionario).
  if (error) return <p className="flash err" role="alert">{error === '1' ? t('No se pudo completar la operación.') : error === 'foto' ? t('No se pudo guardar la foto. Prueba con otra.') : Object.hasOwn(EN, error) ? t(error) : t('No se pudo completar la operación.')}</p>;
  if (ok && Object.hasOwn(msgs, ok)) return <p className="flash ok" role="status">{t(msgs[ok])}</p>;
  return null;
}
