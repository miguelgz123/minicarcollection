import { lineaMini } from '@/lib/mercado-valores.mjs';

/** Minigráfico (sparkline) de las ventas de un modelo: solo la forma, sin ejes. Con menos de 2 ventas no pinta nada.
 *  Decorativo: las cifras ya están escritas al lado y la tabla completa está en el historial. */
export function Minigrafico({ puntos }: { puntos: { t: number; precio: number }[] }) {
  const linea = lineaMini(puntos, 100, 28);
  if (!linea) return null;
  return (
    <svg className="mv-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <polyline points={linea} fill="none" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
