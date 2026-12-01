import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listings } from '@/lib/queries';
import { i18n } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Tendencias de precios') };
}

// Oculta hasta que haya ventas reales suficientes (ver docs/hoja-de-ruta.md, paso 1.9).
// Para verla en desarrollo: FEATURE_TENDENCIAS=1. Solo usa ventas cerradas dentro de la web.
export default async function Tendencias() {
  if (process.env.FEATURE_TENDENCIAS !== '1') notFound();
  const { t, money, date } = await i18n();
  const sold = listings({ where: `l.status = 'sold'`, order: 'l.sold_at DESC', limit: 50 });
  return (
    <>
      <h1>{t('Tendencias de precios')}</h1>
      <p className="muted">{t('Solo ventas cerradas dentro de la web. Sin estimaciones.')}</p>
      <section className="panel">
        <h2>{t('Últimas ventas')}</h2>
        {sold.length === 0 ? <p className="empty">{t('Aún no hay ventas.')}</p> : (
          <div className="table-wrap"><table className="table">
            <tbody>
              {sold.map((l) => (
                <tr key={l.id}>
                  <td><Link href={`/anuncio/${l.id}`}>{l.name}</Link> <span className="muted">{l.year}</span></td>
                  <td><strong>{money(l.price)}</strong></td><td className="muted">{date(l.sold_at)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
