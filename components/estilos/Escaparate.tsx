'use client';

import { useRef, useState, type ReactNode } from 'react';

/** Pestañas sobre un mismo hueco: cada una enseña una selección de coches. Con teclado, flechas izquierda y derecha. */
export function Escaparate({ label, tabs }: { label: string; tabs: { id: string; name: string; panel: ReactNode }[] }) {
  const [on, setOn] = useState(0);
  const row = useRef<HTMLDivElement>(null);
  const go = (i: number, focus?: boolean) => {
    const to = (i + tabs.length) % tabs.length;
    setOn(to);
    const b = row.current?.children[to] as HTMLElement | undefined;
    b?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    if (focus) b?.focus({ preventScroll: true });
  };
  return (
    <>
      <div className="es-tabs" role="tablist" aria-label={label} ref={row}
        onKeyDown={(e) => { if (e.key === 'ArrowRight') go(on + 1, true); else if (e.key === 'ArrowLeft') go(on - 1, true); else if (e.key === 'Home') { e.preventDefault(); go(0, true); } else if (e.key === 'End') { e.preventDefault(); go(tabs.length - 1, true); } }}>
        {tabs.map((x, i) => (
          <button key={x.id} type="button" role="tab" id={`es-t-${x.id}`} aria-controls={`es-p-${x.id}`} aria-selected={i === on} tabIndex={i === on ? 0 : -1} onClick={() => go(i)}>{x.name}</button>
        ))}
      </div>
      {tabs.map((x, i) => <div key={x.id} role="tabpanel" id={`es-p-${x.id}`} aria-labelledby={`es-t-${x.id}`} hidden={i !== on} className="es-panel">{x.panel}</div>)}
    </>
  );
}
