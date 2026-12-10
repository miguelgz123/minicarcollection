import { PermisoCamara } from '@/components/movil/cliente';
import { MvDemo } from '@/components/movil/partes';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'App' };

export default async function MvBienvenida() {
  const { t } = await i18n();
  return (
    <section className="mv-welcome">
      <h1>{t('Tu colección,')} <em>{t('a golpe de foto')}</em></h1>
      <p>{t('Mini Car Collection reconoce tus coches en miniatura con la cámara para que no tengas que buscarlos uno a uno.')}</p>
      <MvDemo>{t('Versión de pruebas: el escáner ya lee el código del cartón y reconoce coches sueltos por foto. Los coches y precios que ves son los reales de la web.')}</MvDemo>
      <ol className="mv-steps">
        <li><i>1</i><div><b>{t('Escanea')}</b><span>{t('Un coche suelto o en su blíster, o la colección entera seguida.')}</span></div></li>
        <li><i>2</i><div><b>{t('Confirma')}</b><span>{t('Te enseñamos los más parecidos y eliges el tuyo.')}</span></div></li>
        <li><i>3</i><div><b>{t('Guarda o vende')}</b><span>{t('A tu garaje con un toque, o un anuncio hecho con la misma foto.')}</span></div></li>
      </ol>
      <div className="mv-perm">
        <h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z M12 17a4 4 0 100-8 4 4 0 000 8z" /></svg>{t('Para qué usamos la cámara')}</h2>
        <ul>
          <li>{t('Solo para hacer la foto del coche que quieres identificar, guardar o vender.')}</li>
          <li>{t('La foto no guarda dónde estás: le quitamos la ubicación antes de usarla.')}</li>
          <li>{t('No sube a ningún sitio salvo que publiques un anuncio con ella.')}</li>
        </ul>
        <PermisoCamara />
      </div>
    </section>
  );
}
