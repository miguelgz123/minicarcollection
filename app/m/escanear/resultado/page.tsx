import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { TierBadge } from '@/components/ui';
import { MvDemo, MvTop } from '@/components/movil/partes';
import { Apuntar, TuFoto } from '@/components/movil/cliente';
import { candidates, cleanCode, modoOf, mvCar, one, type MvSP } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: '¿Es este?' };

export default async function MvResultado({ searchParams }: { searchParams: MvSP }) {
  const { t } = await i18n();
  const sp = await searchParams;
  const modo = modoOf(sp.modo);
  const serie = one(sp.serie) === '1';
  const code = cleanCode(one(sp.codigo));
  const q = one(sp.q).trim().slice(0, 80);
  const { cars, source, year } = candidates({ code, q });
  const back = `/m/escanear?modo=${modo}${serie ? '&serie=1' : ''}`;
  const why = source === 'codigo'
    ? t('Estos coches llevan el código {code} en el catálogo: la búsqueda por código ya es real.', { code })
    : source === 'busqueda'
      ? t('Resultados de tu búsqueda en el catálogo.')
      : t('Demostración: aún no reconoce la foto. Te enseñamos 5 novedades reales de {year} para que veas cómo será.', { year });
  return (
    <>
      <MvTop title={t('¿Es este?')} back={back} sub={modo === 'blister' ? t('Blíster') : t('Suelto')} />
      <div className="mv-yours">
        <TuFoto />
        <p><strong>{t('Tu foto')}</strong>{cars.length ? t('Elige el que coincide con tu coche.') : t('No hemos encontrado nada con eso.')}</p>
      </div>
      <MvDemo>{why}</MvDemo>
      {code && source !== 'codigo' && <p className="mv-p">{t('Ningún coche del catálogo lleva el código {code}.', { code })}</p>}
      <ol className="mv-cands">
        {cars.map((c, i) => (
          <li key={c.id} className={`mv-cand${i === 0 ? ' first' : ''}`}>
            <span className="mv-pic">
              <CarImage src={c.image_url} alt="" color={c.color} width={260} eager={i < 2} />
              <TierBadge tier={c.tier} />
            </span>
            <span className="mv-cand-t">
              <span className="mv-cand-n">{t('Opción {n}', { n: i + 1 })}</span>
              <strong>{c.name}</strong>
              <small>{[c.year, c.series, c.color].filter(Boolean).join(' · ')}</small>
              {c.toy_number && <small>{t('Código')} {c.toy_number}</small>}
            </span>
            {serie ? (
              <div><Apuntar car={{ id: c.id, name: c.name, year: c.year, series: c.series, image_url: c.image_url, color: c.color, modo }} modo={modo} /></div>
            ) : (
              <Link className={`mv-btn block sm${i === 0 ? '' : ' ghost'}`} href={mvCar(c.id, modo)}>{t('Es este')}</Link>
            )}
          </li>
        ))}
      </ol>
      <section className="mv-sec">
        <header><h2>{t('Ninguno: buscar a mano')}</h2></header>
        <form className="mv-search" action="/m/escanear/resultado" role="search">
          <input type="hidden" name="modo" value={modo} />
          {serie && <input type="hidden" name="serie" value="1" />}
          <input type="search" name="q" defaultValue={q} placeholder={t('Nombre, serie o año')} aria-label={t('Buscar en el catálogo')} enterKeyHint="search" />
          <button className="mv-btn" type="submit">{t('Buscar')}</button>
        </form>
        <div className="mv-acts"><Link className="mv-btn ghost block" href={back}>{t('Repetir la foto')}</Link></div>
      </section>
    </>
  );
}
