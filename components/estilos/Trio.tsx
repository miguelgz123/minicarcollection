'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useI18n } from '@/components/i18n';
import { SITE } from '@/lib/site';

/** Un modelo de la ruleta: su ficha, su recorte, el nombre, una línea corta debajo (año · marca), los dos colores del
 *  cartón y 2-4 datos del propio modelo ([etiqueta ya traducida, valor]) sacados de la ficha, nunca de mercado. */
export type TrioItem = { id: string; href: string; img: string; name: string; sub: string; tone: [string, string]; specs: [string, string][] };

const EVERY = 5000;
const TURN = 900; // lo que dura el giro en CSS (.trio-it, transition: transform .9s)

/**
 * Ruleta de modelos en abanico (Miguel, 11 dic): tres cartones verticales, el del centro recto y delante y los de los
 * lados inclinados hacia fuera (el semicírculo gris que había detrás se quitó el mismo día). Todos giran alrededor del
 * mismo punto, muy por debajo, así que al cambiar de modelo el abanico gira como una rueda. Cada cartón lleva arriba el logo, luego los datos del modelo y
 * abajo el coche en su burbuja de plástico en 3D (todo CSS: pesa lo que tres fotos).
 *
 * - Clic (o Intro/Espacio) en un modelo de detrás: pasa al frente. Los de detrás son botones con nombre («Ver …»).
 * - Clic en el del frente: abre su ficha. En el móvil también se puede deslizar.
 * - Gira solo hasta que alguien lo toca; se para con el ratón encima, con el foco dentro, fuera de la pantalla o si el
 *   sistema pide menos movimiento (entonces tampoco hay animación de giro).
 * - Mientras gira (y si se pulsa varias veces seguidas, hasta que para) los nombres se esconden y el cartón que pasa de
 *   un lado al otro por detrás del del frente va invisible: así nunca se ven tres cartones ni tres nombres amontonados.
 * No depende de la cabecera en la que va: es una pieza suelta que se puede poner en cualquier otra disposición.
 */
export function Trio({ items, label }: { items: TrioItem[]; label: string }) {
  const { t } = useI18n();
  const [at, setAt] = useState(0);
  const [from, setFrom] = useState(0);
  const [turning, setTurning] = useState(false);
  const stop = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [auto, setAuto] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const swipe = useRef<{ x: number; done: boolean } | null>(null);
  const hits = useRef<(HTMLElement | null)[]>([]);
  const focusFront = useRef(false);
  const n = items.length;

  // Cada cambio recuerda de dónde venía (para saber qué cartón cruza por detrás) y marca el giro hasta que acaba.
  const go = useCallback((to: (a: number) => number) => {
    setAt((a) => { const b = to(a); if (b !== a) setFrom(a); return b; });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setTurning(true);
    clearTimeout(stop.current);
    stop.current = setTimeout(() => setTurning(false), TURN);
  }, []);
  const turn = useCallback((d: number) => go((a) => (a + d + n) % n), [go, n]);
  // byKey: si se ha girado con el teclado, el foco pasa al enlace del nuevo modelo del frente (el botón desaparece).
  const pick = (i: number, byKey = false) => { setAuto(false); focusFront.current = byKey; go(() => i); };
  useEffect(() => () => clearTimeout(stop.current), []);

  useEffect(() => {
    if (!focusFront.current) return;
    focusFront.current = false;
    hits.current[at]?.focus();
  }, [at]);

  useEffect(() => {
    const el = box.current;
    if (!el || !auto || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let seen = true;
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    io.observe(el);
    const id = setInterval(() => { if (seen && !hold.current && document.visibilityState === 'visible') turn(1); }, EVERY);
    return () => { clearInterval(id); io.disconnect(); };
  }, [auto, turn]);

  // El cartón del frente se inclina un poco hacia el ratón.
  const lean = (e: React.PointerEvent) => {
    const el = box.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2));
    el.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5) * 2));
    el.classList.add('lean');
  };
  const rest = () => { hold.current = false; box.current?.classList.remove('lean'); };

  return (
    <div className={`trio${turning ? ' gira' : ''}`} role="group" aria-roledescription={t('carrusel')} aria-label={label} ref={box}
      onPointerMove={lean} onPointerEnter={(e) => { if (e.pointerType === 'mouse') hold.current = true; }} onPointerLeave={rest}
      onFocus={() => { hold.current = true; }} onBlur={rest}>
      <div className="trio-stage"
        onTouchStart={(e) => { swipe.current = { x: e.touches[0].clientX, done: false }; }}
        onTouchMove={(e) => {
          const s = swipe.current;
          const dx = s ? e.touches[0].clientX - s.x : 0;
          if (s && !s.done && Math.abs(dx) > 40) { s.done = true; setAuto(false); turn(dx < 0 ? 1 : -1); }
        }}>
        {items.map((c, i) => {
          const pos = (i - at + n) % n;
          const was = (i - from + n) % n;
          // pasa de un lado al otro (p1 ↔ p2): giraría por delante del cartón del frente
          const cross = turning && pos !== 0 && was !== 0 && pos !== was;
          const style = { '--c1': c.tone[0], '--c2': c.tone[1] } as CSSProperties;
          const ref = (el: HTMLElement | null) => { hits.current[i] = el; };
          // Siempre el mismo contenedor (para que el giro se anime); solo cambia el control que lleva encima.
          return (
            <div key={c.id} className={`trio-it p${pos}${cross ? ' cruza' : ''}`} style={style}>
              <div className="bl" aria-hidden={pos ? true : undefined}>
                <div className="bl-card">
                  <i className="bl-hole" />
                  <span className="bl-top"><b className="bl-brand"><em /><em /><em />{SITE.shortName.toUpperCase()}</b><span className="bl-scale">1:64</span></span>
                  {c.specs.length > 0 && (
                    <dl className="bl-specs">
                      {c.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
                    </dl>
                  )}
                </div>
                <span className="bl-bub">
                  <i className="bl-floor" />
                  <img src={c.img} alt="" draggable={false} fetchPriority={i === 0 ? 'high' : undefined} decoding="async" />
                  <i className="bl-side l" /><i className="bl-side r" /><i className="bl-side t" /><i className="bl-side b" /><i className="bl-front" />
                </span>
              </div>
              <p className="trio-cap" aria-hidden={pos ? true : undefined}><strong>{c.name}</strong>{c.sub && <span>{c.sub}</span>}</p>
              {pos === 0 ? (
                <Link ref={ref} href={c.href} className="trio-hit" aria-label={c.name} draggable={false}
                  onClick={(e) => { if (swipe.current?.done) e.preventDefault(); swipe.current = null; }} />
              ) : (
                <button ref={ref} type="button" className="trio-hit" aria-label={t('Ver {name}', { name: c.name })}
                  onClick={(e) => { const sw = swipe.current?.done; swipe.current = null; if (!sw) pick(i, e.detail === 0); }} />
              )}
            </div>
          );
        })}
      </div>
      {/* Al girar a mano se anuncia el modelo que queda delante. */}
      <p className="fe-sr" aria-live="polite">{auto ? '' : items[at].name}</p>
    </div>
  );
}
