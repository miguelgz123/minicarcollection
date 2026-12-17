import Link from 'next/link';
import { PageHead } from '@/components/estilos/PageHead';
import { CoverControl } from '@/components/commerce/CoverControl';
import { get } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import { TRIO } from '@/lib/site';
import { blisterSources } from '@/lib/portada';
import { carUrl } from '@/lib/format';

export async function Covers(){
  const {t,dateTime}=await i18n();
  return <>
    <PageHead title={t('Fotos de portada')} line={t('Tres blísteres de 2025 · Admiral747 en Hot Wheels Wiki')}
      action={<Link className="btn ghost" href="/">{t('Ver portada')}</Link>} />
    <p>{t('Por defecto se muestran los originales de la wiki. Si tenéis permiso, podéis guardar una copia para que se vea incluso cuando la fuente no responda.')}</p>
    <div className="mc-plans">
      {[TRIO[1],TRIO[2],TRIO[0]].map(card=>{
        const current=get<{version:string;saved_at:string}>('SELECT version,saved_at FROM cover_images WHERE code=?',card.ref);
        const item=get<{name:string;series:string}>('SELECT name,series FROM cars WHERE id=?',card.id);
        const source=blisterSources(card)[0];
        return <section className="mc-plan mc-cover" key={card.ref}>
          <div className="mc-between"><b>{card.ref}</b><span className="small">{source.startsWith('/')?t('Copia local'):t('Enlace externo')}</span></div>
          <h2><Link href={carUrl(card.id)}>{item?.name??card.id}</Link></h2>
          <p className="muted small">{item?.series}{current && <> · {dateTime(current.saved_at)}</>}</p>
          <CoverControl key={source} code={card.ref} contourHeight={card.h} version={current?.version??''} source={source} url={card.photo}/>
        </section>;
      })}
    </div>
    <p className="small muted">{t('Sube solo la foto indicada para cada referencia, con el cartón entero. JPG, PNG o WebP de entre 500 y 2.000 píxeles de ancho y hasta 900 kB.')}</p>
  </>;
}
