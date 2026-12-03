'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useI18n } from '@/components/i18n';

const ICON: Record<string, string> = {
  explorar: 'M4 5h16M4 12h16M4 19h10',
  mercado: 'M4 8h16l-1.5 11h-13zM8 8V6a4 4 0 0 1 8 0v2',
  vender: 'M12 5v14M5 12h14',
  garaje: 'M3 11l9-6 9 6v8H3zM7 19v-5h10v5',
  chat: 'M4 5h16v11H9l-5 4z',
  entrar: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
};

/** Barra inferior del móvil, como la de una app: las cinco secciones a un toque. */
export function TabBar({ logged, garage, unread }: { logged: boolean; garage: string; unread: number }) {
  const path = usePathname();
  const { t } = useI18n();
  // La web se puede instalar como app: el service worker solo da la página de «sin conexión».
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  const items: { k: string; href: string; label: string; on: string[] }[] = [
    { k: 'explorar', href: '/catalogo', label: 'Explorar', on: ['/catalogo', '/coche', '/novedades', '/usuarios'] },
    { k: 'mercado', href: '/mercado', label: 'Mercado', on: ['/mercado', '/anuncio'] },
    { k: 'vender', href: logged ? '/vender' : '/login?next=/vender', label: 'Vender', on: ['/vender', '/ventas'] },
    { k: 'garaje', href: garage, label: 'Garaje', on: ['/garaje', '/lista', '/listas'] },
    logged
      ? { k: 'chat', href: '/tratos', label: 'Chat', on: ['/tratos'] }
      : { k: 'entrar', href: '/login', label: 'Entrar', on: ['/login', '/registro'] },
  ];
  return (
    <nav className="tabbar" aria-label={t('Secciones')}>
      {items.map((i) => {
        const on = i.on.some((p) => path === p || path.startsWith(p + '/'));
        return (
          <Link key={i.k} href={i.href} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[i.k]} /></svg>
            <span>{t(i.label)}</span>
            {i.k === 'chat' && unread > 0 && <b aria-label={t('{n} sin leer', { n: unread })}>{unread > 9 ? '9+' : unread}</b>}
          </Link>
        );
      })}
    </nav>
  );
}
