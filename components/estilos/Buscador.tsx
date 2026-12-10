'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CarImage } from '@/components/CarImage';
import { useI18n } from '@/components/i18n';

type Hit = { casting: string; maker: string | null; fab: string | null; n: number; miny: number | null; maxy: number | null; image_url: string | null; color: string | null; offers: number };
/** El modelo dentro de SU marca: dos modelos con el mismo nombre y distinta marca no se mezclan. */
const modelUrl = (m: Pick<Hit, 'casting' | 'fab'>) => `/descubrir?casting=${encodeURIComponent(m.casting)}${m.fab ? `&fab=${encodeURIComponent(m.fab)}` : ''}`;
const allUrl = (q: string) => `/descubrir?q=${encodeURIComponent(q)}`;

/** Buscador de la cabecera: se abre bajo la barra, sugiere modelos mientras escribes y se maneja con el teclado. */
export function Buscador({ className, children }: { className?: string; children: React.ReactNode }) {
  const { t, tn } = useI18n();
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [q, setQ] = useState('');
  const [res, setRes] = useState<{ q: string; total: number; models: Hit[] } | null>(null);
  const [sel, setSel] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLElement | null>(null);
  const path = usePathname();
  const router = useRouter();

  useEffect(() => setReady(true), []);
  useEffect(() => setOpen(false), [path]);
  // «/» o Ctrl/⌘+K abren el buscador desde cualquier página.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
      if ((e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); setOpen(true); }
      else if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    if (!open) {
      setQ('');
      // A11: al cerrar, el foco vuelve a donde estaba (el botón de buscar u otro elemento si se abrió con «/»).
      const b = back.current; back.current = null;
      if (b && b.isConnected && (!document.activeElement || document.activeElement === document.body || panel.current?.contains(document.activeElement))) b.focus();
      return;
    }
    back.current = document.activeElement instanceof HTMLElement && !panel.current?.contains(document.activeElement) ? document.activeElement : null;
    // El panel aparece con una transición: hasta que no es visible no admite el foco.
    const id = setTimeout(() => { input.current?.focus(); input.current?.select(); }, 60);
    // A11: Tab y Mayús+Tab no salen del buscador mientras está abierto.
    const trap = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || !panel.current) return;
      const els = [...panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled])')].filter((el) => el.offsetParent !== null);
      if (!els.length) return;
      const first = els[0], last = els[els.length - 1], cur = document.activeElement;
      if (e.shiftKey && (cur === first || !panel.current.contains(cur))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (cur === last || !panel.current.contains(cur))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', trap);
    return () => { clearTimeout(id); document.removeEventListener('keydown', trap); };
  }, [open]);
  // Sugerencias con una pequeña espera para no pedir en cada tecla.
  useEffect(() => {
    const term = q.trim();
    setSel(-1);
    if (term.length < 2) { setRes(null); return; }
    const ctl = new AbortController();
    const id = setTimeout(() => {
      fetch(`/buscar?q=${encodeURIComponent(term)}`, { signal: ctl.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d) setRes(d); })
        .catch(() => {});
    }, 160);
    return () => { clearTimeout(id); ctl.abort(); };
  }, [q]);

  const term = q.trim();
  const hits = res && term.length >= 2 ? res.models : [];
  const go = (href: string) => { setOpen(false); router.push(href); };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(hits.length - 1, s + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(-1, s - 1)); }
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sel >= 0 && hits[sel]) go(modelUrl(hits[sel]));
    else go(term ? allUrl(term) : '/descubrir');
  };

  return (
    <>
      <button type="button" className={className} aria-expanded={open} aria-haspopup="dialog" aria-label={t('Buscar')} onClick={() => setOpen(true)}>{children}</button>
      {ready && createPortal(
        <div ref={panel} className={`estilo e-find${open ? ' open' : ''}`} role="dialog" aria-modal="true" aria-label={t('Buscar en el catálogo')} inert={!open}
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <div className="e-find-box">
            <form onSubmit={submit} role="search">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M20 20l-4-4" /></svg>
              <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} autoComplete="off" spellCheck={false}
                placeholder={t('Busca un modelo o una marca: Skyline, 911, Matchbox…')} aria-label={t('Buscar en el catálogo')}
                role="combobox" aria-autocomplete="list" aria-expanded={hits.length > 0} aria-controls="e-find-list" aria-activedescendant={sel >= 0 ? `e-find-${sel}` : undefined} />
              <button type="button" className="e-find-x" onClick={() => setOpen(false)}>{t('Cerrar')}</button>
            </form>
            <div id="e-find-list" role="listbox" aria-label={t('Sugerencias')}>
              {hits.map((m, i) => (
                <Link key={`${m.maker}|${m.casting}`} id={`e-find-${i}`} role="option" aria-selected={i === sel} href={modelUrl(m)} className={`e-find-hit${i === sel ? ' on' : ''}`} onMouseEnter={() => setSel(i)}>
                  <span className="e-find-img"><CarImage src={m.image_url} alt="" color={m.color} width={160} eager /></span>
                  <strong>{m.casting}</strong>
                  <span>
                    {m.maker ? `${m.maker} · ` : ''}{tn(m.n, '{n} versión', '{n} versiones')}
                    {m.miny ? ` · ${m.miny === m.maxy ? m.miny : `${m.miny}–${m.maxy}`}` : ''}
                    {m.offers > 0 ? ` · ${tn(m.offers, '{n} a la venta', '{n} a la venta')}` : ''}
                  </span>
                </Link>
              ))}
            </div>
            <p className="e-find-foot" role="status">
              {term.length < 2 ? (
                <>{t('Escribe al menos dos letras.')} <kbd>/</kbd> {t('abre el buscador desde cualquier página.')}</>
              ) : res && res.q === term && res.total === 0 ? (
                t('Ningún modelo se llama así. Pulsa Intro para buscar en todo el catálogo.')
              ) : res && res.total > hits.length ? (
                <Link href={allUrl(term)}>{tn(res.total, 'Ver el modelo que coincide →', 'Ver los {n} modelos que coinciden →')}</Link>
              ) : null}
            </p>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
