import { i18n } from '@/lib/i18n';
import { detallePrecio, ebayVisible, etiquetaPrecio, hayRango, type Precio } from '@/lib/precios';

// Precio de referencia de un coche, con las dos fuentes SEPARADAS (nunca una cifra combinada):
//   «En Mini Car Collection» → anuncios de la propia web (lib/precios-core.mjs › precioPropio)
//   «eBay»                   → precio pedido en anuncios activos; solo con el interruptor PRECIOS_EBAY_AGREGADOS=1
// Siempre con el número de muestras, la fecha y el origen; sin datos, «Sin datos suficientes», nunca una cifra.

type I = Awaited<ReturnType<typeof i18n>>;

/** La fecha de Precio llega en ISO con «Z»; `date` de i18n ya añade la zona. */
const fechaDe = (p: Precio, date: I['date']) => (p.fecha ? date(p.fecha.replace(/Z$/, '').replace(/\.\d+$/, '')) : undefined);

/** mínimo · mediana · máximo (con rango) o solo la mediana. */
function Cifra({ p, i }: { p: Precio; i: I }) {
  const { t, money } = i;
  if (p.mediana == null) return <p className="pr-n none">{t('Sin datos suficientes')}</p>;
  if (hayRango(p)) {
    return (
      <p className="pr-n">
        <span><small>{t('mín.')}</small> {money(p.min)}</span>
        <span className="pr-med"><small>{t('mediana')}</small> <b>{money(p.mediana)}</b></span>
        <span><small>{t('máx.')}</small> {money(p.max)}</span>
      </p>
    );
  }
  return <p className="pr-n"><span className="pr-med"><small>{t('mediana')}</small> <b>{money(p.mediana)}</b></span></p>;
}

/** Bloque completo, para las fichas. */
export async function PrecioRef({ propio, ebay, className }: { propio: Precio; ebay: Precio; className?: string }) {
  const i = await i18n();
  const { t, date } = i;
  return (
    <section className={`pr-ref${className ? ` ${className}` : ''}`} aria-label={t('Precio de referencia')}>
      <div className="pr-box">
        <p className="pr-k">{propio.origen === 'propio' ? etiquetaPrecio(propio, t) : t('En Mini Car Collection')}</p>
        <Cifra p={propio} i={i} />
        <p className="pr-d">{detallePrecio(propio, t, fechaDe(propio, date))}</p>
      </div>
      {ebayVisible(ebay) && (
        <div className="pr-box pr-ebay">
          <p className="pr-k">{t('eBay · precio pedido en anuncios activos')}</p>
          <Cifra p={ebay} i={i} />
          <p className="pr-d">
            {ebay.origen === 'ebay' ? detallePrecio(ebay, t, fechaDe(ebay, date)) : t('Sin datos de eBay ahora mismo')}
            {ebay.enlace && <> · <a href={ebay.enlace} target="_blank" rel="noopener noreferrer nofollow">{t('Ver en eBay')}</a></>}
          </p>
          <p className="pr-d">{t('Precio pedido en anuncios activos de eBay (no es precio de venta)')}</p>
        </div>
      )}
    </section>
  );
}

/** Una línea, para tarjetas y listas: cifra + muestras + fecha + origen. Sin enlaces (puede ir dentro de un enlace). */
export async function PrecioLinea({ p, className }: { p: Precio; className?: string }) {
  const { t, money, date } = await i18n();
  const cls = `pr-line${className ? ` ${className}` : ''}`;
  if (p.mediana == null || p.origen === 'sin_datos') return <span className={`${cls} none`}>{t('Referencia: sin datos suficientes')}</span>;
  const cifra = hayRango(p) ? `${money(p.min)} · ${money(p.mediana)} · ${money(p.max)}` : money(p.mediana);
  const origen = p.origen === 'ebay' ? t('eBay, precio pedido') : p.datosDeEjemplo ? t('Mini Car Collection, datos de ejemplo') : t('Mini Car Collection');
  const meta = [t('{n} muestras', { n: p.muestras }), fechaDe(p, date), origen].filter(Boolean).join(' · ');
  return (
    <span className={cls}>
      <span className="pr-line-n">{hayRango(p) ? t('Referencia') : t('Mediana')} <b>{cifra}</b></span>
      <span className="pr-line-d">{meta}</span>
    </span>
  );
}

/** Línea de eBay para tarjetas: va FUERA del enlace de la tarjeta (lleva el suyo a eBay). Nada si está apagado. */
export async function PrecioEbayLinea({ p }: { p: Precio }) {
  if (!ebayVisible(p) || p.origen !== 'ebay' || p.mediana == null) return null;
  const { t, money } = await i18n();
  return (
    <p className="pr-line pr-ebay-line">
      <span className="pr-line-n">{t('eBay')} <b>{money(p.mediana)}</b></span>
      <span className="pr-line-d">
        {t('precio pedido en anuncios activos')} · {t('{n} muestras', { n: p.muestras })}
        {p.enlace && <> · <a href={p.enlace} target="_blank" rel="noopener noreferrer nofollow">{t('Ver en eBay')}</a></>}
      </span>
    </p>
  );
}
