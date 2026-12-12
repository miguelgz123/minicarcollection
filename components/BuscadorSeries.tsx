'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useI18n } from '@/components/i18n';
import { IcoSearch } from '@/components/estilos/iconos';
import '@/app/novedades/series.css';

/** Minúsculas y sin acentos, para comparar «Pokémon» con «pokemon». */
const plano = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

type Item = { name: string; card: React.ReactNode };

/**
 * Sección «Series de {año}» con un buscador que se despliega al pulsar la lupa. Las tarjetas las pinta el servidor
 * (llegan ya hechas en `items`); aquí solo se decide cuáles se ven. Escape o la × cierran el campo y lo vacían.
 */
export function BuscadorSeries({ eyebrow, title, items }: { eyebrow: string; title: string; items: Item[] }) {
  const { t, tn } = useI18n();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const campoId = useId();
  const input = useRef<HTMLInputElement>(null);
  const lupa = useRef<HTMLButtonElement>(null);

  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  const shown = useMemo(() => {
    const k = plano(q);
    return k ? items.filter((i) => plano(i.name).includes(k)) : items;
  }, [items, q]);

  const cerrar = (volverALupa: boolean) => {
    setOpen(false);
    setQ('');
    if (volverALupa) lupa.current?.focus();
  };

  const buscando = plano(q) !== '';
  const mensaje = !open ? '' : shown.length === 0 ? t('Ninguna serie coincide con «{q}»', { q: q.trim() }) : tn(shown.length, '{n} serie', '{n} series');

  return (
    <section className="ser-sec">
      <header className={`sec-head ser-head${open ? ' ser-open' : ''}`}>
        <div className="ser-tit"><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div>
        <div className="ser-campo" id={campoId} role="search">
          <input
            ref={input}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); cerrar(true); } }}
            aria-label={t('Buscar entre las series por nombre')}
            placeholder={t('Nombre de la serie')}
            autoComplete="off"
            spellCheck={false}
            tabIndex={open ? 0 : -1}
          />
          <button type="button" className="ser-x" onClick={() => cerrar(true)} aria-label={t('Cerrar y limpiar la búsqueda')} tabIndex={open ? 0 : -1}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <button
          ref={lupa}
          type="button"
          className="ser-lupa"
          aria-expanded={open}
          aria-controls={campoId}
          aria-label={t('Buscar series')}
          title={t('Buscar series')}
          onClick={() => (open ? cerrar(false) : setOpen(true))}
        >
          <IcoSearch className="ser-ico" />
        </button>
      </header>
      <p className="muted small ser-res" role="status" aria-live="polite">{mensaje}</p>
      {(!buscando || shown.length > 0) && <div className="series-grid">{shown.map((i) => <div key={i.name} className="ser-it">{i.card}</div>)}</div>}
    </section>
  );
}
