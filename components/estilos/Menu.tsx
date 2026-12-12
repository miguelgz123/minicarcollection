'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const SECTION: Record<string, string[]> = {
  '/descubrir': ['/descubrir', '/coche', '/modelo', '/usuarios', '/u/'],
  '/mercado': ['/mercado', '/anuncio', '/vender'],
};
/**
 * Enlace de navegación que se marca cuando estás en su sección. Inicio solo se marca en la portada.
 * `label`: para los enlaces que son solo un icono; va como nombre accesible y como texto al pasar el ratón.
 */
export function NavA({ href, children, className, label }: { href: string; children: ReactNode; className?: string; label?: string }) {
  const path = usePathname();
  const on = href === '/' ? path === '/' : (SECTION[href] ?? [href]).some((p) => path.startsWith(p));
  return <Link href={href} className={className} aria-current={on ? 'page' : undefined} aria-label={label} title={label}>{children}</Link>;
}

/** Botón de menú que abre un panel a pantalla completa; cada estilo lo viste con su CSS. */
export function Menu({ className, label, close, children, panel }: { className: string; label: string; close: string; children: ReactNode; panel: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const path = usePathname();
  const trigger = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => setReady(true), []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) {
      // A11: al cerrar, el foco vuelve al botón que abrió el menú (si estaba dentro del panel).
      if (wasOpen.current && (!document.activeElement || document.activeElement === document.body || panelRef.current?.contains(document.activeElement))) trigger.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    // A11: al abrir, el foco pasa al botón de cerrar; Tab y Mayús+Tab no salen del menú; Esc lo cierra.
    panelRef.current?.querySelector<HTMLElement>('.e-menu-x')?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); return; }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const els = [...panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1], cur = document.activeElement;
      if (e.shiftKey && (cur === first || !panelRef.current.contains(cur))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (cur === last || !panelRef.current.contains(cur))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', key);
    document.documentElement.classList.add('e-lock');
    return () => { document.removeEventListener('keydown', key); document.documentElement.classList.remove('e-lock'); };
  }, [open]);
  return (
    <>
      <button ref={trigger} type="button" className={className} aria-expanded={open} aria-haspopup="dialog" aria-label={label} onClick={() => setOpen(true)}>{children}</button>
      {ready && createPortal(
        <div ref={panelRef} className={`estilo e-menu${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={label} inert={!open}
          onClick={(e) => { if ((e.target as HTMLElement).closest('a')) setOpen(false); }}>
          <button type="button" className="e-menu-x" onClick={() => setOpen(false)} aria-label={close}><span aria-hidden="true">✕</span><em>{close}</em></button>
          <div className="e-menu-in">{panel}</div>
        </div>,
        document.body,
      )}
    </>
  );
}
