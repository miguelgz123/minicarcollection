'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useI18n } from './i18n';

/** Filtros: una columna fija en el ordenador y, en el móvil, una hoja a pantalla completa que se abre con un botón. */
export function Filtros({ n, close, children }: { n: number; close: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const { t } = useI18n();
  const shut = () => { setOpen(false); button.current?.focus(); };
  useEffect(() => {
    if (!open) return;
    sheet.current?.focus();
    document.documentElement.classList.add('con-hoja');
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('keydown', esc);
    return () => { document.documentElement.classList.remove('con-hoja'); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <>
      <button type="button" ref={button} className="ma-open" aria-expanded={open} aria-controls="filtros" onClick={() => setOpen(true)}>{t('Filtros')}{n > 0 && <b>{n}</b>}</button>
      <aside id="filtros" ref={sheet} tabIndex={-1} className={open ? 'ma-side open' : 'ma-side'} aria-label={t('Filtros')}>
        {children}
        <button type="button" className="btn ma-close" onClick={shut}>{close}</button>
      </aside>
    </>
  );
}
