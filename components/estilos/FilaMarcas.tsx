'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Fila de marcas que se desplaza en horizontal (desplazamiento nativo: dedo, rueda con Mayús, tabulador). En escritorio
 * lleva dos flechas que avanzan casi una pantalla; se apagan en los extremos. Las flechas no son necesarias para llegar
 * a ninguna marca con el teclado: al tabular, el navegador ya desplaza la fila hasta el enlace con el foco.
 */
export function FilaMarcas({ children, prev, next }: { children: ReactNode; prev: string; next: string }) {
  const ref = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState<[boolean, boolean]>([true, false]);

  const sync = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEnds([el.scrollLeft <= 2, el.scrollLeft + el.clientWidth >= el.scrollWidth - 2]);
  }, []);
  useEffect(() => {
    sync();
    addEventListener('resize', sync);
    return () => removeEventListener('resize', sync);
  }, [sync]);

  const go = (dir: number) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };

  return (
    <div className="mk-brands-row">
      <ul ref={ref} onScroll={sync}>{children}</ul>
      <button type="button" className="mk-brands-arr prev" onClick={() => go(-1)} disabled={ends[0]} aria-label={prev}>‹</button>
      <button type="button" className="mk-brands-arr next" onClick={() => go(1)} disabled={ends[1]} aria-label={next}>›</button>
    </div>
  );
}
