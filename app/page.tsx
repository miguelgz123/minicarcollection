import Link from 'next/link';
import { CarCard } from '@/components/ui';
import { CarImage } from '@/components/CarImage';
import { marks, seriesAlbum, seriesUrl, wishlistOf } from '@/lib/queries';
import { carUrl } from '@/lib/format';
import { starters } from '@/lib/recommend';
import { get } from '@/lib/db';
import { currentUser } from '@/lib/auth';
import { i18n } from '@/lib/i18n';
import { activeEstilo } from '@/lib/estilo';
import { ESTILOS, demoData } from '@/components/estilos/data';
import { HOME } from '@/components/estilos/homes';

// El bloque central de la portada cambia según quién mira:
//   sin sesión       → cómo funciona, al final: lo primero son los coches en venta (components/estilos/Mercado.tsx)
//   cuenta sin nada  → «¿Tienes alguno de estos?» para empezar el garaje con un toque, y los primeros pasos
//   con algo guardado → sus deseos y la serie que tiene a medias, como un álbum. Las recomendaciones van en el escaparate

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

async function Visitor() {
  const { t } = await i18n();
  return (
    <div className="wrap mine mine-how">
      <Section eyebrow={t('Gratis para coleccionistas')} title={t('Así funciona')}>
        <Steps items={[
          { href: '/registro', title: t('Guarda tu colección'), text: t('Busca cada coche y añádelo a tu garaje. Verás qué te falta de cada serie.'), go: t('Crear mi garaje gratis') },
          { href: '/descubrir', title: t('Marca los que buscas'), text: t('Pulsa el corazón y te avisamos cuando alguien lo ponga a la venta.'), go: t('Explorar el catálogo') },
          { href: '/mercado', title: t('Compra y vende'), text: t('Trata directamente con otros coleccionistas, con chat y valoraciones.'), go: t('Ir al mercado') },
        ]} />
      </Section>
    </div>
  );
}

/** «¿Tienes alguno de estos?»: un toque en + los guarda y ya hay con qué recomendar. */
async function Starters({ userId }: { userId: number }) {
  const { t } = await i18n();
  const cars = starters(10);
  const m = marks(userId, cars.map((c) => c.id));
  return (
    <Section eyebrow={t('Empieza con un toque')} title={t('¿Tienes alguno de estos?')} more={['/descubrir', t('Buscar otro')]}>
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
            { href: '/descubrir', title: t('Añade un coche'), text: t('Búscalo por nombre, año o color y pulsa +.'), go: t('Buscar mi coche') },
            { href: '/novedades?ver=lanzamientos', title: t('Marca los que buscas'), text: t('Pulsa el corazón y te avisamos cuando alguien lo ponga a la venta.'), go: t('Ver novedades') },
            { href: '/vender', title: t('Vende los repetidos'), text: t('Publica un anuncio con tu foto y tu precio. Sin comisiones.'), go: t('Vender un coche') },
          ]} />
        </Section>
      </div>
    );
  }

  // Primero los deseos que ya se venden.
  const wishes = (n.wishes ? wishlistOf(userId) : []).sort((a, b) => Number(!!b.listing_id) - Number(!!a.listing_id));
  const selling = wishes.filter((w) => w.listing_id).length;
  const album = seriesAlbum(userId);
  return (
    <div className="wrap mine">
      {starting && <Starters userId={userId} />}
      {(wishes.length > 0 || album) && (
        <div className="mio">
          {wishes.length > 0 && (
            <section>
              <header><div><h2>{t('Tu lista de deseos')}</h2><p>{selling ? tn(selling, '{n} ya se vende', '{n} ya se venden') : t('Aún no los vende nadie')}</p></div><Link href="/garaje?ver=deseos">{t('Ver mi lista')} →</Link></header>
              <ul className="mio-list">
                {wishes.slice(0, 5).map((w) => (
                  <li key={w.id}>
                    <Link href={w.listing_id ? `/anuncio/${w.listing_id}` : carUrl(w.id)}>
                      <span className="mk-th"><CarImage src={w.image_url} alt="" color={w.color} width={160} /></span>
                      <span className="mk-what"><strong>{w.name}</strong><small>{[w.year, w.series].filter(Boolean).join(' · ')}</small></span>
                      {w.listing_id ? <b>{money(w.min_price)}</b> : <small>{t('Sin vendedores')}</small>}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {album && (
            <section>
              <header><div><h2>{[album.series, album.year].filter(Boolean).join(' ')}</h2><p>{tn(album.total - album.have, 'Te falta {n} para completarla', 'Te faltan {n} para completarla')}</p></div><Link href={seriesUrl(album)}>{t('Tienes {have} de {total}', { have: album.have, total: album.total })} →</Link></header>
              <div className="mio-bar" aria-hidden="true"><i style={{ width: `${(album.have / album.total) * 100}%` }} /></div>
              <ul className="mio-album">
                {album.cars.map((c) => (
                  <li key={c.id} className={c.owned ? 'have' : ''}>
                    <Link href={carUrl(c.id)} aria-label={`${c.name}: ${c.owned ? t('Lo tienes') : t('Te falta')}`}><CarImage src={c.image_url} alt="" color={c.color} width={240} /><span>{c.name}</span></Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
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
