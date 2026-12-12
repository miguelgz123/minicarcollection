'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Envoltorio de un gráfico SVG pintado en el servidor: al pasar el ratón o tocar una franja con `data-tip`, enseña su
 * texto en una etiqueta y marca la franja (`.on`). Con el ratón se quita al salir; con el dedo, al tocar fuera. Sin JavaScript el gráfico se ve igual y la tabla de debajo da los datos.
 */
export function ChartTip({ children, className }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number; right: boolean } | null>(null);
  const on = useRef<Element | null>(null);
  const show = (target: EventTarget | null) => {
    const el = target instanceof Element ? target.closest('[data-tip]') : null;
    if (on.current && on.current !== el) on.current.classList.remove('on');
    on.current = el;
    if (!el || !box.current) { setTip(null); return; }
    el.classList.add('on');
    const b = box.current.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2 - b.left;
    const y = Number(el.getAttribute('data-y') ?? 0) * (b.height / Number(el.closest('svg')?.viewBox.baseVal.height || b.height));
    setTip({ text: el.getAttribute('data-tip') ?? '', x, y, right: x > b.width / 2 });
  };
  const hide = () => { on.current?.classList.remove('on'); on.current = null; setTip(null); };
  // Con el dedo, al levantarlo llega pointerleave: la etiqueta se queda hasta tocar fuera del gráfico.
  useEffect(() => {
    if (!tip) return;
    const fuera = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) hide(); };
    document.addEventListener('pointerdown', fuera);
    return () => document.removeEventListener('pointerdown', fuera);
  }, [tip]);
  return (
    <div ref={box} className={`chart-tip-box ${className ?? ''}`} onPointerMove={(e) => show(e.target)} onPointerDown={(e) => show(e.target)} onPointerLeave={(e) => { if (e.pointerType !== 'touch') hide(); }}>
      {children}
      {tip && (
        <div className={`chart-tip${tip.right ? ' r' : ''}`} style={{ left: tip.x, top: tip.y }} role="status">
          {tip.text.split('\n').map((l, i) => <span key={i}>{l}</span>)}
        </div>
      )}
    </div>
  );
}
