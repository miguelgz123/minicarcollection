import { cookies } from 'next/headers';

/** Estilos que visten toda la web (cabecera, pie y todas las páginas). */
export const TEMAS = ['ferrari', 'aston-martin', 'mclaren', 'bugatti', 'pagani'] as const;
export type Tema = (typeof TEMAS)[number];
/** El diseño de la web. Los demás quedan como ejemplos que se pueden probar desde /estilos. */
export const TEMA_BASE: Tema = 'ferrari';
export const TEMA_COOKIE = 'estilo';
export const isTema = (s: string | undefined | null): s is Tema => !!s && (TEMAS as readonly string[]).includes(s);

/** Ejemplo que se está probando desde /estilos, o null si se ve el diseño de la web. */
export async function pickedEstilo(): Promise<Tema | null> {
  if (process.env.NODE_ENV === 'production') return null;
  const v = (await cookies()).get(TEMA_COOKIE)?.value;
  return isTema(v) && v !== TEMA_BASE ? v : null;
}
/** Estilo con el que se pinta la página. */
export const activeEstilo = async (): Promise<Tema> => (await pickedEstilo()) ?? TEMA_BASE;
