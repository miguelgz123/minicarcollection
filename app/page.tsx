import Link from 'next/link';
import { CarCard } from '@/components/ui';
import { marks, missingInSeries, moreOfMyModels, seriesUrl, wishlistOf } from '@/lib/queries';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { activeEstilo } from '@/lib/estilo';
import { ESTILOS, demoData } from '@/components/estilos/data';
import { HOME } from '@/components/estilos/homes';

/** Lo que solo ve quien ha entrado: deseos que ya tienen vendedor, lo que le falta de una serie y más versiones de sus modelos. */
async function Mine() {
  const user = await currentUser();
  if (!user) return null;
  const { t, tn, money } = await i18n();
  const onSale = wishlistOf(user.id).filter((w) => w.listing_id).slice(0, 5);
  const missing = missingInSeries(user.id, 1, 5);
  const more = moreOfMyModels(user.id, 5);
  if (onSale.length + missing.length + more.length === 0) return null;
  const m = marks(user.id, [...more, ...onSale, ...missing.flatMap((x) => x.cars)].map((c) => c.id));
  return (
    <div className="wrap mine">
      {onSale.length > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">{t('Tu lista de deseos')}</p><h2>{t('Ya hay quien los vende')}</h2></div>
            <Link href="/garaje?ver=deseos" className="link-arrow">{t('Ver mi lista')}</Link>
          </header>
          <div className="rail">
            {onSale.map((w) => (
              <CarCard key={w.id} car={w} href={`/anuncio/${w.listing_id}`} eager>
                <strong>{t('desde {price}', { price: money(w.min_price) })}</strong>
              </CarCard>
            ))}
          </div>
        </section>
      )}
      {missing.map((ms) => (
        <section key={`${ms.series}-${ms.year}`}>
          <header className="sec-head">
            <div><p className="eyebrow">{tn(ms.total - ms.have, 'Te falta {n} para completarla', 'Te faltan {n} para completarla')}</p><h2>{ms.series} {ms.year}</h2></div>
            <Link href={seriesUrl(ms)} className="link-arrow">{t('Tienes {have} de {total}', { have: ms.have, total: ms.total })}</Link>
          </header>
          <div className="rail">{ms.cars.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      ))}
      {more.length > 0 && (
        <section>
          <header className="sec-head">
            <div><p className="eyebrow">{t('Porque ya los tienes')}</p><h2>{t('Más versiones de tus modelos')}</h2></div>
          </header>
          <div className="rail">{more.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </section>
      )}
    </div>
  );
}

export default async function Home() {
  const estilo = await activeEstilo();
  const View = HOME[estilo];
  const d = await demoData(ESTILOS.find((e) => e.slug === estilo)!.first);
  return <div className="estilo e-home"><View d={d}><Mine /></View></div>;
}
