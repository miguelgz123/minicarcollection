'use client';

import { useEffect, useRef } from 'react';
import { IcoMoon, IcoSun } from './iconos';

/** Interruptor de modo día / noche. El icono lo decide el CSS según `html.noche`, así no depende del estado de React. */
export function ModoSwitch({ label, className }: { label: string; className?: string }) {
  const btn = useRef<HTMLButtonElement>(null);
  // A11: el estado (noche = pulsado) se pone en el DOM, porque el modo vive en la clase de <html> y no en React.
  useEffect(() => { btn.current?.setAttribute('aria-pressed', String(document.documentElement.classList.contains('noche'))); }, []);
  const toggle = () => {
    const noche = document.documentElement.classList.toggle('noche');
    btn.current?.setAttribute('aria-pressed', String(noche));
    document.cookie = `modo=${noche ? 'noche' : 'dia'}; path=/; max-age=31536000; samesite=lax`;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#181818');
  };
  return (
    <button ref={btn} type="button" className={`modo${className ? ` ${className}` : ''}`} onClick={toggle} aria-label={label} title={label}>
      <IcoSun className="modo-sol" />
      <IcoMoon className="modo-luna" />
    </button>
  );
}
