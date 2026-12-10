import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { CarCard, MorePages } from '@/components/ui';
import { currentYear, debuts, marks, releaseYears, releasesByTier, seriesOfYear, seriesUrl } from '@/lib/queries';
import { TIER_LABEL } from '@/lib/format';
import { currentUser, type User } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { feed, garageChoices } from '@/lib/posts';
import { CommunityFlash, FeedTabs, LoginInvite, PostCard, PostForm, tabHref, type FeedTab } from '@/components/Comunidad';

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

type Params = { anio?: string; ver?: string; pag?: string; ok?: string; error?: string };

/**
 * Novedades: el feed de la comunidad (pestañas «Todo» y «Siguiendo») y los lanzamientos del año (pestaña «Lanzamientos»,
 * que es lo que había antes en esta página). Sin pestaña, «Todo»; con ?anio= y sin pestaña, «Lanzamientos», para que
 * los enlaces antiguos a un año sigan llevando al mismo sitio.
 */
export default async function Novedades({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = flat(await searchParams);
  const ver: FeedTab = sp.ver === 'todo' || sp.ver === 'siguiendo' || sp.ver === 'lanzamientos' ? sp.ver : sp.anio ? 'lanzamientos' : 'todo';
  const user = await currentUser();
  if (ver !== 'lanzamientos') return <Comunidad tab={ver} user={user} sp={sp} />;
  const { t, tn, num } = await i18n();
  const now = currentYear();
  const yearsList = releaseYears();
  const asked = parseInt(sp.anio ?? '', 10);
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
      <FeedTabs on="lanzamientos" />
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
            <Link key={y.year} href={y.year === now ? '/novedades?ver=lanzamientos' : `/novedades?ver=lanzamientos&anio=${y.year}`} className={y.year === year ? 'on' : ''} aria-current={y.year === year ? 'true' : undefined}>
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
        {t('Datos del catálogo de la comunidad (las wikis de Fandom de cada marca). Solo se conoce el año de cada coche, no la fecha exacta de salida, así que no hay calendario por meses.')}
      </p>
    </>
  );
}

/** Feed de la comunidad: publicaciones de todos o de la gente que sigue el usuario, de más reciente a más antigua. */
async function Comunidad({ tab, user, sp }: { tab: 'todo' | 'siguiendo'; user: User | null; sp: Params }) {
  const { t, tn } = await i18n();
  const asked = parseInt(sp.pag ?? '', 10) || 1;
  const { posts, total, page, pages } = feed(tab, user?.id, asked);
  const pageHref = (n: number) => tabHref(tab, n > 1 ? `&pag=${n}` : '');
  const back = pageHref(page);
  return (
    <>
      <FeedTabs on={tab} />
      <section className="cm-head">
        <p className="eyebrow">{t('Comunidad')}</p>
        <h1>{tab === 'siguiendo' ? t('Lo que publica la gente que sigues') : t('Lo último de la comunidad')}</h1>
        <p className="muted">
          {total > 0
            ? tn(total, '{n} publicación', '{n} publicaciones')
            : t('Piezas que enseñan los coleccionistas, búsquedas y preguntas. Los lanzamientos de cada año están en su pestaña.')}
        </p>
      </section>
      <CommunityFlash ok={sp.ok} error={sp.error} />
      {user
        ? <PostForm garage={garageChoices(user.id)} />
        : tab === 'todo' && <LoginInvite next="/novedades" text={t('Entra para publicar, comentar y dar «me gusta».')} />}

      {tab === 'siguiendo' && !user ? (
        <LoginInvite next="/novedades?ver=siguiendo" text={t('Entra para ver lo que publican los coleccionistas que sigues.')} />
      ) : posts.length === 0 ? (
        <div className="empty cm-empty">
          {tab === 'siguiendo' ? (
            <p>{t('Todavía no hay publicaciones de la gente que sigues.')} <Link href="/usuarios">{t('Buscar coleccionistas')}</Link> · <Link href="/novedades">{t('Ver todas las publicaciones')}</Link></p>
          ) : (
            <p>{t('Todavía no hay publicaciones.')} {user ? t('Puedes ser el primero: enseña una pieza o cuenta qué estás buscando.') : t('Cuando alguien publique algo, aparecerá aquí.')}</p>
          )}
        </div>
      ) : (
        <>
          <ul className="cm-list">
            {posts.map((p) => <li key={p.id}><PostCard p={p} viewerId={user?.id} back={back} /></li>)}
          </ul>
          <MorePages page={page} pages={pages} href={pageHref} />
        </>
      )}
    </>
  );
}
