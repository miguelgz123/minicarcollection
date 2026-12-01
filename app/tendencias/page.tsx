import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listings } from '@/lib/queries';
import { dateEs, eur } from '@/lib/format';

export const metadata: Metadata = { title: 'Tendencias de precios' };

// Oculta hasta que haya ventas reales suficientes (ver docs/hoja-de-ruta.md, paso 1.9).
// Para verla en desarrollo: FEATURE_TENDENCIAS=1. Solo usa ventas cerradas dentro de la web.
export default function Tendencias() {
  if (process.env.FEATURE_TENDENCIAS !== '1') notFound();
  const sold = listings({ where: `l.status = 'sold'`, order: 'l.sold_at DESC', limit: 50 });
  return (
    <>
      <h1>Tendencias de precios</h1>
      <p className="muted">Solo ventas cerradas dentro de la web. Sin estimaciones.</p>
      <section className="panel">
        <h2>Últimas ventas</h2>
        {sold.length === 0 ? <p className="empty">Aún no hay ventas.</p> : (
          <div className="table-wrap"><table className="table">
            <tbody>
              {sold.map((l) => (
                <tr key={l.id}>
                  <td><Link href={`/anuncio/${l.id}`}>{l.name}</Link> <span className="muted">{l.year}</span></td>
                  <td><strong>{eur(l.price)}</strong></td><td className="muted">{dateEs(l.sold_at)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </>
  );
}
