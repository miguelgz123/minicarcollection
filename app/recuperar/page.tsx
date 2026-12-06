import type { Metadata } from 'next';
import Link from 'next/link';
import { SubmitButton } from '@/components/client';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { requestReset, resetPassword } from '@/app/account-actions';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Recuperar la contraseña'), robots: { index: false }, referrer: 'no-referrer' };
}

/** Sin enlace: pide uno por correo. Con el enlace del correo (?t=…): elige la contraseña nueva. */
export default async function Recuperar({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = flat(await searchParams);
  const { t } = await i18n();
  const token = /^[0-9a-f]{48}$/.test(sp.t ?? '') ? sp.t! : '';
  return (
    <div className="auth panel">
      <h1>{t('Recuperar la contraseña')}</h1>
      {sp.estado === 'caducado' && <p className="flash err" role="alert">{t('Ese enlace ya no es válido. Pide uno nuevo.')}</p>}
      {sp.estado === 'limite' && <p className="flash err" role="alert">{t('Demasiados intentos. Espera un rato y vuelve a probar.')}</p>}
      {sp.estado === 'corta' && <p className="flash err" role="alert">{t('La contraseña debe tener entre 8 y 200 caracteres')}</p>}
      {sp.estado === 'enviado' ? (
        <p className="flash ok" role="status">{t('Si esa cuenta existe y tiene un correo confirmado, te llegará un enlace en unos minutos. Mira también en correo no deseado.')}</p>
      ) : token ? (
        <form action={resetPassword} className="form-col">
          <input type="hidden" name="t" value={token} />
          <label>{t('Contraseña nueva (mínimo 8 caracteres)')}<input name="new" type="password" autoComplete="new-password" required minLength={8} maxLength={200} autoFocus /></label>
          <p className="small muted">{t('Se cerrarán las sesiones que tengas abiertas en otros dispositivos.')}</p>
          <SubmitButton className="btn big-btn" pendingText={t('Guardando…')}>{t('Cambiar la contraseña')}</SubmitButton>
        </form>
      ) : (
        <form action={requestReset} className="form-col">
          <label>{t('Tu usuario o tu correo')}<input name="who" autoComplete="username" required maxLength={120} autoFocus /></label>
          <p className="small muted">{t('Solo funciona si confirmaste un correo en tu cuenta.')}</p>
          <SubmitButton className="btn big-btn" pendingText={t('Enviando…')}>{t('Enviarme un enlace')}</SubmitButton>
        </form>
      )}
      <p className="muted"><Link href="/login">{t('Volver a entrar')}</Link></p>
    </div>
  );
}
