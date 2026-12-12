'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useI18n } from '@/components/i18n';

type Hit = { casting: string; maker: string | null; fab: string | null; n: number; miny: number | null; maxy: number | null; image_url: string | null; color: string | null; offers: number };
/** El modelo dentro de SU marca: dos modelos con el mismo nombre y distinta marca no se mezclan. */
const modelUrl = (m: Pick<Hit, 'casting' | 'fab'>) => `/descubrir?casting=${encodeURIComponent(m.casting)}${m.fab ? `&fab=${encodeURIComponent(m.fab)}` : ''}`;
const allUrl = (q: string) => `/descubrir?q=${encodeURIComponent(q)}`;

/**
 * Buscador de la cabecera (Miguel, 10 dic): en la barra solo se ve la lupa; al pulsarla (o con «/» o Ctrl/⌘+K) el campo
 * aparece DENTRO de la barra, a la derecha de la lupa, creciendo hacia la derecha. Sin panel ni capa: las sugerencias salen
 * en una lista compacta pegada bajo el campo, solo si hay resultados. Intro lleva a los resultados del catálogo.
 * Esc, o un clic fuera con el campo vacío, lo cierra y devuelve el foco a la lupa.
 */
export function Buscador({ className, children }: { className?: string; children: React.ReactNode }) {
  const { t, tn } = useI18n();
  const id = useId();
  const listId = `${id}-lista`;
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ q: string; total: number; models: Hit[] } | null>(null);
  const [sel, setSel] = useState(-1);
  // La lista se esconde al salir del buscador con texto escrito y vuelve al entrar otra vez en el campo.
  const [list, setList] = useState(true);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const lupa = useRef<HTMLButtonElement>(null);
  const path = usePathname();
  const router = useRouter();

  const close = (focusLupa: boolean) => {
    setOpen(false); setQ(''); setRes(null); setSel(-1);
    if (focusLupa) lupa.current?.focus();
  };
  const openBox = () => { setOpen(true); setList(true); setTimeout(() => { input.current?.focus(); input.current?.select(); }, 0); };

  useEffect(() => { setOpen(false); setQ(''); }, [path]);
  // «/» o Ctrl/⌘+K abren el buscador desde cualquier página.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
      if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); openBox(); }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  // Clic fuera: con el campo vacío se cierra; con texto solo se esconde la lista.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (box.current?.contains(e.target as Node)) return;
      if (input.current?.value.trim()) { setList(false); return; }
      const target = e.target as HTMLElement | null;
      // Si el clic cae en algo que toma el foco (un enlace, otro campo), el foco se queda allí.
      // El foco se devuelve después del clic: el propio clic lo quitaría al caer en una zona sin foco.
      close(false);
      if (!target?.closest('a, button, input, select, textarea, [tabindex]')) setTimeout(() => lupa.current?.focus(), 0);
    };
    document.addEventListener('pointerdown', down);
    return () => document.removeEventListener('pointerdown', down);
  }, [open]);
  // Sugerencias con una pequeña espera para no pedir en cada tecla.
  useEffect(() => {
    const term = q.trim();
    setSel(-1);
    if (term.length < 2) { setRes(null); return; }
    const ctl = new AbortController();
    const tid = setTimeout(() => {
      fetch(`/buscar?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) setRes(d); })
        .catch(() => {});
    }, 160);
    return () => { clearTimeout(tid); ctl.abort(); };
  }, [q]);

  const term = q.trim();
  const hits = open && res && res.q === term && term.length >= 2 ? res.models : [];
  // Última fila: todos los resultados, si hay más de los que caben en la lista.
  const more = hits.length > 0 && res!.total > hits.length;
  const rows = hits.length + (more ? 1 : 0);
  const shown = list && rows > 0;
  const go = (href: string) => { close(false); router.push(href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'ArrowDown' && rows) { e.preventDefault(); setList(true); setSel((s) => Math.min(rows - 1, s + 1)); }
    else if (e.key === 'ArrowUp' && rows) { e.preventDefault(); setSel((s) => Math.max(-1, s - 1)); }
  };
  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (shown && sel >= 0 && hits[sel]) go(modelUrl(hits[sel]));
    else go(term ? allUrl(term) : '/descubrir');
  };

  return (
    <div ref={box} className={`fe-busca${open ? ' open' : ''}`}>
      <button ref={lupa} type="button" className={className} aria-expanded={open} aria-controls={`${id}-form`} aria-label={t('Buscar')} title={t('Buscar')}
        aria-keyshortcuts="/ Control+K Meta+K" onClick={() => (!open ? openBox() : term ? submit() : close(true))}>{children}</button>
      <form id={`${id}-form`} className="fe-busca-form" role="search" onSubmit={submit} inert={!open}>
        <input ref={input} type="search" value={q} onChange={(e) => { setQ(e.target.value); setList(true); }} onKeyDown={onKey} onFocus={() => setList(true)}
          autoComplete="off" spellCheck={false} enterKeyHint="search" placeholder={t('Modelo o marca…')} aria-label={t('Buscar en el catálogo')}
          role="combobox" aria-autocomplete="list" aria-expanded={shown} aria-controls={listId} aria-activedescendant={shown && sel >= 0 ? `${id}-${sel}` : undefined} />
        <ul id={listId} className="fe-busca-list" role="listbox" aria-label={t('Sugerencias')} hidden={!shown}>
          {hits.map((m, i) => (
            <li key={`${m.maker}|${m.casting}`} id={`${id}-${i}`} role="option" aria-selected={i === sel} className={i === sel ? 'on' : undefined}
              onMouseEnter={() => setSel(i)} onPointerDown={(e) => e.preventDefault()} onClick={() => go(modelUrl(m))}>
              <strong>{m.casting}</strong>
              <span>{m.maker ? `${m.maker} · ` : ''}{tn(m.n, '{n} versión', '{n} versiones')}{m.miny ? ` · ${m.miny === m.maxy ? m.miny : `${m.miny}–${m.maxy}`}` : ''}</span>
            </li>
          ))}
          {more && (
            <li id={`${id}-${hits.length}`} role="option" aria-selected={sel === hits.length} className={`fe-busca-all${sel === hits.length ? ' on' : ''}`}
              onMouseEnter={() => setSel(hits.length)} onPointerDown={(e) => e.preventDefault()} onClick={() => go(allUrl(term))}>
              {tn(res!.total, 'Ver el modelo que coincide →', 'Ver los {n} modelos que coinciden →')}
            </li>
          )}
        </ul>
        <p className="fe-sr" role="status">{open && res && res.q === term && term.length >= 2 && res.total === 0 ? t('Ningún modelo se llama así. Pulsa Intro para buscar en todo el catálogo.') : ''}</p>
      </form>
    </div>
  );
}
