import type { Metadata, Viewport } from 'next';
import { Barlow_Condensed, Inter } from 'next/font/google';
import Link from 'next/link';
import './globals.css';
import { currentUser } from '@/lib/auth';
import { SITE } from '@/lib/site';
import { unreadCount } from '@/lib/deals';
import { i18n } from '@/lib/i18n';
import { I18nProvider, PrefsSwitch } from '@/components/i18n';
import { logout } from './actions';
import { NavLinks } from '@/components/client';

// Tipografía: una condensada de aire deportivo para titulares y una neutra y muy legible para el resto.
const display = Barlow_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], style: ['normal', 'italic'], variable: '--font-display', display: 'swap' });
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return {
    title: { default: `${SITE.name} — ${t(SITE.tagline)}`, template: `%s · ${SITE.name}` },
    description: t(SITE.description),
  };
}
export const viewport: Viewport = { themeColor: '#0b0c0e' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const { t, locale, currency, rate } = await i18n();
  return (
    <html lang={locale} className={`${display.variable} ${body.variable}`}>
      <body>
        <I18nProvider locale={locale} currency={currency} rate={rate}>
        <a href="#contenido" className="skip">{t('Saltar al contenido')}</a>
        <header className="top">
          <div className="wrap top-in">
            <Link href="/" className="logo" aria-label={t('{name}, inicio', { name: SITE.name })}>
              <span className="logo-mark" aria-hidden="true"><i /><i /><i /></span>
              {SITE.name}
            </Link>
            <NavLinks logged={!!user} unread={user ? unreadCount(user.id) : 0} />
            <form action="/catalogo" className="top-search" role="search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input name="q" type="search" placeholder={t('Buscar coches…')} aria-label={t('Buscar en el catálogo')} />
            </form>
            <div className="account">
              <PrefsSwitch compact />
              {user ? (
                <>
                  <Link href={`/u/${encodeURIComponent(user.username)}`} className="user-chip" title={t('Mi perfil')}>@{user.username}</Link>
                  <form action={logout}><button className="link">{t('Salir')}</button></form>
                </>
              ) : (
                <>
                  <Link href="/login" className="nav-login">{t('Entrar')}</Link>
                  <Link href="/registro" className="btn sm">{t('Crear garaje')}</Link>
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
              <p className="muted small">{t(SITE.tagline)}.</p>
              <PrefsSwitch />
            </div>
            <nav aria-label={t('Secciones')}>
              <Link href="/catalogo">{t('Explorar')}</Link>
              <Link href="/novedades">{t('Novedades')}</Link>
              <Link href="/mercado">{t('Mercado')}</Link>
              <Link href="/usuarios">{t('Coleccionistas')}</Link>
              <Link href="/garaje">{t('Mi garaje')}</Link>
              <Link href="/vender">{t('Vender un coche')}</Link>
            </nav>
            <p className="muted small legal">
              <span className="legal-links">
                <Link href="/legal/aviso-legal">{t('Aviso legal')}</Link>
                <Link href="/legal/terminos">{t('Condiciones de uso')}</Link>
                <Link href="/legal/privacidad">{t('Privacidad')}</Link>
                <Link href="/legal/cookies">{t('Cookies')}</Link>
                {user && <Link href="/cuenta">{t('Mi cuenta')}</Link>}
              </span>
              {t('Proyecto independiente de coleccionistas. Hot Wheels es una marca de Mattel, Inc.; este sitio no está afiliado ni patrocinado por Mattel. Datos e imágenes de catálogo aportados por la comunidad (Hot Wheels Wiki, CC BY-SA).')}
            </p>
          </div>
        </footer>
        </I18nProvider>
      </body>
    </html>
  );
}
