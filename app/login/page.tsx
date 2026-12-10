import type { Metadata } from 'next';
import Link from 'next/link';
import { Flash } from '@/components/ui';
import { login, loginDemo } from '@/app/actions';
import { SubmitButton } from '@/components/client';
import { get } from '@/lib/db';
import { cookies } from 'next/headers';
import { i18n } from '@/lib/i18n';
import { flat } from '@/lib/safe';
import { contactEmail } from '@/lib/legal';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Entrar') };
}

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; next?: string; suspendida?: string; clave?: string }> }) {
  const sp = flat(await searchParams);
  const { t } = await i18n();
  const next = sp.next ?? '/garaje';
  const why = !sp.next ? null
    : next.startsWith('/garaje') ? t('Entra para ver tu garaje.')
    : next.startsWith('/anuncio') ? t('Entra para comprar este coche.')
    : next.startsWith('/vender') || next.startsWith('/ventas') ? t('Entra para vender tus coches.')
    : next.startsWith('/coche') || next.startsWith('/descubrir') || next.startsWith('/catalogo') ? t('Entra para guardar coches en tu garaje.')
    : t('Entra para continuar.');
  const susp = sp.suspendida ? (await cookies()).get('susp')?.value ?? '' : '';
  const reason = /^[0-9a-f]{48}$/.test(susp) ? get<{ r: string | null }>('SELECT suspended_reason r FROM users WHERE susp_token = ? AND suspended = 1', susp)?.r : null;
  const demo = process.env.NODE_ENV !== 'production' && !!get("SELECT 1 FROM users WHERE username = 'demo'");
  return (
    <div className="auth panel">
      <h1>{t('Entrar')}</h1>
      {why && <p className="muted">{why}</p>}
      <Flash error={sp.error} />
      {sp.clave && <p className="flash ok" role="status">{t('Contraseña cambiada. Ya puedes entrar con la nueva.')}</p>}
      {sp.suspendida && (
        <p className="flash err" role="alert">
          {t('Esta cuenta está suspendida.')} {reason && t('Motivo: {reason}', { reason })} {t('Si no estás de acuerdo, escribe a {email}.', { email: contactEmail() })}
        </p>
      )}
      <form action={login} className="form-col">
        <input type="hidden" name="next" value={sp.next ?? '/garaje'} />
        <label>{t('Usuario')}<input name="username" autoComplete="username" required autoFocus /></label>
        <label>{t('Contraseña')}<input name="password" type="password" autoComplete="current-password" required /></label>
        <SubmitButton className="btn big-btn" pendingText={t('Entrando…')}>{t('Entrar')}</SubmitButton>
      </form>
      <p className="muted"><Link href="/recuperar">{t('He olvidado mi contraseña')}</Link></p>
      <p className="muted">{t('¿No tienes cuenta?')} <Link href={`/registro?next=${encodeURIComponent(sp.next ?? '/garaje')}`}>{t('Crea tu garaje')}</Link></p>
      {demo && (
        <form action={loginDemo} className="demo-login">
          <input type="hidden" name="next" value={next} />
          <p className="demo-note">{t('¿Solo quieres probar? Hay una cuenta de ejemplo con garaje y anuncios ya creados (solo en este entorno local).')}</p>
          <SubmitButton className="btn ghost" pendingText={t('Entrando…')}>{t('Entrar con la cuenta demo')}</SubmitButton>
        </form>
      )}
    </div>
  );
}
