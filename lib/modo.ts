import { cookies } from 'next/headers';

/** Modo de luz elegido a mano. Sin elección, la web sigue al sistema del visitante. */
export const MODO_COOKIE = 'modo';
export type Modo = 'dia' | 'noche';

export async function pickedModo(): Promise<Modo | null> {
  const v = (await cookies()).get(MODO_COOKIE)?.value;
  return v === 'dia' || v === 'noche' ? v : null;
}
/** Se ejecuta antes de pintar: sin elección guardada, aplica el modo noche si el sistema está en oscuro. */
export const MODO_AUTO = `try{if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.classList.add('noche')}catch(e){}`;
