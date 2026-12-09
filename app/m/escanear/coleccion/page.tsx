import { MvDemo, MvTop } from '@/components/movil/partes';
import { Coleccion } from '@/components/movil/cliente';
import { newReleases, currentYear } from '@/lib/queries';
import { one, type MvSP } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Colección' };

export default async function MvColeccion({ searchParams }: { searchParams: MvSP }) {
  const { t } = await i18n();
  const sp = await searchParams;
  // ?demo=1 rellena la lista vacía con 3 novedades reales del catálogo, para ver la pantalla sin escanear.
  const muestra = one(sp.demo) === '1'
    ? newReleases(currentYear(), 3).map((c) => ({ id: c.id, name: c.name, year: c.year, series: c.series, image_url: c.image_url, color: c.color, modo: 'suelto' }))
    : [];
  return (
    <>
      <MvTop title={t('Escanear la colección')} back="/m/escanear?serie=1" />
      <MvDemo>{t('La lista se guarda solo en este teléfono hasta que la añades al garaje. Cada coche entra como suelto y «Como nuevo»; luego puedes cambiarlo.')}</MvDemo>
      <Coleccion muestra={muestra} />
    </>
  );
}
