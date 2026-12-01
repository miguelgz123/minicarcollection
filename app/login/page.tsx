import type { Metadata } from 'next';
import Link from 'next/link';
import { Flash } from '@/components/ui';
import { login, loginDemo } from '@/app/actions';
import { SubmitButton } from '@/components/client';
import { get } from '@/lib/db';

export const metadata: Metadata = { title: 'Entrar' };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;
  const next = sp.next ?? '/garaje';
  const why = !sp.next ? null
    : next.startsWith('/garaje') ? 'Entra para ver tu garaje.'
    : next.startsWith('/anuncio') ? 'Entra para comprar este coche.'
    : next.startsWith('/vender') || next.startsWith('/ventas') ? 'Entra para vender tus coches.'
    : next.startsWith('/coche') || next.startsWith('/catalogo') ? 'Entra para guardar coches en tu garaje.'
    : 'Entra para continuar.';
  const demo = process.env.NODE_ENV !== 'production' && !!get("SELECT 1 FROM users WHERE username = 'demo'");
  return (
    <div className="auth panel">
      <h1>Entrar</h1>
      {why && <p className="muted">{why}</p>}
      <Flash error={sp.error} />
      <form action={login} className="form-col">
        <input type="hidden" name="next" value={sp.next ?? '/garaje'} />
        <label>Usuario<input name="username" autoComplete="username" required autoFocus /></label>
        <label>Contraseña<input name="password" type="password" autoComplete="current-password" required /></label>
        <SubmitButton className="btn big-btn" pendingText="Entrando…">Entrar</SubmitButton>
      </form>
      <p className="muted">¿No tienes cuenta? <Link href={`/registro?next=${encodeURIComponent(sp.next ?? '/garaje')}`}>Crea tu garaje</Link></p>
      {demo && (
        <form action={loginDemo} className="demo-login">
          <input type="hidden" name="next" value={next} />
          <p className="demo-note">¿Solo quieres probar? Hay una cuenta de ejemplo con garaje y anuncios ya creados (solo en este entorno local).</p>
          <SubmitButton className="btn ghost" pendingText="Entrando…">Entrar con la cuenta demo</SubmitButton>
        </form>
      )}
    </div>
  );
}
