import Link from 'next/link';
import { CarImage } from '@/components/CarImage';
import { TierBadge } from '@/components/ui';
import { Vitrina, best } from '@/components/Vitrina';
import { MvLogin, MvTop } from '@/components/movil/partes';
import { currentUser } from '@/lib/auth';
import { garageOf } from '@/lib/queries';
import { mvCar } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Mi garaje' };

export default async function MvGaraje() {
  const { t, tn, num } = await i18n();
  const user = await currentUser();
  if (!user) return (<><MvTop title={t('Mi garaje')} /><MvLogin next="/m/garaje" why={t('Entra para ver tu colección y añadir lo que escanees.')} /></>);
  const items = garageOf(user.id);
  const piezas = items.reduce((a, g) => a + g.qty, 0);
  const modelos = new Set(items.map((g) => g.casting ?? g.name)).size;
  const top = best(items, 4).map((g) => ({ ...g, href: mvCar(g.id) }));
  return (
    <>
      <MvTop title={t('Mi garaje')} right={<Link href="/m/escanear?serie=1" className="mv-icon" aria-label={t('Escanear la colección')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg></Link>} />
      {items.length === 0 ? (
        <section className="mv-empty">
          <p>{t('Tu garaje está vacío. Escanea tus coches y se guardan aquí.')}</p>
          <Link className="mv-btn block" href="/m/escanear?serie=1">{t('Escanear la colección')}</Link>
        </section>
      ) : (
        <>
          <Vitrina label={t('Lo mejor de tu garaje')} cars={top}>
            <h2>@{user.username}</h2>
            <p className="muted">{tn(piezas, '{n} pieza', '{n} piezas')} · {tn(modelos, '{n} modelo', '{n} modelos')}</p>
          </Vitrina>
          <p className="mv-p">{t('El valor de la colección se mostrará cuando haya ventas reales suficientes dentro de la web; no usamos precios estimados.')}</p>
          <section className="mv-sec">
            <header><h2>{t('Todos')}</h2><Link href="/garaje">{t('Gestionar en la web')}</Link></header>
            <div className="mv-grid">
              {items.map((g) => (
                <Link key={g.gid} href={mvCar(g.id)} className="mv-mini">
                  <span className="mv-pic"><CarImage src={g.image_url} alt="" color={g.color} width={320} /><TierBadge tier={g.tier} /></span>
                  <strong>{g.name}</strong>
                  <small>{[g.year, t(g.packaging), g.qty > 1 ? `×${num(g.qty)}` : ''].filter(Boolean).join(' · ')}</small>
                </Link>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
