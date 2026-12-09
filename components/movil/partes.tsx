import Link from 'next/link';
import type { ReactNode } from 'react';
import { loginDemo } from '@/app/actions';
import { i18n } from '@/lib/i18n';

/** Cabecera de cada pantalla: volver, título y, a la derecha, una acción opcional. */
export async function MvTop({ title, back, right, sub }: { title: string; back?: string; right?: ReactNode; sub?: string }) {
  const { t } = await i18n();
  return (
    <header className="mv-top">
      {back ? (
        <Link href={back} className="mv-icon" aria-label={t('Volver')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </Link>
      ) : <span className="mv-icon-gap" />}
      <div className="mv-top-t">
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      {right ?? <span className="mv-icon-gap" />}
    </header>
  );
}

/** Aviso de demostración: lo que todavía no hace la app se dice en la propia pantalla. */
export function MvDemo({ children }: { children: ReactNode }) {
  return <p className="mv-demo" role="note"><b>Demo</b><span>{children}</span></p>;
}

/** Para las pantallas que necesitan cuenta: entrar (y, en local, con la cuenta de ejemplo). */
export async function MvLogin({ next, why }: { next: string; why: string }) {
  const { t } = await i18n();
  return (
    <section className="mv-empty">
      <p>{why}</p>
      <Link className="mv-btn block" href={`/login?next=${encodeURIComponent(next)}`}>{t('Entrar')}</Link>
      {process.env.NODE_ENV !== 'production' && (
        <form action={loginDemo}>
          <input type="hidden" name="next" value={next} />
          <button className="mv-btn ghost block" type="submit">{t('Entrar con la cuenta demo')}</button>
        </form>
      )}
      <Link className="mv-link" href={`/registro?next=${encodeURIComponent(next)}`}>{t('Crear una cuenta')}</Link>
    </section>
  );
}
