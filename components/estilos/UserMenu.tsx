'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { logout } from '@/app/actions';
import { useI18n } from '@/components/i18n';
import { ModoSwitch } from './Modo';
import { guestLinks, peopleLinks, sellLink, userLinks } from './cuenta-links';
import { IcoUser } from './iconos';

const Person = () => <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-4 3.5-6 7-6s6 2 7 6" /></svg>;

/** Avatar: la inicial del usuario sobre un círculo; sin sesión, una silueta. */
export function Avatar({ name }: { name: string | null }) {
  return <span className="um-av" aria-hidden="true">{name ? name.slice(0, 1).toUpperCase() : <Person />}</span>;
}

/** Rutas que cuentan como «del usuario» para marcar el botón en la barra del móvil. */
const MINE = ['/admin','/pedidos','/pedido','/planes','/garaje', '/tratos', '/ventas', '/listas', '/lista', '/cuenta', '/siguiendo', '/login', '/registro'];

/**
 * Menú desplegable del usuario (patrón «disclosure»): un botón con su avatar abre la lista de enlaces.
 * A11: aria-expanded y aria-controls en el botón; el panel va justo detrás en el DOM, así Tab entra en él;
 * Esc lo cierra y devuelve el foco al botón; se cierra al pulsar fuera, al sacar el foco o al cambiar de página.
 * `tab`: versión para la barra inferior del móvil (abre hacia arriba y lleva etiqueta debajo del icono).
 * `icon`: en la barra de escritorio el botón es el icono de usuario de siempre, no la inicial (Miguel, 10 dic).
 */
export function UserMenu({ user, unread, modo, tab, icon, className,admin }: { admin?:boolean;user: string | null; unread: number; modo?: boolean; tab?: boolean; icon?: boolean; className?: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', out);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', out); };
  }, [open]);
  const badge = unread > 0 ? (unread > 9 ? '9+' : String(unread)) : '';
  const label = user ? t('Menú de {name}', { name: `@${user}` }) : t('Entrar o crear cuenta');
  const on = tab && MINE.some((p) => path === p || path.startsWith(p + '/') || (user && path === `/u/${encodeURIComponent(user)}`));
  // En escritorio el garaje es un icono de la cabecera; en la barra del móvil sigue en este menú.
  // «Vender» salió de la barra de escritorio y vive aquí; en el móvil sigue en la cabecera.
  const links = user ? userLinks(t, user).filter(([h]) => tab || h !== '/garaje') : guestLinks(t);
  return (
    <div ref={box} className={`um${tab ? ' um-tab' : ''}${open ? ' open' : ''}${className ? ` ${className}` : ''}`}
      onBlur={(e) => { if (e.relatedTarget && !box.current?.contains(e.relatedTarget as Node)) setOpen(false); }}>
      <button ref={btn} type="button" className={`um-btn${on ? ' on' : ''}`} aria-expanded={open} aria-controls={id}
        aria-label={badge ? `${label} · ${t('{n} sin leer', { n: unread })}` : label} title={icon ? label : undefined} onClick={() => setOpen((o) => !o)}>
        {icon ? <IcoUser className="um-ico" /> : <Avatar name={user} />}
        {tab && <span className="um-tab-l" aria-hidden="true">{user ? t('Tú') : t('Entrar')}</span>}
        {badge && <b aria-hidden="true">{badge}</b>}
      </button>
      <div id={id} className="um-panel" hidden={!open} onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false); }}>
        {user && <p className="um-who"><Avatar name={user} /><span>@{user}</span></p>}
        {user && !tab && <ul className="um-sell"><li><Link href={sellLink(t)[0]}>{sellLink(t)[1]}</Link></li></ul>}
        <ul>
          {admin && <li><Link href="/admin">{t('Administración')}</Link></li>}
          {links.map(([h, l]) => (
            <li key={h}><Link href={h}>{l}{h === '/tratos' && badge && <b aria-label={t('{n} sin leer', { n: unread })}>{badge}</b>}</Link></li>
          ))}
        </ul>
        <ul className="um-more">
          {peopleLinks(t, !!user).map(([h, l]) => <li key={h}><Link href={h}>{l}</Link></li>)}
        </ul>
        {(modo || user) && (
          <div className="um-foot">
            {modo && <span className="um-modo">{t('Modo noche')}<ModoSwitch label={t('Cambiar entre modo día y modo noche')} /></span>}
            {user && <form action={logout}><button type="submit" className="um-out">{t('Salir')}</button></form>}
          </div>
        )}
      </div>
    </div>
  );
}
