import { i18n } from '@/lib/i18n';
import { ebayVisible, etiquetaPrecio, hayRango, type HistoricoEbay, type Precio, type PrecioModelo } from '@/lib/precios';
import { MIN_MUESTRAS, MIN_MUESTRAS_PROPIO_RANGO } from '@/lib/precios-core.mjs';

// Precio de referencia de un coche, con las dos fuentes SEPARADAS (nunca una cifra combinada):
//   «En Mini Car Collection» → anuncios de la propia web (lib/precios-core.mjs › precioPropio)
//   «eBay»                   → precio PEDIDO en anuncios activos; solo con el interruptor PRECIOS_EBAY_AGREGADOS=1
// En la ficha, la mediana es la cifra principal y debajo van «Mínimo» y «Máximo» con su periodo dicho en claro.
// En las tarjetas, solo la mediana y una marca breve del origen. Sin dato, nada (ni «0 €»).

type I = Awaited<ReturnType<typeof i18n>>;

/** La fecha de Precio llega en ISO con «Z»; `dateTime` de i18n ya añade la zona. */
const fechaDe = (p: Precio, i: I) => (p.fecha ? i.dateTime(p.fecha.replace(/Z$/, '').replace(/\.\d+$/, '')) : undefined);
/** Día «AAAA-MM-DD» (histórico) a fecha legible. */
const diaDe = (d: string, i: I) => i.date(`${d} 00:00:00`);

/** Mediana grande, o «Sin datos suficientes». */
function Mediana({ p, i }: { p: Precio; i: I }) {
  const { t, money } = i;
  if (p.mediana == null) return <p className="pr-n none">{t('Sin datos suficientes')}</p>;
  return <p className="pr-n"><span className="pr-med"><small>{t('Mediana')}</small> <b>{money(p.mediana)}</b></span></p>;
}

/** Una fila «periodo: Mínimo X · Máximo Y». */
function Rango({ periodo, min, max, nota, i }: { periodo: string; min: number; max: number; nota?: string; i: I }) {
  const { t, money } = i;
  return (
    <div className="pr-r">
      <dt>{periodo}</dt>
      <dd><span><small>{t('Mínimo')}</small> {money(min)}</span> <span><small>{t('Máximo')}</small> {money(max)}</span>{nota && <small className="pr-r-n">{nota}</small>}</dd>
    </div>
  );
}

/**
 * Bloque completo, para las fichas. `propio` es el del último año (el de preciosDe); `propio90`, el de los últimos 90
 * días; `historico`, el mínimo y máximo de eBay de los últimos 30 días (solo con PRECIOS_EBAY_HISTORICO=1).
 */
export async function PrecioRef({ propio, ebay, propio90, historico, className }: {
  propio: Precio; ebay: Precio; propio90?: Precio | null; historico?: HistoricoEbay | null; className?: string;
}) {
  const i = await i18n();
  const { t } = i;
  const r90 = propio90 && propio90.origen === 'propio' && hayRango(propio90) ? propio90 : null;
  const r365 = propio.origen === 'propio' && hayRango(propio) ? propio : null;
  // Si el último año da lo mismo que los 90 días, se enseña una sola fila (la de 90 días, que es más concreta).
  const mismo = r90 && r365 && r90.min === r365.min && r90.max === r365.max;
  const fp = fechaDe(propio, i), fe = fechaDe(ebay, i);
  return (
    <section className={`pr-ref${className ? ` ${className}` : ''}`} aria-label={t('Precio de referencia')}>
      <div className="pr-box">
        <p className="pr-k">{propio.origen === 'propio' ? etiquetaPrecio(propio, t) : t('En Mini Car Collection')}</p>
        <Mediana p={propio} i={i} />
        {(r90 || r365) && (
          <dl className="pr-rango">
            {r90 && <Rango periodo={t('Últimos 90 días')} min={r90.min} max={r90.max} i={i} nota={t('{n} vendedores', { n: r90.muestras })} />}
            {r365 && !mismo && <Rango periodo={t('Último año')} min={r365.min} max={r365.max} i={i} nota={t('{n} vendedores', { n: r365.muestras })} />}
          </dl>
        )}
        <p className="pr-d">
          {propio.origen === 'propio'
            ? [t('Mediana de anuncios activos y vendidos en el último año, un precio por vendedor'), t('{n} vendedores', { n: propio.muestras }), fp].filter(Boolean).join(' · ')
            : t('Hacen falta al menos {n} vendedores distintos', { n: MIN_MUESTRAS })}
        </p>
        {propio.origen === 'propio' && !r365 && <p className="pr-d">{t('Mínimo y máximo, a partir de {n} vendedores distintos', { n: MIN_MUESTRAS_PROPIO_RANGO })}</p>}
      </div>
      {ebayVisible(ebay) && (
        <div className="pr-box pr-ebay">
          <p className="pr-k">{t('eBay · precio pedido en anuncios activos')}</p>
          <Mediana p={ebay} i={i} />
          {ebay.origen === 'ebay' && (hayRango(ebay) || historico) && (
            <dl className="pr-rango">
              {hayRango(ebay) && <Rango periodo={t('Anuncios activos hoy')} min={ebay.min} max={ebay.max} i={i} nota={t('{n} anuncios', { n: ebay.muestras })} />}
              {historico && (
                <Rango periodo={t('Mínimo y máximo de los últimos {n} días (anuncios activos de eBay)', { n: historico.periodo })} min={historico.min} max={historico.max} i={i}
                  nota={t('{dias} días con dato, del {desde} al {hasta}', { dias: historico.dias, desde: diaDe(historico.desde, i), hasta: diaDe(historico.hasta, i) })} />
              )}
            </dl>
          )}
          <p className="pr-d">
            {ebay.origen === 'ebay' ? [t('{n} anuncios activos', { n: ebay.muestras }), fe].filter(Boolean).join(' · ') : t('Sin datos de eBay ahora mismo')}
            {ebay.enlace && <> · <a href={ebay.enlace} target="_blank" rel="noopener noreferrer nofollow">{t('Ver en eBay')}</a></>}
          </p>
          <p className="pr-d">{t('Precio pedido en anuncios activos de eBay (no es precio de venta)')}</p>
        </div>
      )}
    </section>
  );
}

/** Una línea, para listas propias (garaje, vender): cifra + muestras + fecha + origen. Sin enlaces. Nunca eBay. */
export async function PrecioLinea({ p, className }: { p: Precio; className?: string }) {
  const i = await i18n();
  const { t, money } = i;
  const cls = `pr-line${className ? ` ${className}` : ''}`;
  if (p.mediana == null || p.origen === 'sin_datos') return <span className={`${cls} none`}>{t('Referencia: sin datos suficientes')}</span>;
  const cifra = hayRango(p) ? `${money(p.min)} · ${money(p.mediana)} · ${money(p.max)}` : money(p.mediana);
  const origen = p.origen === 'ebay' ? t('eBay, precio pedido') : p.datosDeEjemplo ? t('Mini Car Collection, datos de ejemplo') : t('Mini Car Collection');
  const meta = [t('{n} muestras', { n: p.muestras }), p.fecha ? i.date(p.fecha.replace(/Z$/, '').replace(/\.\d+$/, '')) : undefined, origen].filter(Boolean).join(' · ');
  return (
    <span className={cls}>
      <span className="pr-line-n">{hayRango(p) ? t('Referencia') : t('Mediana')} <b>{cifra}</b></span>
      <span className="pr-line-d">{meta}</span>
    </span>
  );
}

/** Marca breve del origen de una cifra de tarjeta. */
const origenBreve = (o: 'ebay' | 'propio', ejemplo: boolean | undefined, t: I['t']) =>
  o === 'ebay' ? t('eBay · precio pedido') : ejemplo ? t('Mini Car Collection · datos de ejemplo') : t('Mini Car Collection');

/**
 * Cifra de una tarjeta de coche: la mediana y su origen. Va DENTRO del enlace de la tarjeta, así que no lleva enlaces.
 * Sin dato no pinta nada. El dato llega ya leído para toda la página (preciosTarjetasDe): aquí no se consulta nada.
 */
export async function PrecioTarjeta({ p }: { p?: Precio | null }) {
  if (!p || p.mediana == null || (p.origen !== 'ebay' && p.origen !== 'propio')) return null;
  const { t, money } = await i18n();
  return (
    <span className={`pr-line pr-card${p.origen === 'ebay' ? ' pr-card-ebay' : ''}`}>
      <span className="pr-line-n">{t('Mediana')} <b>{money(p.mediana)}</b></span>
      <span className="pr-line-d">{origenBreve(p.origen, p.datosDeEjemplo, t)}</span>
    </span>
  );
}

/** Cifra de una tarjeta de modelo (varias versiones): la mediana de una versión o el tramo de medianas, de una fuente. */
export async function PrecioModeloLinea({ p }: { p?: PrecioModelo | null }) {
  if (!p) return null;
  const { t, money, tn } = await i18n();
  const cifra = p.versiones === 1 || p.desde === p.hasta ? money(p.desde) : `${money(p.desde)} – ${money(p.hasta)}`;
  return (
    <span className={`pr-line pr-card${p.origen === 'ebay' ? ' pr-card-ebay' : ''}`}>
      <span className="pr-line-n">{p.versiones === 1 ? t('Mediana') : t('Medianas')} <b>{cifra}</b></span>
      <span className="pr-line-d">{[p.versiones > 1 && tn(p.versiones, '{n} versión con dato', '{n} versiones con dato'), origenBreve(p.origen, p.datosDeEjemplo, t)].filter(Boolean).join(' · ')}</span>
    </span>
  );
}
