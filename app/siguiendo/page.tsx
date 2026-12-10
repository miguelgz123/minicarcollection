import type { Metadata } from 'next';
import Link from 'next/link';
import { CarCard, Stars } from '@/components/ui';
import { PageHead } from '@/components/estilos/PageHead';
import { requireUser } from '@/lib/auth';
import { scores } from '@/lib/deals';
import { i18n } from '@/lib/i18n';
import { followFeed, followingOf } from '@/lib/social';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Siguiendo') };
}

export default async function Siguiendo() {
  const user = await requireUser('/siguiendo');
  const { t, tn, money } = await i18n();
  const people = followingOf(user.id);
  const feed = followFeed(user.id);
  const rep = scores(people.map((p) => p.id));
  return (
    <>
      <PageHead title={t('Coleccionistas')}>
        <nav className="tabs search-tabs" aria-label={t('Qué buscar')}>
          <Link href="/descubrir">{t('Coches')}</Link>
          <Link href="/usuarios">{t('Coleccionistas')}</Link>
          <Link href="/siguiendo" className="on" aria-current="page">{t('Siguiendo')} <span>{people.length}</span></Link>
        </nav>
      </PageHead>
      {people.length === 0 ? (
        <div className="empty">
          <p><strong>{t('Aún no sigues a nadie.')}</strong></p>
          <p>{t('Entra en el perfil de un coleccionista y pulsa «Seguir»: aquí verás lo que vaya poniendo a la venta.')}</p>
          <p><Link href="/usuarios?venden=1" className="btn">{t('Ver quién vende')}</Link></p>
        </div>
      ) : (
        <>
          <section>
            <div className="sec-head"><h2>{t('Lo último que venden')}</h2></div>
            {feed.length === 0 ? <p className="empty">{t('Las personas a las que sigues no tienen nada a la venta ahora mismo.')}</p> : (
              <div className="grid">
                {feed.map((l, i) => (
                  <CarCard key={l.id} car={{ ...l, id: l.car_id }} href={`/anuncio/${l.id}`} eager={i < 6}>
                    <strong>{money(l.price)}</strong>
                    <span className="muted small">@{l.seller}</span>
                  </CarCard>
                ))}
              </div>
            )}
          </section>
          <section>
            <div className="sec-head"><h2>{t('A quién sigues')}</h2></div>
            <ul className="people">
              {people.map((u) => (
                <li key={u.id}>
                  <Link href={`/u/${encodeURIComponent(u.username)}`} className="person">
                    <span className="avatar" aria-hidden="true">{u.username[0].toUpperCase()}</span>
                    <span className="person-main">
                      <strong>@{u.username}</strong>
                      <span className="muted small">{u.location ?? t('Ubicación sin indicar')}</span>
                      <Stars score={rep[u.id]} />
                    </span>
                    <span className="person-side small">
                      {u.selling > 0 && <span className="pill on">{t('{n} a la venta', { n: u.selling })}</span>}
                      {u.public ? <span className="muted">{tn(u.cars, '{n} coche en su garaje', '{n} coches en su garaje')}</span> : <span className="muted">{t('Garaje privado')}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
