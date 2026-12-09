'use client';

import { Children, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useI18n } from '@/components/i18n';

/**
 * Carrusel de desplazamiento nativo (scroll-snap) con flechas, contador, barra y puntos.
 * Cada ejemplo decide con su CSS qué partes enseña y dónde.
 */
export function Slider({ children, className = '', prev = '←', next = '→', label, labels }: { children: ReactNode; className?: string; prev?: ReactNode; next?: ReactNode; label: string; labels?: string[] }) {
  const { t } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const n = Children.count(children);
  const [i, setI] = useState(0);

  const step = () => {
    const el = ref.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return 1;
    const gap = parseFloat(getComputedStyle(el).columnGap || '0') || 0;
    return first.getBoundingClientRect().width + gap;
  };
  const sync = useCallback(() => {
    const el = ref.current;
    if (el) setI(Math.max(0, Math.min(n - 1, Math.round(el.scrollLeft / step()))));
  }, [n]);
  useEffect(() => { sync(); }, [sync]);
  const go = (to: number) => ref.current?.scrollTo({ left: Math.max(0, Math.min(n - 1, to)) * step(), behavior: 'smooth' });

  return (
    <div className={`sl ${className}`} style={{ '--i': i, '--n': n } as CSSProperties} role="group" aria-roledescription="carousel" aria-label={label}>
      <div className="sl-track" ref={ref} onScroll={sync}>{children}</div>
      <button type="button" className="sl-prev" onClick={() => go(i - 1)} disabled={i === 0} aria-label={t('Anterior')}>{prev}</button>
      <button type="button" className="sl-next" onClick={() => go(i + 1)} disabled={i >= n - 1} aria-label={t('Siguiente')}>{next}</button>
      <span className="sl-count" aria-hidden="true">{i + 1}/{n}</span>
      <span className="sl-bar" aria-hidden="true"><i /></span>
      <span className="sl-dots">
        {Array.from({ length: n }, (_, k) => <button key={k} type="button" className={k === i ? 'on' : ''} onClick={() => go(k)} aria-label={labels?.[k] ?? `${k + 1} / ${n}`}>{labels?.[k]}</button>)}
      </span>
    </div>
  );
}
