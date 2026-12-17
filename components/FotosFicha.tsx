'use client';

// Fotos de la ficha de un coche: la principal (en su blíster si hay una buena) y, si también hay una fuera del blíster,
// dos pestañas para cambiar entre ellas. Datos: fotosFicha() de lib/fotos.mjs (tabla car_photos). Cada foto lleva su
// crédito (autor y página del archivo en la wiki), porque las fotos de las wikis son de quien las subió.
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { CarImage } from './CarImage';
import { useI18n } from './i18n';

export type FotoFichaVista = {
  url: string;
  alternatives?: string[];
  contourHeight?: number;
  kind: 'blister' | 'suelto' | 'otro';
  page_url: string | null;
  author: string | null;
  licence: string | null;
  width: number | null;
  height: number | null;
  /** Nombre de la wiki («Hot Wheels Wiki»), ya resuelto en el servidor. */
  wiki: string | null;
};

const ETIQUETA = { blister: 'En su blíster', suelto: 'Fuera' } as const;

/**
 * @param stageClass clase del escenario (`fc-stage detail-img` en la web, la del móvil en /m)
 * @param children lo que va encima de la foto dentro del escenario (año, distintivo)
 */
export function FotosFicha({ fotos, alt, color, width, eager, stageClass, children }: {
  fotos: FotoFichaVista[]; alt: string; color?: string | null; width: number; eager?: boolean; stageClass: string; children?: ReactNode;
}) {
  const { t } = useI18n();
  const [i, setI] = useState(0);
  const base = useId();
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  // Pestañas solo si hay las dos: una en su blíster y una fuera.
  const conPestanas = fotos.length === 2 && fotos.some((f) => f.kind === 'blister') && fotos.some((f) => f.kind === 'suelto');
  const f = fotos[Math.min(i, Math.max(fotos.length - 1, 0))];
  const vertical = !!f && (f.kind === 'blister' || (!!f.width && !!f.height && f.height > f.width * 1.1));
  const altDe = (x: FotoFichaVista | undefined) =>
    !x ? alt : x.kind === 'blister' ? t('{name}, en su blíster', { name: alt }) : x.kind === 'suelto' ? t('{name}, fuera del blíster', { name: alt }) : alt;

  const tecla = (e: KeyboardEvent<HTMLButtonElement>) => {
    const n = fotos.length;
    let j = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + n) % n;
    else if (e.key === 'Home') j = 0;
    else if (e.key === 'End') j = n - 1;
    if (j < 0) return;
    e.preventDefault();
    setI(j);
    tabs.current[j]?.focus();
  };

  return (
    <>
      <div
        className={stageClass + (vertical ? ' ff-vert' : '')}
        {...(conPestanas ? { role: 'tabpanel', id: `${base}-p`, 'aria-labelledby': `${base}-t${i}` } : {})}
      >
        {children}
        <CarImage key={f?.url ?? 'nada'} src={f?.url} alternatives={f?.alternatives} contourHeight={f?.contourHeight} alt={altDe(f)} color={color} width={width} eager={eager} vertical={vertical} />
      </div>
      {(conPestanas || (f && f.page_url)) && (
        <div className="ff-bar">
          {conPestanas && (
            <div className="ff-tabs" role="tablist" aria-label={t('Fotos de {name}', { name: alt })}>
              {fotos.map((x, j) => (
                <button
                  key={x.url}
                  ref={(el) => { tabs.current[j] = el; }}
                  type="button"
                  role="tab"
                  id={`${base}-t${j}`}
                  aria-selected={i === j}
                  aria-controls={`${base}-p`}
                  tabIndex={i === j ? 0 : -1}
                  onClick={() => setI(j)}
                  onKeyDown={tecla}
                >
                  {t(ETIQUETA[x.kind as 'blister' | 'suelto'])}
                </button>
              ))}
            </div>
          )}
          {f && f.page_url && (
            <p className="ff-credit small muted">
              {t('Foto:')} <a href={f.page_url} target="_blank" rel="noreferrer">{[f.author, f.wiki].filter(Boolean).join(' · ') || t('la fuente')}</a>
              {f.licence ? t(', licencia {licence}.', { licence: f.licence }) : ''}
            </p>
          )}
        </div>
      )}
    </>
  );
}
