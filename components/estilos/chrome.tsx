import Link from 'next/link';
import { logout } from '@/app/actions';
import { PrefsSwitch } from '@/components/i18n';
import { TIER_LABEL } from '@/lib/format';
import type { User } from '@/lib/auth';
import type { Tema } from '@/lib/estilo';
import { Menu, NavA } from './Menu';
import { ModoSwitch } from './Modo';
import { Buscador } from './Buscador';
import { Arrow, Burger, Mark } from './parts';

/** Lo que necesitan la cabecera y el pie de un estilo para pintarse en cualquier página. */
export type Chrome = {
  t: (s: string, v?: Record<string, string | number>) => string;
  site: string; user: User | null; garage: string; unread: number; year: number;
  brands: { brand: string }[]; tiers: { tier: string }[]; cars: string; miny: number;
  /** El diseño de la web tiene modo noche; los ejemplos no. */
  modo: boolean;
};
const LEGAL = 'Proyecto independiente de coleccionistas. Hot Wheels es una marca de Mattel, Inc.; este sitio no está afiliado ni patrocinado por Mattel. Datos e imágenes de catálogo aportados por la comunidad (Hot Wheels Wiki, CC BY-SA).';
const brandUrl = (b: string) => `/catalogo?marca=${encodeURIComponent(b)}`;
const tierUrl = (x: string) => `/catalogo?tier=${x}&vista=versiones`;

const mainNav = (c: Chrome): [string, string][] => {
  const n: [string, string][] = [['/mercado', 'Mercado'], ['/catalogo', 'Explorar'], ['/novedades', 'Novedades'], ['/garaje', 'Mi garaje']];
  if (c.user) n.push(['/tratos', 'Chat']);
  return n;
};
const Search = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></svg>;
const Person = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 3.5-6 7-6s6 2 7 6" /></svg>;

/** Contenido del menú desplegado: es el mismo en todos los estilos; cambia cómo se viste. */
function Panel({ c }: { c: Chrome }) {
  const { t, user } = c;
  return (
    <>
      <nav className="e-menu-nav" aria-label={t('Principal')}>
        {mainNav(c).map(([h, l], i) => (
          <NavA key={h} href={h}><small>{String(i + 1).padStart(2, '0')}</small><span>{t(l)}</span>{h === '/tratos' && c.unread > 0 && <b>{c.unread > 9 ? '9+' : c.unread}</b>}</NavA>
        ))}
      </nav>
      <div className="e-menu-side">
        <form action="/catalogo" role="search" className="e-menu-search">
          <input name="q" type="search" placeholder={t('Buscar coches…')} aria-label={t('Buscar en el catálogo')} />
          <button aria-label={t('Buscar')}><Search /></button>
        </form>
        <nav className="e-menu-more" aria-label={t('Secciones')}>
          <Link href="/usuarios">{t('Coleccionistas')}</Link>
          <Link href="/vender">{t('Vender un coche')}</Link>
          {user && <Link href="/listas">{t('Mis listas')}</Link>}
          {user && <Link href="/ventas">{t('Mis ventas')}</Link>}
        </nav>
        <div className="e-menu-acct">
          {user ? (
            <>
              <Link href={`/u/${encodeURIComponent(user.username)}`}>@{user.username}</Link>
              <Link href="/cuenta">{t('Mi cuenta')}</Link>
              <form action={logout}><button>{t('Salir')}</button></form>
            </>
          ) : (
            <>
              <Link href="/login">{t('Entrar')}</Link>
              <Link href="/registro">{t('Crear garaje')}</Link>
            </>
          )}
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
        <header className="fe-top">
          <Link href="/" className="fe-logo" aria-label={c.site}><Mark /><span className="fe-word">{c.site}</span></Link>
          <nav aria-label={t('Principal')}>
            {mainNav(c).map(([h, l]) => <NavA key={h} href={h}>{t(l)}{h === '/tratos' && c.unread > 0 && <b aria-label={t('{n} sin leer', { n: c.unread })}>{c.unread > 9 ? '9+' : c.unread}</b>}</NavA>)}
          </nav>
          <span className="fe-tools">
            <Buscador className="fe-field"><Search /><span>{t('Busca un coche, una serie o un número')}</span><kbd>/</kbd></Buscador>
            <Link href="/vender" className="fe-sell">{t('Vender')}</Link>
            <ModoSwitch label={t('Cambiar entre modo día y modo noche')} />
            <Link href={acct(c)} className="fe-acct">{c.user ? `@${c.user.username}` : t('Entrar')}</Link>
            {menu('fe-burger', <Burger />)}
          </span>
        </header>
      );
    case 'aston-martin':
      return (
        <header className="am-top">
          {menu('am-menu', <Burger />)}
          <Link href="/" className="am-logo"><Mark />{c.site}</Link>
          <span className="am-acts">
            <Link href="/catalogo" className="am-btn white">{t('Explorar')}</Link>
            <Link href={c.garage} className="am-btn glass">{t('Mi garaje')}</Link>
          </span>
        </header>
      );
    case 'mclaren':
      return (
        <header className="mc-top">
          {menu('mc-menu', <><i /><i /></>)}
          <Link href="/" className="mc-logo">{c.site}</Link>
          <Link href="/catalogo" className="mc-find">{t('Buscar un coche')}</Link>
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
            <Link href="/catalogo" aria-label={t('Buscar')}><Search /></Link>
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
      <div><h4>{t('Explorar')}</h4>{mainNav(c).map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}<Link href="/usuarios">{t('Coleccionistas')}</Link><Link href="/vender">{t('Vender un coche')}</Link></div>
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
          <div className="fe-legal">{t(LEGAL)}</div>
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
            <div><h4>{t('Explorar')}</h4>{mainNav(c).map(([h, l]) => <Link key={h} href={h}>{t(l)}</Link>)}<Link href="/usuarios">{t('Coleccionistas')}</Link></div>
            <div><h4>{t('Por marca')}</h4>{c.brands.slice(0, 5).map((b) => <Link key={b.brand} href={brandUrl(b.brand)}>{b.brand}</Link>)}</div>
            <div><h4>{t('Los más buscados')}</h4>{c.tiers.map((x) => <Link key={x.tier} href={tierUrl(x.tier)}>{t(TIER_LABEL[x.tier])}</Link>)}</div>
            <form action="/catalogo" role="search">
              <h4>{t('Buscar')}</h4>
              <label><input name="q" type="search" placeholder={t('Busca un modelo: Skyline, 911, Bone Shaker…')} aria-label={t('Buscar en el catálogo')} /><button aria-label={t('Buscar')}><Arrow /></button></label>
              <small>{t('{n} Hot Wheels catalogados desde {year}.', { n: c.cars, year: c.miny })}</small>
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
          <nav className="pa-three">{mainNav(c).slice(0, 3).map(([h, l], i) => <span key={h}>{i > 0 && <i />}<Link href={h}>{t(l)}</Link></span>)}</nav>
          <nav className="pa-foot-legal"><Legals c={c} /></nav>
          <PrefsSwitch />
          <small>{t(LEGAL)}</small>
          <span className="pa-copy">© {c.year} {c.site}</span>
        </footer>
      );
  }
}
