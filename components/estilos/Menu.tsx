'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const SECTION: Record<string, string[]> = {
  '/catalogo': ['/catalogo', '/coche', '/usuarios', '/u/'],
  '/mercado': ['/mercado', '/anuncio', '/vender'],
  '/tratos': ['/tratos', '/ventas'],
};
/** Enlace de navegación que se marca cuando estás en su sección. */
export function NavA({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  const path = usePathname();
  const on = (SECTION[href] ?? [href]).some((p) => path.startsWith(p));
  return <Link href={href} className={className} aria-current={on ? 'page' : undefined}>{children}</Link>;
}

/** Botón de menú que abre un panel a pantalla completa; cada estilo lo viste con su CSS. */
export function Menu({ className, label, close, children, panel }: { className: string; label: string; close: string; children: ReactNode; panel: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const path = usePathname();
  useEffect(() => setReady(true), []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', key);
    document.documentElement.classList.add('e-lock');
    return () => { document.removeEventListener('keydown', key); document.documentElement.classList.remove('e-lock'); };
  }, [open]);
  return (
    <>
      <button type="button" className={className} aria-expanded={open} aria-label={label} onClick={() => setOpen(true)}>{children}</button>
      {ready && createPortal(
        <div className={`estilo e-menu${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={label} inert={!open}
          onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false); }}>
          <button type="button" className="e-menu-x" onClick={() => setOpen(false)} aria-label={close}><span aria-hidden="true">✕</span><em>{close}</em></button>
          <div className="e-menu-in">{panel}</div>
        </div>,
        document.body,
      )}
    </>
  );
}
