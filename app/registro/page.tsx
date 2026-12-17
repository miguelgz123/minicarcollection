import { flat } from '@/lib/safe';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Flash } from '@/components/ui';
import { register } from '@/app/actions';
import { SubmitButton } from '@/components/client';
import { i18n } from '@/lib/i18n';
import { LEGAL } from '@/lib/legal';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return { title: t('Crea tu garaje') };
}

export default async function Registro({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = flat(await searchParams);
  const { t } = await i18n();
  return (
    <div className="auth panel">
      <h1>{t('Crea tu garaje')}</h1>
      <Flash error={sp.error} />
      <form action={register} className="form-col">
        <input type="hidden" name="next" value={sp.next ?? ''} />
        <label>{t('Quiero empezar por')}
          <select name="interest" defaultValue="collector" aria-describedby="interest-help">
            <option value="collector">{t('Organizar mi colección')}</option>
            <option value="buyer">{t('Comprar miniaturas')}</option>
            <option value="seller">{t('Vender como particular')}</option>
            <option value="tienda">{t('Vender como profesional')}</option>
          </select>
          <span id="interest-help" className="small">{t('Una sola cuenta para coleccionar, comprar y vender. Elegir un perfil profesional es gratis.')}</span>
        </label>
        <label>{t('Usuario')}<input name="username" autoComplete="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" autoFocus aria-describedby="u-help" />
          <span id="u-help" className="small">{t('De 3 a 20 letras, números o guion bajo. Es el nombre que verán los demás.')}</span></label>
        <label>{t('Contraseña (mínimo 8 caracteres)')}<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={200} /></label>
        <label>{t('Correo (opcional)')}<input name="email" type="email" maxLength={120} autoComplete="email" aria-describedby="e-help" />
          <span id="e-help" className="small">{t('Solo lo ves tú. Sin correo no podrás recuperar la contraseña si la pierdes.')}</span></label>
        <label>{t('Ciudad (opcional)')}<input name="location" maxLength={60} autoComplete="address-level2" aria-describedby="c-help" />
          <span id="c-help" className="small">{t('Se muestra en tus anuncios para que el comprador sepa desde dónde vendes.')}</span></label>
        <label className="check terms">
          <input type="checkbox" name="terms" value="1" required />
          <span>
            {t('Tengo {age} años o más y acepto las', { age: LEGAL.minAge })} <Link href="/legal/terminos" target="_blank">{t('condiciones de uso')}</Link> {t('y la')} <Link href="/legal/privacidad" target="_blank">{t('política de privacidad')}</Link>.
          </span>
        </label>
        <SubmitButton className="btn big-btn" pendingText={t('Creando…')}>{t('Crear mi garaje')}</SubmitButton>
      </form>
      <p className="muted">{t('¿Ya tienes cuenta?')} <Link href="/login">{t('Entra')}</Link></p>
    </div>
  );
}
