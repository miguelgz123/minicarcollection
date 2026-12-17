import Link from 'next/link';
import { logout } from '@/app/actions';
import { LangSwitch, PrefsSwitch } from '@/components/i18n';
import { TIER_LABEL } from '@/lib/format';
import type { User } from '@/lib/auth';
import type { Tema } from '@/lib/estilo';
import { Menu, NavA } from './Menu';
import { ModoSwitch } from './Modo';
import { Buscador } from './Buscador';
import { Arrow, Burger, IcoCart, IcoGarage, IcoHome, IcoSearch, IcoTrend, Mark } from './parts';
import { UserMenu } from './UserMenu';
import { guestLinks, peopleLinks, userLinks } from './cuenta-links';

/** Lo que necesitan la cabecera y el pie de un estilo para pintarse en cualquier página. */
export type Chrome = {
  admin?: boolean;
  t: (s: string, v?: Record<string, string | number>) => string;
  site: string; user: User | null; garage: string; unread: number; year: number;
  /** Anuncios en el carrito (0 sin sesión). */
  cart: number;
  brands: { brand: string }[]; tiers: { tier: string }[]; cars: string; miny: number;
  /** El diseño de la web tiene modo noche; los ejemplos no. */
  modo: boolean;
};
const LEGAL = 'Proyecto independiente de coleccionistas. Hot Wheels y Matchbox son marcas de Mattel, Inc.; las demás marcas pertenecen a sus titulares. Este sitio no está afiliado ni patrocinado por Mattel ni por los demás fabricantes. Datos e imágenes de catálogo de wikis de coleccionistas en Fandom (CC BY-SA); el detalle de la fuente está en cada ficha.';
// La portada de este tema (Mercado.tsx) lleva la franja de fabricantes con logos: el aviso y el enlace a los créditos
// (autor y licencia de cada logo, que CC BY y CC BY-SA piden citar) van en su pie.
const LOGOS = 'Los logotipos de fabricantes de la portada son marcas registradas de sus dueños, proceden de Wikimedia Commons y solo identifican el filtro de cada fabricante.';
const brandUrl = (b: string) => `/descubrir?marca=${encodeURIComponent(b)}`;
const tierUrl = (x: string) => `/descubrir?tier=${x}&vista=versiones`;

/** Menú principal (Miguel, 9 dic): estas cuatro y en este orden. Lo personal va en el menú del usuario (cuenta-links.ts). */
/** Lo usan el panel de menú y los pies de página; la barra de escritorio del diseño de la web pinta Inicio y Mercado como iconos. */
const mainNav = (): [string, string][] => [['/', 'Inicio'], ['/novedades', 'Novedades'], ['/descubrir', 'Descubrir'], ['/mercado', 'Mercado']];
/** Lo que va como texto en la barra de escritorio (Miguel, 10 dic). Mercado pasa a texto desde que el carrito es su propio icono (11 dic). */
const topNav: [string, string][] = [['/novedades', 'Novedades'], ['/descubrir', 'Descubrir'], ['/mercado', 'Mercado']];
const Search = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></svg>;
const Person = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 3.5-6 7-6s6 2 7 6" /></svg>;

/** Contenido del menú desplegado: es el mismo en todos los estilos; cambia cómo se viste. */
function Panel({ c }: { c: Chrome }) {
  const { t, user } = c;
  return (
    <>
      <nav className="e-menu-nav" aria-label={t('Principal')}>
        {mainNav().map(([h, l], i) => (
          <NavA key={h} href={h}><small>{String(i + 1).padStart(2, '0')}</small><span>{t(l)}</span></NavA>
        ))}
      </nav>
      <div className="e-menu-side">
        <form action="/descubrir" role="search" className="e-menu-search">
          <input name="q" type="search" placeholder={t('Buscar coches…')} aria-label={t('Buscar en el catálogo')} />
          <button aria-label={t('Buscar')}><Search /></button>
        </form>
        <nav className="e-menu-more" aria-label={t('Secciones')}>
          <Link href="/vender">{t('Vender un coche')}</Link>
          {peopleLinks(t, !!user).map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}
          <Link href="/sugerir">{t('Sugerir un coche')}</Link>
        </nav>
        <div className="e-menu-acct">
          {user ? (
            <>
              {userLinks(t, user.username).map(([h, l]) => <Link key={h} href={h}>{l}{h === '/tratos' && c.unread > 0 && <b>{c.unread > 9 ? '9+' : c.unread}</b>}</Link>)}
              <form action={logout}><button>{t('Salir')}</button></form>
            </>
          ) : guestLinks(t).map(([h, l]) => <Link key={h} href={h}>{l}</Link>)}
        </div>
        <PrefsSwitch />
        {c.modo && <ModoSwitch label={t('Cambiar entre modo día y modo noche')} />}
      </div>
    </>
  );
}

const acct = (c: Chrome) => (c.user ? `/u/${encodeURIComponent(c.user.username)}` : '/login');

export function ThemeHeader({ slug, c }: { slug: Tema; c: Chrome }) {
  const { t } = c;
  const menu = (cls: string, kids: React.ReactNode) => <Menu className={cls} label={t('Menú')} close={t('Cerrar')} panel={<Panel c={c} />}>{kids}</Menu>;
  switch (slug) {
    case 'ferrari':
      return (
        // Barra de escritorio (Miguel, 10 dic), de izquierda a derecha: logo, casita, Novedades, Descubrir, lupa |
        // Mercado de valores, carrito, Entrar y Crear cuenta o Mi garaje y el menú del usuario, día/noche.
        <header className="fe-top">
          <Link href="/" className="fe-logo" aria-label={c.site}><Mark /><span className="fe-word">{c.site}</span></Link>
          <nav aria-label={t('Principal')}>
            <NavA href="/" className="fe-ico fe-home" label={t('Inicio')}><IcoHome /></NavA>
            {topNav.map(([h, l]) => <NavA key={h} href={h}>{t(l)}</NavA>)}
          </nav>
          <Buscador className="fe-ico fe-lupa"><IcoSearch /></Buscador>
          <span className="fe-tools">
            {/* Idioma, a la izquierda del mercado de valores (Miguel, 10 dic). En el móvil sigue en el pie y en Mi cuenta. */}
            <LangSwitch className="fe-lang fe-desk" />
            <NavA href="/tendencias" className="fe-ico" label={t('Mercado de valores')}><IcoTrend /></NavA>
            {/* Carrito (11 dic): lleva a /carrito con el número de anuncios apartados; también en el móvil. */}
            <NavA href="/carrito" className="fe-ico fe-cart" label={c.cart ? t('Carrito: {n} anuncios', { n: c.cart }) : t('Carrito')}>
              <IcoCart />{c.cart > 0 && <b aria-hidden="true">{c.cart > 9 ? '9+' : c.cart}</b>}
            </NavA>
            {c.user ? (
              <>
                <NavA href="/garaje" className="fe-ico fe-desk" label={t('Mi garaje')}><IcoGarage /></NavA>
                {/* En el móvil el menú del usuario está en la barra inferior (TabBar); aquí se oculta por CSS. */}
                <UserMenu admin={c.admin} className="fe-user" icon user={c.user.username} unread={c.unread} />
              </>
            ) : (
              <span className="fe-guest">{guestLinks(t).map(([h, l]) => <NavA key={h} href={h} className={h === '/registro' ? 'fe-join' : undefined}>{l}</NavA>)}</span>
            )}
            {/* «Vender» ya no está en la barra de escritorio (va en el menú del usuario); en el móvil se queda aquí. */}
            <Link href="/vender" className="fe-sell">{t('Vender')}</Link>
            {c.modo && <ModoSwitch className="fe-ico" label={t('Cambiar entre modo día y modo noche')} />}
          </span>
        </header>
      );
    case 'aston-martin':
      return (
        <header className="am-top">
          {menu('am-menu', <Burger />)}
          <Link href="/" className="am-logo"><Mark />{c.site}</Link>
          <span className="am-acts">
            <Link href="/descubrir" className="am-btn white">{t('Explorar')}</Link>
            <Link href={c.garage} className="am-btn glass">{t('Mi garaje')}</Link>
          </span>
        </header>
      );
    case 'mclaren':
      return (
        <header className="mc-top">
          {menu('mc-menu', <><i /><i /></>)}
          <Link href="/" className="mc-logo">{c.site}</Link>
          <Link href="/descubrir" className="mc-find">{t('Buscar un coche')}</Link>
        </header>
      );
    case 'bugatti':
      return (
        <header className="bu-top">
          {menu('bu-menu', <><Burger />{t('Menú')}</>)}
          <Link href="/" className="bu-logo">{c.site}</Link>
          <Link href="/mercado" className="bu-store">{t('Mercado')}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12v12H6zM9 8V5h6v3" /></svg></Link>
        </header>
      );
    case 'pagani':
      return (
        <header className="pa-top">
          <Link href="/" className="pa-logo">{c.site}</Link>
          <span className="pa-tools">
            <Link href="/descubrir" aria-label={t('Buscar')}><Search /></Link>
            <Link href={acct(c)} aria-label={c.user ? t('Mi perfil') : t('Entrar')}><Person /></Link>
          </span>
          {menu('pa-menu', <Burger />)}
        </header>
      );
  }
}

function Cols({ c, cls }: { c: Chrome; cls: string }) {
  const { t } = c;
  return (
    <div className={cls}>
      <div><h4>{t('Explorar')}</h4>{mainNav().map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}<Link href="/usuarios">{t('Coleccionistas')}</Link><Link href="/vender">{t('Vender un coche')}</Link><Link href="/planes">{t('Planes y comisiones')}</Link><Link href="/sugerir">{t('Sugerir un coche')}</Link></div>
      <div><h4>{t('Por marca')}</h4>{c.brands.slice(0, 6).map((b) => <Link key={b.brand} href={brandUrl(b.brand)}>{b.brand}</Link>)}</div>
      <div><h4>{t('Los más buscados')}</h4>{c.tiers.map((x) => <Link key={x.tier} href={tierUrl(x.tier)}>{t(TIER_LABEL[x.tier])}</Link>)}</div>
    </div>
  );
}
const Legals = ({ c }: { c: Chrome }) => (
  <>
    <Link href="/legal/aviso-legal">{c.t('Aviso legal')}</Link><Link href="/legal/terminos">{c.t('Condiciones de uso')}</Link>
    <Link href="/legal/privacidad">{c.t('Privacidad')}</Link><Link href="/legal/cookies">{c.t('Cookies')}</Link>
    {c.user && <Link href="/cuenta">{c.t('Mi cuenta')}</Link>}
  </>
);

export function ThemeFooter({ slug, c }: { slug: Tema; c: Chrome }) {
  const { t } = c;
  switch (slug) {
    case 'ferrari':
      return (
        <footer className="fe-foot">
          <Cols c={c} cls="fe-foot-cols" />
          <div className="fe-prefs"><PrefsSwitch /></div>
          <div className="fe-legal">{t(LEGAL)} {t(LOGOS)} <a href="/marcas/FUENTES.md">{t('Autores y licencias de los logotipos')}</a>.</div>
          <div className="fe-bar"><Legals c={c} /></div>
        </footer>
      );
    case 'aston-martin':
      return (
        <footer className="am-foot">
          <div className="am-foot-top">
            <Link href="/" className="am-logo"><Mark />{c.site}</Link>
            <Link href={c.garage} className="am-btn white">{c.user ? t('Ir a mi garaje') : t('Crear mi garaje gratis')}</Link>
          </div>
          <Cols c={c} cls="am-foot-cols" />
          <div className="am-foot-base">
            <nav><Legals c={c} /></nav>
            <PrefsSwitch />
          </div>
          <small>{t(LEGAL)}</small>
        </footer>
      );
    case 'mclaren':
      return (
        <footer className="mc-foot">
          <div className="mc-cols">
            <div><h4>{t('Explorar')}</h4>{mainNav().map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}<Link href="/usuarios">{t('Coleccionistas')}</Link></div>
            <div><h4>{t('Por marca')}</h4>{c.brands.slice(0, 5).map((b) => <Link key={b.brand} href={brandUrl(b.brand)}>{b.brand}</Link>)}</div>
            <div><h4>{t('Los más buscados')}</h4>{c.tiers.map((x) => <Link key={x.tier} href={tierUrl(x.tier)}>{t(TIER_LABEL[x.tier])}</Link>)}</div>
            <form action="/descubrir" role="search">
              <h4>{t('Buscar')}</h4>
              <label><input name="q" type="search" placeholder={t('Busca un modelo: Skyline, 911, Bone Shaker…')} aria-label={t('Buscar en el catálogo')} /><button aria-label={t('Buscar')}><Arrow /></button></label>
              <small>{t('{n} coches en miniatura catalogados desde {year}.', { n: c.cars, year: c.miny })}</small>
            </form>
          </div>
          <p className="mc-legal">{t(LEGAL)}</p>
          <div className="mc-base">
            <span className="mc-logo">{c.site}</span>
            <nav><Legals c={c} /></nav>
            <PrefsSwitch />
          </div>
        </footer>
      );
    case 'bugatti':
      return (
        <footer className="bu-foot">
          <Link href="/" className="bu-logo">{c.site}</Link>
          <Cols c={c} cls="bu-foot-cols" />
          <nav><Legals c={c} /></nav>
          <PrefsSwitch />
          <small>{t(LEGAL)}</small>
        </footer>
      );
    case 'pagani':
      return (
        <footer className="pa-foot">
          <nav className="pa-three">{mainNav().slice(1, 4).map(([h, l], i) => <span key={h}>{i > 0 && <i />}<Link href={h}>{t(l)}</Link></span>)}</nav>
          <nav className="pa-foot-legal"><Legals c={c} /></nav>
          <PrefsSwitch />
          <small>{t(LEGAL)}</small>
          <span className="pa-copy">© {c.year} {c.site}</span>
        </footer>
      );
  }
}
