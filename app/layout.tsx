import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Inter } from 'next/font/google';
import Link from 'next/link';
import './globals.css';
import { currentUser } from '@/lib/auth';
import { SITE } from '@/lib/site';
import { logout } from './actions';
import { NavLinks } from '@/components/client';

// Tipografía: una condensada de aire deportivo para titulares y una neutra y muy legible para el resto.
const display = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], style: ['normal', 'italic'], variable: '--font-display', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const metadata: Metadata = {
  title: { default: `${SITE.name} — ${SITE.tagline}`, template: `%s · ${SITE.name}` },
  description: SITE.description,
};
export const viewport: Viewport = { themeColor: '#0b0c0e' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="es" className={`${display.variable} ${body.variable}`}>
      <body>
        <a href="#contenido" className="skip">Saltar al contenido</a>
        <header className="top">
          <div className="wrap top-in">
            <Link href="/" className="logo" aria-label={`${SITE.name}, inicio`}>
              <span className="logo-mark" aria-hidden="true"><i /><i /><i /></span>
              {SITE.name}
            </Link>
            <NavLinks logged={!!user} />
            <form action="/catalogo" className="top-search" role="search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input name="q" type="search" placeholder="Buscar coches…" aria-label="Buscar en el catálogo" />
            </form>
            <div className="account">
              {user ? (
                <>
                  <Link href="/garaje" className="user-chip" title="Mi garaje">@{user.username}</Link>
                  <form action={logout}><button className="link">Salir</button></form>
                </>
              ) : (
                <>
                  <Link href="/login" className="nav-login">Entrar</Link>
                  <Link href="/registro" className="btn sm">Crear garaje</Link>
                </>
              )}
            </div>
          </div>
        </header>
        <main className="wrap" id="contenido">{children}</main>
        <footer className="foot">
          <div className="wrap foot-in">
            <div>
              <p className="logo"><span className="logo-mark" aria-hidden="true"><i /><i /><i /></span>{SITE.name}</p>
              <p className="muted small">{SITE.tagline}.</p>
            </div>
            <nav aria-label="Secciones">
              <Link href="/catalogo">Explorar</Link>
              <Link href="/mercado">Mercado</Link>
              <Link href="/garaje">Mi garaje</Link>
              <Link href="/vender">Vender un coche</Link>
            </nav>
            <p className="muted small legal">
              Proyecto independiente de coleccionistas. Hot Wheels es una marca de Mattel, Inc.; este sitio no está afiliado
              ni patrocinado por Mattel. Datos e imágenes de catálogo aportados por la comunidad (Hot Wheels Wiki, CC BY-SA).
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
