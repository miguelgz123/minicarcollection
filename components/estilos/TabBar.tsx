'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useI18n } from '@/components/i18n';

const ICON: Record<string, string> = {
  explorar: 'M4 5h16M4 12h16M4 19h10',
  mercado: 'M4 8h16l-1.5 11h-13zM8 8V6a4 4 0 0 1 8 0v2',
  vender: 'M12 5v14M5 12h14',
  garaje: 'M3 11l9-6 9 6v8H3zM7 19v-5h10v5',
  chat: 'M4 5h16v11H9l-5 4z',
  entrar: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c1.5-4 4.5-6 8-6s6.5 2 8 6',
};

/** Tipos de <input> que no sacan el teclado en pantalla. */
const SIN_TECLADO = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'file', 'range', 'color', 'hidden']);

/** ¿Este elemento, con el foco, abre el teclado del móvil? (campos de texto, áreas, desplegables y contenteditable) */
function abreTeclado(el: Element | null): boolean {
  if (el instanceof HTMLInputElement) return !SIN_TECLADO.has(el.type) && !el.readOnly && !el.disabled;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLSelectElement) return !el.disabled;
  return el instanceof HTMLElement && el.isContentEditable;
}

/**
 * Con el teclado abierto la barra se aparta (no tapa campos ni botones de enviar): mientras un campo de texto
 * tiene el foco se marca <html data-teclado> y el CSS la oculta (solo en móvil, ver chrome.css).
 * Refuerzo con visualViewport: si el teclado se cierra sin quitar el foco (botón «atrás» de Android), la barra vuelve.
 */
function useTeclado(path: string) {
  const revisa = useRef<() => void>(() => {});
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const alto = () => (vv ? vv.height * vv.scale : window.innerHeight);
    let foco = false; // hay un campo de texto con el foco
    let visto = false; // con este foco se ha visto encoger la pantalla (el teclado estaba abierto)
    let ref = alto(); // alto de la pantalla sin teclado (el mayor visto con este ancho)
    let ancho = window.innerWidth;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const pon = (oculta: boolean) => {
      if (oculta) root.dataset.teclado = '';
      else delete root.dataset.teclado;
    };
    const suelta = () => {
      foco = false;
      visto = false;
      pon(false);
    };
    revisa.current = () => {
      if (!abreTeclado(document.activeElement)) suelta();
    };
    const entra = (e: FocusEvent) => {
      if (!abreTeclado(e.target as Element)) return;
      clearTimeout(espera);
      foco = true;
      pon(true);
    };
    // Margen para no parpadear al pasar de un campo a otro (focusout llega antes que el focusin del siguiente).
    const sale = () => {
      clearTimeout(espera);
      espera = setTimeout(revisa.current, 150);
    };
    const mide = () => {
      const h = alto();
      if (window.innerWidth !== ancho) {
        // Al girar el teléfono cambia la referencia: hasta volver a medir, manda el foco.
        ancho = window.innerWidth;
        ref = h;
        visto = false;
      }
      ref = Math.max(ref, h);
      if (!foco) return;
      const abierto = h < ref - 150; // un teclado mide bastante más que la barra de direcciones (~56 px)
      if (abierto) visto = true;
      if (visto) pon(abierto);
    };
    document.addEventListener('focusin', entra);
    document.addEventListener('focusout', sale);
    vv?.addEventListener('resize', mide);
    if (abreTeclado(document.activeElement)) {
      foco = true;
      pon(true);
    }
    return () => {
      document.removeEventListener('focusin', entra);
      document.removeEventListener('focusout', sale);
      vv?.removeEventListener('resize', mide);
      clearTimeout(espera);
      revisa.current = () => {};
      pon(false);
    };
  }, []);
  // Al cambiar de página el campo con el foco puede desaparecer sin avisar (sin focusout).
  useEffect(() => revisa.current(), [path]);
}

/** Barra inferior del móvil, como la de una app: las cinco secciones a un toque. */
export function TabBar({ logged, garage, unread }: { logged: boolean; garage: string; unread: number }) {
  const path = usePathname();
  const { t } = useI18n();
  useTeclado(path);
  // La web se puede instalar como app: el service worker solo da la página de «sin conexión».
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  const items: { k: string; href: string; label: string; on: string[] }[] = [
    { k: 'explorar', href: '/catalogo', label: 'Explorar', on: ['/catalogo', '/coche', '/novedades', '/usuarios'] },
    { k: 'mercado', href: '/mercado', label: 'Mercado', on: ['/mercado', '/anuncio'] },
    { k: 'vender', href: logged ? '/vender' : '/login?next=/vender', label: 'Vender', on: ['/vender', '/ventas'] },
    { k: 'garaje', href: garage, label: 'Garaje', on: ['/garaje', '/lista', '/listas'] },
    logged
      ? { k: 'chat', href: '/tratos', label: 'Chat', on: ['/tratos'] }
      : { k: 'entrar', href: '/login', label: 'Entrar', on: ['/login', '/registro'] },
  ];
  return (
    <nav className="tabbar" aria-label={t('Secciones')}>
      {items.map((i) => {
        const on = i.on.some((p) => path === p || path.startsWith(p + '/'));
        return (
          <Link key={i.k} href={i.href} className={on ? 'on' : undefined} aria-current={on ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[i.k]} /></svg>
            <span>{t(i.label)}</span>
            {i.k === 'chat' && unread > 0 && <b aria-label={t('{n} sin leer', { n: unread })}>{unread > 9 ? '9+' : unread}</b>}
          </Link>
        );
      })}
    </nav>
  );
}
