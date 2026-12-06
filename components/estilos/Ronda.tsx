'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useI18n } from '@/components/i18n';

export type RondaItem = { id: string; href: string; img: string; name: string; sub: string };

/**
 * Tira de coches que da la vuelta completa: se mueve con las flechas, arrastrando, con el dedo o con la rueda, y
 * después del último vuelve el primero. Se pintan tres copias seguidas y siempre se descansa en la del centro; al
 * acercarse a un extremo se salta una vuelta entera, que se ve igual. Los lectores de pantalla solo ven la del centro.
 */
export function Ronda({ items, label }: { items: RondaItem[]; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef({ x: 0, left: 0, down: false, moved: false });
  const goal = useRef<number | null>(null); // adónde va la animación en curso, para no perder clics seguidos
  const since = useRef(0);
  const { t } = useI18n();

  const turn = () => (ref.current ? ref.current.scrollWidth / 3 : 0);
  const step = () => turn() / items.length;
  /** Salta sin animación. */
  const jump = (left: number) => {
    const el = ref.current;
    if (el) el.scrollTo({ left, behavior: 'instant' });
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let at = 0; // coche que está a la izquierda, para conservarlo al cambiar de tamaño
    let timer: ReturnType<typeof setTimeout>;
    const settle = () => {
      if (drag.current.down) return;
      // Aún va de camino (la animación puede hacer una pausa): se espera a que llegue, como mucho dos segundos.
      if (goal.current !== null && Math.abs(el.scrollLeft - goal.current * step()) > 2 && Date.now() - since.current < 2000) { timer = setTimeout(settle, 140); return; }
      goal.current = null;
      // Los dos límites están a más de una vuelta: un salto nunca provoca el contrario.
      const w = turn();
      if (el.scrollLeft < w * 0.4) jump(el.scrollLeft + w);
      else if (el.scrollLeft > w * 1.6) jump(el.scrollLeft - w);
      at = Math.round(el.scrollLeft / step()) % items.length;
    };
    const onScroll = () => {
      // En un empujón largo no se espera a que pare: se salta justo antes de tocar el final.
      const w = turn();
      if (el.scrollLeft <= 1) jump(el.scrollLeft + w);
      else if (el.scrollLeft >= el.scrollWidth - el.clientWidth - 1) jump(el.scrollLeft - w);
      clearTimeout(timer);
      timer = setTimeout(settle, 140);
    };
    // Solo si cambia el ancho: al cargar las fotos cambia el alto y no hay que tocar nada.
    let width = 0;
    const fit = new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; goal.current = null; jump(turn() + at * step()); } });
    fit.observe(el);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => { clearTimeout(timer); fit.disconnect(); el.removeEventListener('scroll', onScroll); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  const go = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const n = items.length;
    let to = (goal.current ?? Math.round(el.scrollLeft / step())) + dir;
    // Si el siguiente se sale de las tres copias, antes se salta una vuelta.
    if (to < 1) { jump(el.scrollLeft + turn()); to += n; }
    else if (to > 3 * n - Math.round(el.clientWidth / step()) - 1) { jump(el.scrollLeft - turn()); to -= n; }
    goal.current = to;
    since.current = Date.now();
    el.scrollTo({ left: to * step(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  };

  // Arrastrar con el ratón. Con el dedo ya lo hace el navegador.
  const move = (e: PointerEvent) => {
    const el = ref.current;
    const d = drag.current;
    if (!el || !d.down) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) { d.moved = true; el.classList.add('drag'); }
    if (!d.moved) return;
    const w = turn();
    let left = d.left - dx;
    if (left < w * 0.4) { left += w; d.left += w; } else if (left > w * 1.6) { left -= w; d.left -= w; }
    el.scrollLeft = left;
  };
  const up = () => {
    const el = ref.current;
    drag.current.down = false;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
    if (!el || !drag.current.moved) return;
    el.scrollTo({ left: Math.round(el.scrollLeft / step()) * step(), behavior: 'smooth' });
    setTimeout(() => el.classList.remove('drag'), 350);
  };
  const down = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || !ref.current) return;
    drag.current = { x: e.clientX, left: ref.current.scrollLeft, down: true, moved: false };
    goal.current = null;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <div className="ronda" role="group" aria-roledescription="carousel" aria-label={label}>
      <div className="ronda-row" ref={ref} onPointerDown={down} onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (drag.current.moved) { e.preventDefault(); e.stopPropagation(); drag.current.moved = false; } }}>
        {[0, 1, 2].map((k) => (
          <div key={k} className="ronda-set" aria-hidden={k !== 1 || undefined}>
            {items.map((c) => (
              <Link key={c.id} href={c.href} className="fe-range-car" tabIndex={k === 1 ? undefined : -1} prefetch={false}>
                <img src={c.img} alt={k === 1 ? c.name : ''} loading="lazy" decoding="async" draggable={false} />
                <strong>{c.name}</strong>
                <span>{c.sub}</span>
              </Link>
            ))}
          </div>
        ))}
      </div>
      <button type="button" className="ronda-prev" onClick={() => go(-1)} aria-label={t('Anterior')}>‹</button>
      <button type="button" className="ronda-next" onClick={() => go(1)} aria-label={t('Siguiente')}>›</button>
    </div>
  );
}
