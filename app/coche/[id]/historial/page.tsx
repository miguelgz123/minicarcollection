import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { HistorialVentas } from '@/components/HistorialVentas';
import { getCar } from '@/lib/queries';
import { carUrl } from '@/lib/format';
import { flat, decode } from '@/lib/safe';
import { i18n } from '@/lib/i18n';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ vista?: string; rango?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const car = getCar(decode((await params).id));
  const { t } = await i18n();
  return { title: car ? t('Historial de ventas · {name}', { name: [car.name, car.year].filter(Boolean).join(' ') }) : t('Coche no encontrado') };
}

// Historial del precio de venta de un modelo: gráfico (línea o velas), resumen y tabla. Solo ventas cerradas en la web.
export default async function HistorialPage({ params, searchParams }: Props) {
  const car = getCar(decode((await params).id));
  if (!car) notFound();
  const sp = flat(await searchParams);
  const { t } = await i18n();
  const ficha = carUrl(car.id);
  return (
    <div className="hv-page">
      <p className="crumbs"><Link href="/mercado">{t('Mercado')}</Link> › <Link href={ficha}>{car.name}</Link> › {t('Historial de ventas')}</p>
      <header className="hv-head">
        <Link href={ficha} className="hv-foto" aria-hidden="true" tabIndex={-1}><CarImage src={car.image_url} alt="" color={car.color} width={360} eager /></Link>
        <div>
          <h1>{t('Historial de ventas')}</h1>
          <p><Link href={ficha}><strong>{car.name}</strong></Link> <span className="muted">{[car.maker, car.year, car.color].filter(Boolean).join(' · ')}</span></p>
        </div>
      </header>
      <HistorialVentas carId={car.id} base={`${ficha}/historial`} sp={sp} />
      <p><Link href={ficha}>{t('← Volver a la ficha')}</Link></p>
    </div>
  );
}
