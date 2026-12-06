import type { Metadata } from 'next';
import Link from 'next/link';
import { SubmitButton } from '@/components/client';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { confirmEmail } from '@/app/account-actions';

export const metadata: Metadata = { robots: { index: false } };

// Llega desde el enlace del correo. Se confirma con un botón: los filtros de correo que abren los enlaces
// no deben dar por bueno un correo que su dueño no ha aprobado.
export default async function Verificar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = flat(await searchParams);
  const { t } = await i18n();
  const token = /^[0-9a-f]{48}$/.test(sp.t ?? '') ? sp.t! : '';
  return (
    <div className="auth panel">
      <h1>{t('Confirmar mi correo')}</h1>
      {sp.estado === 'ok' ? (
        <p className="flash ok" role="status">{t('Correo confirmado: los avisos están activos.')}</p>
      ) : sp.estado === 'caducado' || !token ? (
        <p className="flash err" role="alert">{t('Ese enlace de confirmación ya no es válido. Pide uno nuevo.')}</p>
      ) : (
        <form action={confirmEmail} className="form-col">
          <input type="hidden" name="t" value={token} />
          <p>{t('Pulsa el botón para confirmar que este correo es tuyo. Servirá para recuperar tu contraseña y para los avisos.')}</p>
          <div><SubmitButton>{t('Confirmar mi correo')}</SubmitButton></div>
        </form>
      )}
      <p><Link href="/cuenta">{t('Mi cuenta')}</Link></p>
    </div>
  );
}
