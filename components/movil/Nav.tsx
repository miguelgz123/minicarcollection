'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useI18n } from '@/components/i18n';

const ICON: Record<string, string> = {
  inicio: 'M3 11l9-7 9 7v9h-6v-6H9v6H3z',
  mercado: 'M4 8h16l-1.5 11h-13zM8 8V6a4 4 0 0 1 8 0v2',
  garaje: 'M3 11l9-6 9 6v8H3zM7 19v-5h10v5',
  chat: 'M4 5h16v11H9l-5 4z',
};
/** Cámara con el marco del escáner. */
const SCAN = 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0';

/** Barra inferior de la app: cinco botones, con Escanear en el centro y destacado. */
export function MvNav({ unread }: { unread: number }) {
  const path = usePathname();
  const { t } = useI18n();
  const on = (href: string) => (href === '/m' ? path === '/m' : path === href || path.startsWith(href + '/'));
  const item = (href: string, icon: string, label: string, badge = 0) => (
    <Link href={href} className={on(href) ? 'on' : undefined} aria-current={on(href) ? 'page' : undefined}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[icon]} /></svg>
      <span>{label}</span>
      {badge > 0 && <b aria-label={t('{n} sin leer', { n: badge })}>{badge > 99 ? '99+' : badge}</b>}
    </Link>
  );
  return (
    <nav className="mv-nav" aria-label={t('Secciones de la app')}>
      {item('/m', 'inicio', t('Inicio'))}
      {item('/m/mercado', 'mercado', t('Mercado'))}
      <Link href="/m/escanear" className={`mv-nav-scan${on('/m/escanear') ? ' on' : ''}`} aria-current={on('/m/escanear') ? 'page' : undefined}>
        <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d={SCAN} /></svg></i>
        <span>{t('Escanear')}</span>
      </Link>
      {item('/m/garaje', 'garaje', t('Garaje'))}
      {item('/m/chat', 'chat', t('Tratos'), unread)}
    </nav>
  );
}
