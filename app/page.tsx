import Link from 'next/link';
import { CarCard } from '@/components/ui';
import { currentYear, marks, missingInSeries, releasesByTier, seriesUrl, wishlistOf, type Car } from '@/lib/queries';
import { recommend, starters } from '@/lib/recommend';
import { get } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { activeEstilo } from '@/lib/estilo';
import { ESTILOS, demoData } from '@/components/estilos/data';
import { HOME } from '@/components/estilos/homes';

// El bloque central de la portada cambia según quién mira:
//   sin sesión       → qué es esto y cómo funciona, y los coches más codiciados del año
//   cuenta sin nada  → «¿Tienes alguno de estos?» para empezar el garaje con un toque, y los primeros pasos
//   con algo guardado → deseos, series a medias y recomendaciones; cada una, solo si hay qué enseñar

async function Section({ eyebrow, title, more, children }: { eyebrow: string; title: string; more?: [string, string]; children: React.ReactNode }) {
  return (
    <section>
      <header className="sec-head">
        <div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>
        {more && <Link href={more[0]} className="link-arrow">{more[1]}</Link>}
      </header>
      {children}
    </section>
  );
}

function Steps({ items }: { items: { href: string; title: string; text: string; go: string }[] }) {
  return (
    <ol className="pasos">
      {items.map((s, i) => (
        <li key={s.title}>
          <Link href={s.href}>
            <b aria-hidden="true">{i + 1}</b>
            <h3>{s.title}</h3>
            <p>{s.text}</p>
            <span>{s.go} →</span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Los Super Treasure Hunts con foto del año, o del anterior si aún hay pocos. */
function hunts(): { year: number; cars: Car[] } {
  const y = currentYear();
  const of = (year: number) => ({ year, cars: releasesByTier(year, 'sth', 20).cars.filter((c) => c.image_url).slice(0, 10) });
  const now = of(y);
  return now.cars.length >= 5 ? now : of(y - 1);
}

async function Visitor() {
  const { t } = await i18n();
  const h = hunts();
  const m = marks(undefined, h.cars.map((c) => c.id));
  return (
    <div className="wrap mine">
      <Section eyebrow={t('Gratis para coleccionistas')} title={t('Así funciona')}>
        <Steps items={[
          { href: '/registro', title: t('Guarda tu colección'), text: t('Busca cada coche y añádelo a tu garaje. Verás qué te falta de cada serie.'), go: t('Crear mi garaje gratis') },
          { href: '/catalogo', title: t('Marca los que buscas'), text: t('Pulsa el corazón y te avisamos cuando alguien lo ponga a la venta.'), go: t('Explorar el catálogo') },
          { href: '/mercado', title: t('Compra y vende'), text: t('Trata directamente con otros coleccionistas, con chat y valoraciones.'), go: t('Ir al mercado') },
        ]} />
      </Section>
      {h.cars.length > 0 && (
        <Section eyebrow={t('Los más buscados')} title={t('Super Treasure Hunts {year}', { year: h.year })} more={[`/catalogo?tier=sth&year=${h.year}&vista=versiones`, t('Ver todos')]}>
          <div className="rail">{h.cars.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </Section>
      )}
    </div>
  );
}

/** «¿Tienes alguno de estos?»: un toque en + los guarda y ya hay con qué recomendar. */
async function Starters({ userId }: { userId: number }) {
  const { t } = await i18n();
  const cars = starters(10);
  const m = marks(userId, cars.map((c) => c.id));
  return (
    <Section eyebrow={t('Empieza con un toque')} title={t('¿Tienes alguno de estos?')} more={['/catalogo', t('Buscar otro')]}>
      <p className="muted mine-help">{t('Pulsa + si lo tienes o el corazón si lo quieres. Con un par ya podemos recomendarte otros.')}</p>
      <div className="rail">{cars.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
    </Section>
  );
}

const FEW = 5;

async function Mine({ userId, username }: { userId: number; username: string }) {
  const { t, tn, money } = await i18n();
  const n = get<{ cars: number; wishes: number; lists: number; now: number }>(
    `SELECT (SELECT COUNT(*) FROM (SELECT created_at FROM garage WHERE user_id = ? UNION ALL SELECT created_at FROM wishlist WHERE user_id = ?) WHERE created_at > datetime('now', '-10 minutes')) now,
       (SELECT COUNT(*) FROM garage WHERE user_id = ?) cars, (SELECT COUNT(*) FROM wishlist WHERE user_id = ?) wishes,
       (SELECT COUNT(*) FROM list_items i JOIN lists l ON l.id = i.list_id WHERE l.user_id = ?) lists`, userId, userId, userId, userId, userId)!;
  // Va siempre arriba y no se quita mientras está pulsando: así nada se mueve bajo el dedo.
  const total = n.cars + n.wishes + n.lists;
  const starting = total < FEW || (n.now > 0 && total < 20);

  if (total === 0) {
    return (
      <div className="wrap mine">
        <Starters userId={userId} />
        <Section eyebrow={t('Hola, @{name}', { name: username })} title={t('Tu garaje está esperando el primer coche')}>
          <Steps items={[
            { href: '/catalogo', title: t('Añade un coche'), text: t('Búscalo por nombre, año o color y pulsa +.'), go: t('Buscar mi coche') },
            { href: '/novedades', title: t('Marca los que buscas'), text: t('Pulsa el corazón y te avisamos cuando alguien lo ponga a la venta.'), go: t('Ver novedades') },
            { href: '/vender', title: t('Vende los repetidos'), text: t('Publica un anuncio con tu foto y tu precio. Sin comisiones.'), go: t('Vender un coche') },
          ]} />
        </Section>
      </div>
    );
  }

  const wishes = n.wishes ? wishlistOf(userId) : [];
  const onSale = wishes.filter((w) => w.listing_id).slice(0, 10);
  const missing = missingInSeries(userId, 1, 10);
  const picks = recommend(userId, 10, missing.flatMap((x) => x.cars.map((c) => c.id)));
  const m = marks(userId, [...picks, ...wishes.slice(0, 10), ...missing.flatMap((x) => x.cars)].map((c) => c.id));
  return (
    <div className="wrap mine">
      {starting && <Starters userId={userId} />}
      {onSale.length > 0 ? (
        <Section eyebrow={t('Tu lista de deseos')} title={t('Ya hay quien los vende')} more={['/garaje?ver=deseos', t('Ver mi lista')]}>
          <div className="rail">
            {onSale.map((w) => (
              <CarCard key={w.id} car={w} href={`/anuncio/${w.listing_id}`}>
                <strong>{t('desde {price}', { price: money(w.min_price) })}</strong>
              </CarCard>
            ))}
          </div>
        </Section>
      ) : wishes.length > 0 && (
        <Section eyebrow={t('Tu lista de deseos')} title={t('Aún no los vende nadie')} more={['/garaje?ver=deseos', t('Ver mi lista')]}>
          <p className="muted mine-help">{t('Los verás aquí en cuanto alguien los ponga a la venta. Con un correo confirmado, también te avisamos.')}</p>
          <div className="rail">{wishes.slice(0, 10).map((w) => <CarCard key={w.id} car={w} marks={m} />)}</div>
        </Section>
      )}
      {missing.map((ms) => (
        <Section key={`${ms.series}-${ms.year}`} eyebrow={tn(ms.total - ms.have, 'Te falta {n} para completarla', 'Te faltan {n} para completarla')} title={[ms.series, ms.year].filter(Boolean).join(' ')}
          more={[seriesUrl(ms), t('Tienes {have} de {total}', { have: ms.have, total: ms.total })]}>
          <div className="rail">{ms.cars.map((c) => <CarCard key={c.id} car={c} marks={m} />)}</div>
        </Section>
      ))}
      {picks.length > 0 && (
        <Section eyebrow={t('Según lo que tienes y lo que buscas')} title={t('Te pueden gustar')}>
          <div className="rail">
            {picks.map((c) => <CarCard key={c.id} car={c} marks={m}><span className="muted small">{t(c.why.text, c.why.vars)}</span></CarCard>)}
          </div>
        </Section>
      )}
    </div>
  );
}

export default async function Home() {
  const estilo = await activeEstilo();
  const View = HOME[estilo];
  const d = await demoData(ESTILOS.find((e) => e.slug === estilo)!.first);
  return <div className="estilo e-home"><View d={d}>{d.user ? <Mine userId={d.user.id} username={d.user.username} /> : <Visitor />}</View></div>;
}
