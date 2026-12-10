import type { ReactNode } from 'react';

/** Cabecera común de las páginas interiores: título grande, una línea y, si hace falta, una sola acción a la derecha.
 *  `children` va debajo, a lo ancho (pestañas o un selector). `live` anuncia la línea a los lectores de pantalla cuando cambia con los filtros. */
export function PageHead({ title, line, action, live, children }: { title: ReactNode; line?: ReactNode; action?: ReactNode; live?: boolean; children?: ReactNode }) {
  return (
    <header className="pg-head">
      <div className="pg-t">
        <h1>{title}</h1>
        {line != null && line !== false && <p role={live ? 'status' : undefined}>{line}</p>}
      </div>
      {action && <div className="pg-act">{action}</div>}
      {children && <div className="pg-sub">{children}</div>}
    </header>
  );
}
