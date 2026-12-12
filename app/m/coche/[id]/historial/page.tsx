import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { HistorialVentas } from '@/components/HistorialVentas';
import { MvTop } from '@/components/movil/partes';
import { getCar } from '@/lib/queries';
import { one, type MvSP } from '@/lib/movil';
import { i18n } from '@/lib/i18n';

export const metadata = { title: 'Historial de ventas' };

// Versión de la app del historial de ventas de un modelo (el mismo componente que la web, en formato estrecho).
export default async function MvHistorial({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: MvSP }) {
  const { t } = await i18n();
  const id = decodeURIComponent((await params).id);
  const car = getCar(id);
  if (!car) notFound();
  const sp = await searchParams;
  const ficha = `/m/coche/${encodeURIComponent(car.id)}`;
  return (
    <>
      <MvTop title={t('Historial de ventas')} back={ficha} sub={car.name} />
      <div className="mv-sec">
        <header className="hv-head">
          <span className="hv-foto"><CarImage src={car.image_url} alt="" color={car.color} width={240} /></span>
          <div>
            <h2 style={{ margin: 0 }}><Link href={ficha}>{car.name}</Link></h2>
            <p className="small muted">{[car.maker, car.year, car.color].filter(Boolean).join(' · ')}</p>
          </div>
        </header>
        <HistorialVentas carId={car.id} base={`${ficha}/historial`} sp={{ vista: one(sp.vista), rango: one(sp.rango) }} compacto />
      </div>
    </>
  );
}
