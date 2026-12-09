import Link from 'next/link';
import { ShopCard } from '@/components/ShopCard';
import { CarImage } from '@/components/CarImage';
import { MvDemo } from '@/components/movil/partes';
import { PrimeraVez } from '@/components/movil/cliente';
import { currentUser } from '@/lib/auth';
import { garageOf, marks, newReleases, currentYear } from '@/lib/queries';
import { shop } from '@/lib/market';
import { mvCar } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'App' };

export default async function MvInicio() {
  const { t, num } = await i18n();
  const user = await currentUser();
  const year = currentYear();
  const nuevos = newReleases(year, 10);
  const venta = shop('nuevo', 8);
  const m = marks(user?.id, venta.map((c) => c.id));
  const mine = user ? garageOf(user.id) : [];
  const piezas = mine.reduce((a, g) => a + g.qty, 0);
  const modelos = new Set(mine.map((g) => g.casting ?? g.name)).size;
  return (
    <>
      <PrimeraVez />
      <header className="mv-home-top">
        <div>
          <div className="mv-brand">Mini Car <em>Collection</em></div>
          <p className="mv-hello">{user ? t('Hola, @{who}', { who: user.username }) : t('Tu colección, en el bolsillo')}</p>
        </div>
        <Link href="/m/mapa" className="mv-icon" aria-label={t('Mapa de pantallas')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </Link>
      </header>

      <Link href="/m/escanear" className="mv-hero">
        <span className="mv-hero-ring" aria-hidden="true"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="30" /><circle cx="50" cy="50" r="14" /></svg></span>
        <h2>{t('Hazle una foto y lo encontramos')}</h2>
        <p>{t('Apunta al coche o al blíster: te decimos cuál es, lo guardas en tu garaje o lo pones a la venta.')}</p>
        <span className="mv-btn">{t('Escanear un coche')}</span>
      </Link>
      <div className="mv-hero-two">
        <Link href="/m/escanear?serie=1"><b>{t('Toda la colección')}</b><small>{t('Uno detrás de otro')}</small></Link>
        <Link href="/m/vender"><b>{t('Vender')}</b><small>{t('Desde la foto')}</small></Link>
      </div>
      <MvDemo>{t('Versión de pruebas: el escáner ya lee el código del cartón y reconoce coches sueltos por foto. Los coches y precios que ves son los reales de la web.')}</MvDemo>

      {user && (
        <section className="mv-sec">
          <header><h2>{t('Tu garaje')}</h2><Link href="/m/garaje">{t('Ver')}</Link></header>
          <dl className="mv-stats">
            <div><dt>{t('Piezas')}</dt><dd>{num(piezas)}</dd></div>
            <div><dt>{t('Modelos')}</dt><dd>{num(modelos)}</dd></div>
            <div><dt>{t('En venta')}</dt><dd>{num(mine.filter((g) => g.listing_id).length)}</dd></div>
          </dl>
        </section>
      )}

      {venta.length > 0 && (
        <section className="mv-sec">
          <header><h2>{t('Recién puestos a la venta')}</h2><Link href="/m/mercado">{t('Mercado')}</Link></header>
          <div className="mv-rail">
            {venta.map((c, i) => <ShopCard key={c.id} c={c} wished={!!m.wished[c.id]} href={mvCar(c.id)} i={i} />)}
          </div>
        </section>
      )}

      {nuevos.length > 0 && (
        <section className="mv-sec">
          <header><h2>{t('Novedades de {year}', { year })}</h2></header>
          <div className="mv-rail">
            {nuevos.map((c) => (
              <Link key={c.id} href={mvCar(c.id)} className="mv-mini">
                <span className="mv-pic"><CarImage src={c.image_url} alt="" color={c.color} width={320} /></span>
                <strong>{c.name}</strong>
                <small>{c.series ?? ' '}</small>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
