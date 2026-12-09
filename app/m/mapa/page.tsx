import Link from 'next/link';
import { MvTop } from '@/components/movil/partes';
import { currentUser } from '@/lib/auth';
import { dealsOf } from '@/lib/deals';
import { shop } from '@/lib/market';
import { newReleases, currentYear } from '@/lib/queries';
import { mvCar } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Mapa de pantallas' };

/** Índice del prototipo: todas las pantallas, con ejemplos de verdad sacados del catálogo. */
export default async function MvMapa() {
  const { t } = await i18n();
  const user = await currentUser();
  const ejemplo = shop('nuevo', 1)[0] ?? newReleases(currentYear(), 1)[0];
  const trato = user ? dealsOf(user.id)[0] : undefined;
  const coche = ejemplo ? mvCar(ejemplo.id) : '/m/mercado';
  const grupos: [string, [string, string, string][]][] = [
    [t('Entrada'), [
      [t('Bienvenida y permiso de cámara'), t('Para qué es la cámara y que la foto no guarda la ubicación'), '/m/bienvenida'],
      [t('Inicio'), t('Escanear, tu garaje y lo último a la venta'), '/m'],
    ]],
    [t('Escanear'), [
      [t('Escáner'), t('Visor con marco, modos suelto y blíster'), '/m/escanear'],
      [t('¿Es este? · sin código'), t('5 coches reales de muestra: aún no reconoce la foto'), '/m/escanear/resultado?modo=suelto'],
      [t('¿Es este? · con código'), t('Búsqueda real por el código del blíster (HRR75)'), '/m/escanear/resultado?modo=blister&codigo=HRR75'],
      [t('Escanear la colección'), t('Escáner en modo serie, con contador'), '/m/escanear?serie=1'],
      [t('Lista de la colección'), t('Lo escaneado y «añadir todo al garaje» (con 3 de ejemplo)'), '/m/escanear/coleccion?demo=1'],
    ]],
    [t('Coches y mercado'), [
      [t('Ficha del coche'), ejemplo ? ejemplo.name : t('Un coche del catálogo'), coche],
      [t('Mercado'), t('Lo que está a la venta, con buscador'), '/m/mercado'],
      [t('Vender desde la foto'), t('La foto y el modo rellenan el anuncio'), ejemplo ? `/m/vender?coche=${encodeURIComponent(ejemplo.id)}&modo=blister` : '/m/vender'],
    ]],
    [t('Tu cuenta'), [
      [t('Garaje'), t('Tu colección, sin valores estimados'), '/m/garaje'],
      [t('Tratos'), t('Tus conversaciones de compraventa'), '/m/chat'],
      [t('Un trato'), trato ? `${trato.name}` : t('Entra con la cuenta demo para ver uno'), trato ? `/m/chat/${trato.id}` : '/m/chat'],
    ]],
  ];
  return (
    <>
      <MvTop title={t('Mapa de pantallas')} back="/m" sub={t('Prototipo de la app')} />
      <p className="mv-p">{t('Todas las pantallas del prototipo. Los coches, anuncios y tratos son los de la web; el reconocimiento por foto todavía no existe.')}</p>
      {grupos.map(([g, items]) => (
        <section key={g}>
          <h2 className="mv-map-h">{g}</h2>
          <ul className="mv-map">
            {items.map(([name, desc, href]) => (
              <li key={href + name}><Link href={href}><span><strong>{name}</strong><small>{desc}</small></span><span aria-hidden="true">›</span></Link></li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
