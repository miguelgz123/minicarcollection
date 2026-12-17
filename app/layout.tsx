import type { Metadata, Viewport } from 'next';
import './globals.css';
import './estilos/base.css';
import './estilos/a.css';
import './estilos/b.css';
import './estilos/chrome.css';
import './estilos/skin.css';
import './estilos/mercado.css';
import './estilos/paginas.css';
import './estilos/commerce.css';
import { isAdmin } from '@/lib/moderation';
import { currentUser } from '@/lib/auth';
import { SITE } from '@/lib/site';
import { unreadCount } from '@/lib/deals';
import { db } from '@/lib/db';
import { cartCount } from '@/lib/carrito.mjs';
import { i18n } from '@/lib/i18n';
import { I18nProvider } from '@/components/i18n';
import { TEMA_BASE, activeEstilo, pickedEstilo } from '@/lib/estilo';
import { MODO_AUTO, pickedModo } from '@/lib/modo';
import { currentYear, stats, tierTiles, topBrands } from '@/lib/queries';
import { FONT_VARS } from '@/components/estilos/fonts';
import { ThemeFooter, ThemeHeader, type Chrome } from '@/components/estilos/chrome';
import { Switcher } from '@/components/estilos/parts';
import { TabBar } from '@/components/estilos/TabBar';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await i18n();
  return {
    title: { default: `${SITE.name} — ${t(SITE.tagline)}`, template: `%s · ${SITE.name}` },
    description: t(SITE.description),
    appleWebApp: { capable: true, title: SITE.shortName, statusBarStyle: 'black' },
  };
}
// interactiveWidget: en Android el teclado encoge la página en vez de taparla (iOS lo ignora). La barra inferior se aparta con el teclado (TabBar.tsx).
export const viewport: Viewport = { themeColor: '#181818', viewportFit: 'cover', interactiveWidget: 'resizes-content' };
const ROOT: Record<string, string> = { ferrari: 'fe', 'aston-martin': 'am', mclaren: 'mc', bugatti: 'bu', pagani: 'pa' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const { t, num, locale, currency, rate } = await i18n();
  // El diseño de la web, o el ejemplo que se esté probando desde /estilos (entonces se enseña el conmutador).
  const estilo = await activeEstilo();
  const probando = await pickedEstilo();
  // Modo noche: solo en el diseño de la web. Sin elección guardada, un guion lo decide por el sistema antes de pintar.
  const conModo = estilo === TEMA_BASE;
  const modo = conModo ? await pickedModo() : 'dia';
  const s = stats();
  const c: Chrome = {
    t, admin: isAdmin(user), site: SITE.name, user, garage: user ? '/garaje' : '/registro', unread: user ? unreadCount(user.id) : 0, cart: user ? cartCount(db, user.id) : 0, year: currentYear(),
    brands: topBrands(6), tiers: tierTiles(['sth', 'th', 'rlc', 'redline']).filter((x) => x.car), cars: num(s.cars), miny: s.miny, modo: conModo,
  };
  return (
    <html lang={locale} className={modo === 'noche' ? 'noche' : undefined} suppressHydrationWarning>
      <body className={`t t-${estilo} ${FONT_VARS[estilo]}${conModo ? ' con-tabbar' : ''}`}>
        {modo === null && <script dangerouslySetInnerHTML={{ __html: MODO_AUTO }} />}
        <I18nProvider locale={locale} currency={currency} rate={rate}>
          <a href="#contenido" className="skip">{t('Saltar al contenido')}</a>
          <div className={`estilo t-chrome t-head ${ROOT[estilo]}`}><ThemeHeader slug={estilo} c={c} /></div>
          <main className="wrap" id="contenido" tabIndex={-1}>{children}</main>
          <div className={`estilo t-chrome t-foot ${ROOT[estilo]}`}><ThemeFooter slug={estilo} c={c} /></div>
          {conModo && <TabBar admin={c.admin} user={user?.username ?? null} unread={c.unread} />}
          {probando && <div className="estilo t-chrome"><Switcher slug={probando} /></div>}
        </I18nProvider>
      </body>
    </html>
  );
}
