import Link from 'next/link';
import { ChartTip } from '@/components/ChartTip';
import { db } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import {
  RANGOS, enRango, escalaPrecios, finPeriodo, inicioPeriodo, puntosLinea, rangoDe, resumenVentas, velas, ventasDeModelo, vistaDe,
  type Periodo, type Rango, type Vela, type Venta,
} from '@/lib/historial-ventas.mjs';
import '@/app/estilos/historial.css';

// Historial de ventas de un modelo: gráfico (línea o velas) + resumen + tabla. Lo usan /coche/[id]/historial y
// /m/coche/[id]/historial. Solo ventas cerradas en la web (lib/historial-ventas.mjs); nunca eBay ni estimaciones.

type I18n = Awaited<ReturnType<typeof i18n>>;
const DIA = 86_400_000;
const RANGO_TXT: Record<Rango, string> = { '30d': '30 días', '90d': '90 días', '1a': '1 año', todo: 'Todo' };

export async function HistorialVentas({ carId, base, sp, compacto = false }: { carId: string; base: string; sp: Record<string, string | undefined>; compacto?: boolean }) {
  const T = await i18n();
  const { t, tn, money, date } = T;
  const todas = ventasDeModelo(db, carId);
  if (!todas.length) {
    return <p className="empty hv-empty">{t('Aún no hay ventas registradas de este modelo.')} {t('El historial se construye solo con ventas cerradas dentro de la web.')}</p>;
  }
  const rango = rangoDe(sp.rango);
  const vista = vistaDe(sp.vista);
  const ahora = new Date();
  const ventas = enRango(todas, rango, ahora);
  const r = resumenVentas(ventas);
  const ejemplo = todas.some((v) => v.ejemplo);
  const href = (cambio: { vista?: string; rango?: string }) => {
    const q = new URLSearchParams();
    const v = cambio.vista ?? vista, g = cambio.rango ?? rango;
    if (v !== 'linea') q.set('vista', v);
    if (g !== 'todo') q.set('rango', g);
    const s = q.toString();
    return `${base}${s ? `?${s}` : ''}#grafico`;
  };
  const periodo = RANGOS[rango].periodo;
  const nota = periodo === 'dia' ? 'Cada vela es un día' : periodo === 'semana' ? 'Cada vela es una semana' : 'Cada vela es un mes';

  return (
    <div className={`hv${compacto ? ' hv-compacto' : ''}`}>
      {ejemplo && <p className="hv-demo" role="note">{t('Datos de ejemplo: estas ventas son de las cuentas de demostración, no de compradores reales.')}</p>}

      <dl className="hv-figs">
        <div><dt>{t('Ventas')}</dt><dd>{r.n}</dd></div>
        <div><dt>{t('Último precio')}</dt><dd>{money(r.ultimo)}</dd></div>
        <div><dt>{t('Mínimo')}</dt><dd>{money(r.min)}</dd></div>
        <div><dt>{t('Mediana')}</dt><dd>{money(r.mediana)}</dd></div>
        <div><dt>{t('Máximo')}</dt><dd>{money(r.max)}</dd></div>
      </dl>

      <div className="hv-bar" id="grafico">
        <p className="hv-seg" role="group" aria-label={t('Tipo de gráfico')}>
          {(['linea', 'velas'] as const).map((v) => (
            <Link key={v} href={href({ vista: v })} className={vista === v ? 'on' : undefined} aria-current={vista === v ? 'true' : undefined} scroll={false} prefetch={false}>
              {v === 'linea' ? t('Línea') : t('Velas')}
            </Link>
          ))}
        </p>
        <p className="hv-seg" role="group" aria-label={t('Periodo')}>
          {(Object.keys(RANGOS) as Rango[]).map((g) => (
            <Link key={g} href={href({ rango: g })} className={rango === g ? 'on' : undefined} aria-current={rango === g ? 'true' : undefined} scroll={false} prefetch={false}>
              {t(RANGO_TXT[g])}
            </Link>
          ))}
        </p>
      </div>

      {ventas.length === 0 ? (
        <p className="empty">{t('No hay ventas de este modelo en este periodo.')} <Link href={href({ rango: 'todo' })}>{t('Ver todo el historial')}</Link></p>
      ) : (
        <>
          <figure className="hv-chart">
            <ChartTip>
              {!compacto && <Grafico T={T} vista={vista} ventas={ventas} rango={rango} ahora={ahora} w={1000} h={330} className="hv-wide" />}
              <Grafico T={T} vista={vista} ventas={ventas} rango={rango} ahora={ahora} w={360} h={250} className={compacto ? undefined : 'hv-narrow'} />
            </ChartTip>
            <figcaption className="small muted">
              {vista === 'velas'
                ? `${t(nota)}: ${t('apertura, máximo, mínimo y cierre de sus ventas. Un periodo sin ventas no tiene vela.')}`
                : t('Cada punto es una venta. Entre dos ventas no hay datos: la línea solo las une.')}
              {' '}{t('Pasa el ratón o toca el gráfico para ver el precio.')}
            </figcaption>
          </figure>

          <div className="table-wrap">
            <table className="table hv-table">
              <caption className="sr">{t('Ventas de este modelo')}</caption>
              <thead><tr><th scope="col">{t('Fecha')}</th><th scope="col">{t('Precio')}</th><th scope="col">{t('Estado')}</th><th scope="col">{t('Formato')}</th></tr></thead>
              <tbody>
                {[...ventas].reverse().map((v) => (
                  <tr key={v.id}>
                    <td>{date(v.sold_at)}</td>
                    <td><strong>{money(v.price)}</strong></td>
                    <td>{v.condition ? t(v.condition) : '—'}</td>
                    <td>{v.packaging ? t(v.packaging) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <p className="small muted hv-fuente">
        {tn(todas.length, '{n} venta cerrada en la web en total.', '{n} ventas cerradas en la web en total.')}{' '}
        {t('Solo ventas cerradas dentro de la web. No incluye precios de eBay: allí son precios pedidos, no ventas.')}
      </p>
    </div>
  );
}

/** Gráfico SVG con eje de fechas (tiempo real, con huecos) y de precios. Cada venta o vela lleva una franja con `data-tip`. */
function Grafico({ T, vista, ventas, rango, ahora, w: W, h: H, className }: { T: I18n; vista: 'linea' | 'velas'; ventas: Venta[]; rango: Rango; ahora: Date; w: number; h: number; className?: string }) {
  const { t, tn, money, tag } = T;
  const corto = W < 500;
  const L = corto ? 50 : 62, R = 10, TOP = 12, B = 26;
  const { dias, periodo } = RANGOS[rango];
  const pts = puntosLinea(ventas);
  const vs = velas(ventas, periodo);
  // Dominio de fechas: el rango entero (con sus huecos) o, en «Todo», de la primera a la última venta.
  let x0: number, x1: number;
  if (vista === 'velas') {
    x0 = dias != null ? inicioPeriodo(ahora.getTime() - dias * DIA, periodo) : vs[0].t;
    x1 = dias != null ? finPeriodo(inicioPeriodo(ahora.getTime(), periodo), periodo) : vs[vs.length - 1].fin;
  } else {
    x0 = dias != null ? ahora.getTime() - dias * DIA : pts[0].t;
    x1 = dias != null ? ahora.getTime() : pts[pts.length - 1].t;
    if (x1 - x0 < DIA) { x0 -= DIA; x1 += DIA; }
    else if (dias == null) { const pad = (x1 - x0) * 0.03; x0 -= pad; x1 += pad; }
  }
  const lows = vista === 'velas' ? vs.map((v) => v.l) : pts.map((p) => p.precio);
  const highs = vista === 'velas' ? vs.map((v) => v.h) : pts.map((p) => p.precio);
  const esc = escalaPrecios(Math.min(...lows), Math.max(...highs));
  const x = (ms: number) => L + ((ms - x0) / (x1 - x0)) * (W - L - R);
  const y = (v: number) => TOP + (1 - (v - esc.lo) / (esc.hi - esc.lo)) * (H - TOP - B);
  const f = (n: number) => n.toFixed(1);
  const euros = (v: number) => money(v).replace(/[.,]00(?!\d)/, '');
  const span = x1 - x0;
  const fmtEje = (ms: number) => new Date(ms).toLocaleDateString(tag, span > 200 * DIA ? { month: 'short', year: '2-digit', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const fmtDia = (ms: number) => new Date(ms).toLocaleDateString(tag, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const fmtPeriodo = (v: Vela, p: Periodo) => p === 'dia' ? fmtDia(v.t)
    : p === 'semana' ? t('Semana del {fecha}', { fecha: fmtDia(v.t) })
    : new Date(v.t).toLocaleDateString(tag, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const nx = corto ? 3 : 5;
  const xt = Array.from({ length: nx }, (_, i) => x0 + ((i + 0.5) * span) / nx);
  const byId = new Map(ventas.map((v) => [v.id, v]));
  const base = H - B;

  return (
    <svg className={`chart hv-svg ${className ?? ''}`} viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={vista === 'velas' ? t('Velas del precio de venta. Los datos están en la tabla de debajo.') : t('Línea del precio de venta. Los datos están en la tabla de debajo.')}>
      {esc.ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={f(y(v))} y2={f(y(v))} className="grid" />
          <text x={L - 6} y={f(y(v) + 4)} textAnchor="end">{euros(v)}</text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={base} y2={base} className="hv-axis" />
      {xt.map((ms) => <text key={ms} x={f(x(ms))} y={H - 7} textAnchor="middle">{fmtEje(ms)}</text>)}

      {vista === 'linea' ? (() => {
        const line = pts.map((p, i) => `${i ? 'L' : 'M'}${f(x(p.t))},${f(y(p.precio))}`).join(' ');
        const up = pts[pts.length - 1].precio >= pts[0].precio;
        const color = up ? 'var(--up-ink)' : 'var(--down-ink)';
        return (
          <g className="hv-line" style={{ color }}>
            {pts.length > 1 && <path d={`${line} L${f(x(pts[pts.length - 1].t))},${base} L${f(x(pts[0].t))},${base} Z`} fill="currentColor" opacity=".1" />}
            {pts.length > 1 && <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />}
            {pts.map((p, i) => {
              const cx = x(p.t);
              const izq = i ? (x(pts[i - 1].t) + cx) / 2 : L;
              const der = i < pts.length - 1 ? (x(pts[i + 1].t) + cx) / 2 : W - R;
              const v = byId.get(p.id)!;
              const extra = [v.condition && t(v.condition), v.packaging && t(v.packaging)].filter(Boolean).join(' · ');
              return (
                <g key={p.id} className="hv-hit" data-tip={`${fmtDia(p.t)} · ${money(p.precio)}${extra ? `\n${extra}` : ''}`} data-y={f(y(p.precio))}>
                  <rect x={f(izq)} y={TOP} width={f(Math.max(1, der - izq))} height={base - TOP} fill="transparent" />
                  <circle cx={f(cx)} cy={f(y(p.precio))} r={corto ? 3 : 3.5} fill="currentColor" />
                </g>
              );
            })}
          </g>
        );
      })() : vs.map((v) => {
        const a = x(v.t), b = x(v.fin);
        const cx = (a + b) / 2;
        const bw = Math.max(2, Math.min(corto ? 12 : 18, (b - a) * 0.62));
        const top = y(Math.max(v.o, v.c)), bot = y(Math.min(v.o, v.c));
        const up = v.c >= v.o;
        const tip = `${fmtPeriodo(v, periodo)} · ${tn(v.n, '{n} venta', '{n} ventas')}\n${t('Apertura')} ${money(v.o)} · ${t('Cierre')} ${money(v.c)}\n${t('Máx.')} ${money(v.h)} · ${t('Mín.')} ${money(v.l)}`;
        return (
          <g key={v.t} className={`hv-hit hv-vela ${up ? 'up' : 'down'}`} data-tip={tip} data-y={f(y(v.h))}>
            <rect x={f(a)} y={TOP} width={f(Math.max(1, b - a))} height={base - TOP} fill="transparent" />
            <line x1={f(cx)} x2={f(cx)} y1={f(y(v.h))} y2={f(y(v.l))} stroke="currentColor" strokeWidth="1.5" />
            <rect x={f(cx - bw / 2)} y={f(top)} width={f(bw)} height={f(Math.max(2, bot - top))} fill="currentColor" />
          </g>
        );
      })}
    </svg>
  );
}
