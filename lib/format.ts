const EUR = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always' } as Intl.NumberFormatOptions);
const NUM = new Intl.NumberFormat('es-ES', { useGrouping: 'always' } as Intl.NumberFormatOptions);
export const eur = (n: number | null | undefined) => (n == null ? '—' : EUR.format(n));
export const num = (n: number) => NUM.format(n);
export const pct = (n: number) => `${n > 0 ? '+' : ''}${n.toFixed(1).replace('.', ',')} %`;
export const carUrl = (id: string) => `/coche/${encodeURIComponent(id)}`;
export function dateEs(s: string | null) {
  if (!s) return '';
  const d = new Date(s.replace(' ', 'T') + 'Z');
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
}
export const CONDITIONS = ['Nuevo', 'Como nuevo', 'Buen estado', 'Con uso', 'Para restaurar'];
export const PACKAGINGS = ['Suelto', 'Blíster'];
export const KIND_LABEL: Record<string, string> = { car: 'Coches 1:64', monster: 'Monster trucks', other: 'Otros productos' };
export const TIER_LABEL: Record<string, string> = {
  sth: 'Super Treasure Hunt',
  th: 'Treasure Hunt',
  rlc: 'Red Line Club',
  convention: 'Exclusivo',
  redline: 'Redline',
  premium: 'Premium',
  vintage: 'Vintage',
  mainline: 'Mainline',
};
