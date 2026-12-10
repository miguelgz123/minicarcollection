import Link from 'next/link';
import { i18n } from '@/lib/i18n';

export default async function NotFound() {
  const { t } = await i18n();
  return (
    <div className="empty" style={{ marginTop: 40 }}>
      <h1>{t('Aquí no hay ningún coche')}</h1>
      <p>{t('La página que buscas no existe o el anuncio ya no está disponible.')}</p>
      <p className="row center">
        <Link href="/descubrir" className="btn">{t('Buscar en el catálogo')}</Link>
        <Link href="/mercado" className="btn ghost">{t('Ir al mercado')}</Link>
      </p>
    </div>
  );
}
