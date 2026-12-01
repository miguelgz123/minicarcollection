'use client';

import { useI18n } from '@/components/i18n';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const { t } = useI18n();
  return (
    <div className="empty" style={{ marginTop: 40 }} role="alert">
      <h1>{t('Algo se ha salido de la pista')}</h1>
      <p>{t('No hemos podido cargar esta página. Tus coches y anuncios están a salvo.')}</p>
      <p className="row center">
        <button className="btn" onClick={() => reset()}>{t('Reintentar')}</button>
        <a href="/" className="btn ghost">{t('Ir al inicio')}</a>
      </p>
    </div>
  );
}
