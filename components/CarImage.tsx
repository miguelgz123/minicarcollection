'use client';

import { useEffect, useRef, useState } from 'react';
import { fitsBlister } from '@/lib/blister.mjs';
import { cutoutOf } from './cutout';
import { useI18n } from './i18n';

const COLORS: [RegExp, string][] = [
  [/gold|oro/i, '#c9a227'], [/orange|papaya|naranja/i, '#f2731d'], [/red|rojo|plum/i, '#c9302c'],
  [/pink|rosa|magenta/i, '#e2569c'], [/purple|violet/i, '#7b4bb8'], [/aqua|teal|turquoise/i, '#1fa3a3'],
  [/blue|azul/i, '#2463c9'], [/green|lime|verde/i, '#3f9b46'], [/yellow|amarillo/i, '#e8c41c'],
  [/black|negro/i, '#26282c'], [/white|pearl|blanco/i, '#e9e9e4'], [/silver|chrome|gray|grey|zamac/i, '#9aa1a8'],
  [/brown|tan|copper|bronze/i, '#8a5a34'],
];
function tint(color?: string | null) {
  if (color) for (const [re, hex] of COLORS) if (re.test(color)) return hex;
  return '#8d949c';
}

/** Miniatura de las imágenes de wiki (Fandom) para no descargar el original. */
function sized(url: string, w: number) {
  if (url.includes('static.wikia.nocookie.net') && url.includes('/revision/latest') && !url.includes('scale-to-width')) {
    return url.replace('/revision/latest', `/revision/latest/scale-to-width-down/${w}`);
  }
  return url;
}
/** Las fotos propias (/foto/…) ya llegan recortadas y sin fondo. */
const isOwn = (url: string) => url.startsWith('/foto/');
/** Foto vertical (un blíster en su cartón): se enseña entera, sin recortar ni quitarle el fondo. */
const esVertical = (el: HTMLImageElement) => el.naturalHeight > el.naturalWidth * 1.1;

/**
 * `vertical`: la foto es de un blíster (o se sabe que es vertical): no se le quita el fondo y lleva la clase `vert`
 * para que las tarjetas la enseñen entera (object-fit: contain) en vez de recortarla. Sin el dato, se mira al cargar.
 */
export function CarImage({ src, alternatives, contourHeight, alt, color, width = 420, eager, vertical }: { src?: string | null; alternatives?:string[];contourHeight?:number;alt: string; color?: string | null; width?: number; eager?: boolean; vertical?: boolean }) {
  const [broken,setBroken]=useState<{src:string|null|undefined;index:number}>();
  const attempt=broken?.src===src?broken?.index??0:0;
  const current=attempt?alternatives?.[attempt-1]:src && sized(src,width);
  const [loaded, setLoaded] = useState(false);
  const [vert, setVert] = useState(!!vertical);
  const [cut, setCut] = useState<string | null>(null);
  const ref = useRef<HTMLImageElement>(null);
  const { t } = useI18n();

  // Si la imagen falló antes de hidratar, onError ya no se dispara: se comprueba al montar.
  useEffect(() => {
    const el = ref.current;
    setVert(!!vertical);
    if (el && el.complete) {
      if (el.naturalWidth === 0 || (contourHeight && !fitsBlister(el.naturalWidth,el.naturalHeight,contourHeight))) setBroken({src,index:attempt+1});
      else { setLoaded(true); if (esVertical(el)) setVert(true); }
    }
  }, [src, vertical, attempt, contourHeight]);

  // Cuando la foto entra en pantalla se le quita el fondo (o se recupera el recorte ya guardado). A las verticales
  // (blíster) no: el recorte se comería el cartón. Por eso se espera a saber sus medidas.
  useEffect(() => {
    setCut(null);
    const el = ref.current;
    if (!src || !el || isOwn(src) || vert || !loaded || typeof IntersectionObserver === 'undefined') return;
    let alive = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        cutoutOf(src, sized(src, 640)).then((url) => { if (alive && url) setCut(url); });
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => { alive = false; io.disconnect(); };
  }, [src, vert, loaded]);

  if (!src || !current) {
    if (alternatives?.length) return <span className="muted small">{t('Foto no disponible')}</span>;
    const c = tint(color);
    return (
      <svg className="car-ph" viewBox="0 0 240 120" {...(alt ? { role: 'img', 'aria-label': t('{name} (sin foto)', { name: alt }) } : { 'aria-hidden': true })}>
        <ellipse cx="120" cy="98" rx="96" ry="6" fill="#000" opacity=".12" />
        <path
          d="M22 82c-6 0-9-4-9-10 0-9 5-14 16-16l34-6c12-14 24-21 46-21h28c20 0 33 7 47 21l24 5c12 3 19 9 19 18 0 6-3 9-9 9z"
          fill={c}
        />
        <path d="M72 50c9-9 19-13 36-13h9v13zm53-13h14c14 0 23 4 33 13h-47z" fill="#1c2733" opacity=".8" />
        <circle cx="66" cy="84" r="16" fill="#17191c" />
        <circle cx="66" cy="84" r="7" fill="#c9ccd1" />
        <circle cx="176" cy="84" r="16" fill="#17191c" />
        <circle cx="176" cy="84" r="7" fill="#c9ccd1" />
      </svg>
    );
  }
  const clean = !!cut || (isOwn(src) && !src.startsWith('/foto/portada/'));
  return (
    <>
      {!loaded && <span className="img-wait" aria-hidden="true" />}
      <img
        key={current}
        ref={ref}
        src={cut ?? current}
        alt={alt}
        className={clean ? 'cut' : vert ? 'vert' : undefined}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          if (contourHeight && !fitsBlister(e.currentTarget.naturalWidth,e.currentTarget.naturalHeight,contourHeight)) {
            setBroken({src,index:attempt+1});
            return;
          }
          setLoaded(true);
          if (!cut && esVertical(e.currentTarget)) setVert(true);
        }}
        onError={() => (cut ? setCut(null) : setBroken({src,index:attempt+1}))}
      />
    </>
  );
}
