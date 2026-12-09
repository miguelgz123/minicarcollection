'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { useI18n } from '@/components/i18n';
import { SITE } from '@/lib/site';

export type TrioItem = { id: string; href: string; img: string; name: string; sub: string; num: string; tone: [string, string]; price: string | null; note: string };

const EVERY = 4500;

/**
 * Cabecera de la portada: tres coches en su blíster, uno delante y dos detrás, que van rotando como en un pedestal.
 * Todo es CSS en 3D (cartón, burbuja de plástico con sus lados y el coche dentro): pesa lo que tres fotos y funciona
 * igual en el móvil. El cartón es un diseño propio. Gira solo hasta que alguien lo toca; se para al pasar por encima,
 * con el foco dentro, fuera de la pantalla o si el sistema pide menos movimiento.
 */
export function Trio({ items, label }: { items: TrioItem[]; label: string }) {
  const { t } = useI18n();
  const [at, setAt] = useState(0);
  const [auto, setAuto] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const hold = useRef(false);
  const swipe = useRef<{ x: number; done: boolean } | null>(null);
  const n = items.length;

  const turn = useCallback((d: number) => setAt((a) => (a + d + n) % n), [n]);
  const pick = (i: number) => { setAuto(false); setAt(i); };

  useEffect(() => {
    const el = box.current;
    if (!el || !auto || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let seen = true;
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; });
    io.observe(el);
    const id = setInterval(() => { if (seen && !hold.current && document.visibilityState === 'visible') turn(1); }, EVERY);
    return () => { clearInterval(id); io.disconnect(); };
  }, [auto, turn]);

  // El blíster de delante se inclina hacia el ratón.
  const lean = (e: React.PointerEvent) => {
    const el = box.current;
    if (!el || e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--px', String(((e.clientX - r.left) / r.width - 0.5) * 2));
    el.style.setProperty('--py', String(((e.clientY - r.top) / r.height - 0.5) * 2));
    el.classList.add('lean');
  };
  const rest = () => { hold.current = false; box.current?.classList.remove('lean'); };

  const on = items[at];
  return (
    <div className="trio" role="group" aria-roledescription="carousel" aria-label={label} ref={box}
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
          const body = (
            <span className="bl">
              <span className="bl-card">
                <i className="bl-hole" />
                <b className="bl-brand"><em /><em /><em />{SITE.shortName.toUpperCase()}</b>
                <span className="bl-scale">1:64</span>
                <span className="bl-name">{c.name}</span>
                <span className="bl-foot"><span>{c.sub}</span><span>{c.num}</span></span>
              </span>
              <span className="bl-bub" aria-hidden="true">
                <i className="bl-floor" />
                <img src={c.img} alt="" draggable={false} fetchPriority={i === 0 ? 'high' : undefined} decoding="async" />
                <i className="bl-side l" /><i className="bl-side r" /><i className="bl-side t" /><i className="bl-side b" /><i className="bl-front" />
              </span>
            </span>
          );
          const style = { '--c1': c.tone[0], '--c2': c.tone[1] } as CSSProperties;
          // Siempre el mismo elemento, para que el giro se anime: el de delante lleva a la ficha y los de detrás pasan delante.
          return (
            <Link key={c.id} href={c.href} className={`trio-it p${pos}`} style={style} aria-label={pos ? t('Ver {name}', { name: c.name }) : c.name} draggable={false}
              onClick={(e) => { if (pos || swipe.current?.done) { e.preventDefault(); if (pos && !swipe.current?.done) pick(i); } swipe.current = null; }}>{body}</Link>
          );
        })}
      </div>
      <div className="trio-info">
        <button type="button" onClick={() => { setAuto(false); turn(-1); }} aria-label={t('Anterior')}>‹</button>
        <Link href={on.href} aria-live={auto ? 'off' : 'polite'}>
          <strong>{on.name}</strong>
          <span>{on.price && <b>{on.price}</b>}{on.note}</span>
        </Link>
        <button type="button" onClick={() => { setAuto(false); turn(1); }} aria-label={t('Siguiente')}>›</button>
      </div>
    </div>
  );
}
