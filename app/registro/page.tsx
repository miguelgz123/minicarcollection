import type { Metadata } from 'next';
import Link from 'next/link';
import { Flash } from '@/components/ui';
import { register } from '@/app/actions';
import { SubmitButton } from '@/components/client';

export const metadata: Metadata = { title: 'Crea tu garaje' };

export default async function Registro({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="auth panel">
      <h1>Crea tu garaje</h1>
      <Flash error={sp.error} />
      <form action={register} className="form-col">
        <input type="hidden" name="next" value={sp.next ?? '/garaje'} />
        <label>Usuario<input name="username" autoComplete="username" required minLength={3} maxLength={20} pattern="[A-Za-z0-9_]+" autoFocus aria-describedby="u-help" />
          <span id="u-help" className="small">De 3 a 20 letras, números o guion bajo. Es el nombre que verán los demás.</span></label>
        <label>Contraseña (mínimo 8 caracteres)<input name="password" type="password" autoComplete="new-password" required minLength={8} /></label>
        <label>Ciudad (opcional)<input name="location" maxLength={60} autoComplete="address-level2" aria-describedby="c-help" />
          <span id="c-help" className="small">Se muestra en tus anuncios para que el comprador sepa desde dónde vendes.</span></label>
        <SubmitButton className="btn big-btn" pendingText="Creando…">Crear mi garaje</SubmitButton>
      </form>
      <p className="muted">¿Ya tienes cuenta? <Link href="/login">Entra</Link></p>
    </div>
  );
}
