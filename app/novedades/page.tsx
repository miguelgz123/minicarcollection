import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { CarCard } from '@/components/ui';
import { currentYear, debuts, marks, releaseYears, releasesByTier, seriesOfYear, seriesUrl } from '@/lib/queries';
import { TIER_LABEL } from '@/lib/format';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Novedades y lanzamientos') };
}

// Tipos especiales que se destacan, en este orden. Las series normales y premium van en la rejilla de series.
const SPOTLIGHT: [string, string][] = [
  ['sth', 'Los más buscados del año: versiones especiales escondidas entre los coches normales.'],
  ['th', 'Uno por caja, con el logo de la llama. Más fáciles de encontrar que los Super.'],
  ['rlc', 'Ediciones numeradas para socios del Red Line Club.'],
  ['convention', 'Coches de convenciones y eventos, de tirada muy corta.'],
];

export default async function Novedades({ searchParams }: { searchParams: Promise<{ anio?: string }> }) {
  const user = await currentUser();
  const { t, tn, num } = await i18n();
  const now = currentYear();
  const yearsList = releaseYears();
  const asked = parseInt(flat(await searchParams).anio ?? '', 10);
  const year = yearsList.some((y) => y.year === asked) ? asked : now;
  const upcoming = year > now;
  const total = yearsList.find((y) => y.year === year)?.n ?? 0;

  const first = debuts(year);
  const spots = SPOTLIGHT.map(([tier, text]) => ({ tier, text, ...releasesByTier(year, tier) })).filter((s) => s.total > 0);
  const series = seriesOfYear(year, user?.id);
  const m = marks(user?.id, [...first.cars, ...spots.flatMap((s) => s.cars)].map((c) => c.id));
  const all = `/catalogo?year=${year}&vista=versiones&sort=recientes`;

  return (
    <>
      <section className="news-head">
        <div>
          <p className="eyebrow">{upcoming ? t('Anunciados') : t('Lanzamientos')}</p>
          <h1>{upcoming ? t('Lo que viene en {year}', { year }) : t('Novedades {year}', { year })}</h1>
          <p className="muted">
            {upcoming
              ? t('{n} coches anunciados hasta ahora. La lista crece según se van conociendo, y muchos aún no tienen foto.', { n: num(total) })
              : t('{n} coches en {series} series. Marca los que ya tienes y mira qué te falta de cada una.', { n: num(total), series: num(series.length) })}
          </p>
        </div>
        <p className="sortbar" role="group" aria-label={t('Año')}>
          {yearsList.map((y) => (
            <Link key={y.year} href={y.year === now ? '/novedades' : `/novedades?anio=${y.year}`} className={y.year === year ? 'on' : ''} aria-current={y.year === year ? 'true' : undefined}>
              {y.year}{y.year > now && ` · ${t('anunciados')}`}
            </Link>
          ))}
        </p>
      </section>

      {total === 0 && <p className="empty">{t('Todavía no hay coches de {year} en el catálogo.', { year })}</p>}

      {first.total > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">{t('Modelos que se estrenan')}</p><h2>{tn(first.total, '{n} modelo nuevo en {year}', '{n} modelos nuevos en {year}', { year })}</h2></div>
            <Link href={all} className="link-arrow">{t('Todos los coches de {year}', { year })}</Link>
          </header>
          <p className="muted">{t('Modelos que no existían antes en la colección; lo demás son colores y decoraciones nuevas de modelos conocidos.')}</p>
          <div className="rail">{first.cars.map((c, i) => <CarCard key={c.id} car={c} marks={m} eager={i < 5} />)}</div>
        </section>
      )}

      {spots.map((s) => (
        <section key={s.tier}>
          <header className="sec-head">
            <div><p className="eyebrow">{t('{n} en {year}', { n: s.total, year })}</p><h2>{t(TIER_LABEL[s.tier])}</h2></div>
            <Link href={`/catalogo?year=${year}&tier=${s.tier}&vista=versiones`} className="link-arrow">{t('Ver los {n}', { n: s.total })}</Link>
          </header>
          <p className="muted">{t(s.text)}</p>
          <div className="rail">{s.cars.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      ))}

      {series.length > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">{t('Para completarlas')}</p><h2>{t('Series de {year}', { year })}</h2></div>
          </header>
          <div className="series-grid">
            {series.map((s) => (
              <Link key={s.series} href={seriesUrl({ series: s.series, year })} className="series-card">
                <span className="tile-img"><CarImage src={s.image_url} alt="" color={s.color} width={360} /></span>
                <span>
                  <strong>{s.series}</strong>
                  <span className="muted small">
                    {tn(s.n, '{n} coche', '{n} coches')}{s.premium ? ' · Premium' : ''}{user && s.have > 0 && ` · ${t('tienes {n}', { n: s.have })}`}
                  </span>
                  {user && s.have > 0 && <span className={`bar${s.have >= s.n ? ' done' : ''}`}><i style={{ width: `${(s.have / s.n) * 100}%` }} /></span>}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className="muted small">
        {t('Datos del catálogo de la comunidad (Hot Wheels Wiki). Solo se conoce el año de cada coche, no la fecha exacta de salida, así que no hay calendario por meses.')}
      </p>
    </>
  );
}
