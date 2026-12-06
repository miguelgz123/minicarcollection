import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SubmitButton } from '@/components/client';
import { get } from '@/lib/db';
import { i18n } from '@/lib/i18n';
import { unsubscribe } from '@/app/account-actions';

export const metadata: Metadata = { robots: { index: false } };

// Baja de los avisos desde el enlace de cualquier correo, sin tener que entrar en la cuenta.
// Se confirma con un botón para que los filtros de correo que abren enlaces no den de baja a nadie.
export default async function Baja({ searchParams }: { searchParams: Promise<{ t?: string; ok?: string }> }) {
  const sp = flat(await searchParams);
  const { t } = await i18n();
  const token = sp.t ?? '';
  const u = /^[0-9a-f]{48}$/.test(token) ? get<{ username: string }>('SELECT username FROM users WHERE unsub_token = ?', token) : undefined;
  return (
    <div className="auth panel">
      <h1>{t('Avisos por correo')}</h1>
      {sp.ok ? (
        <p>{t('Hecho: no te enviaremos más avisos. Puedes volver a activarlos en Mi cuenta.')}</p>
      ) : !u ? (
        <p>{t('Este enlace ya no es válido. Puedes gestionar los avisos en Mi cuenta.')}</p>
      ) : (
        <form action={unsubscribe} className="form-col">
          <input type="hidden" name="t" value={token} />
          <p>{t('¿Dejar de enviar avisos por correo a @{name}?', { name: u.username })}</p>
          <div><SubmitButton>{t('Sí, darme de baja')}</SubmitButton></div>
        </form>
      )}
      <p><Link href="/cuenta">{t('Mi cuenta')}</Link></p>
    </div>
  );
}
