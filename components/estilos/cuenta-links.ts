/**
 * Enlaces del menú del usuario. Los usan el desplegable del icono de usuario (UserMenu), la barra inferior del móvil
 * y el panel de menú de los estilos de ejemplo, para que digan lo mismo en todas partes.
 */
type T = (s: string, v?: Record<string, string | number>) => string;

/** Con sesión, en el orden que pidió Miguel. «Chat» son las conversaciones en curso y «Tratos», el historial de los cerrados. */
export const userLinks = (t: T, name: string): [string, string][] => [
  [`/u/${encodeURIComponent(name)}`, t('Perfil')],
  ['/garaje', t('Garaje')],
  ['/tratos', t('Chat')],
  ['/tratos?ver=cerrados', t('Tratos')],
  ['/pedidos', t('Mis pedidos')],
  ['/ventas', t('Ventas')],
  ['/listas', t('Listas')],
  ['/cuenta', t('Cuenta')],
];

/** «Vender» salió de la barra de escritorio (Miguel, 10 dic): con sesión va arriba del todo en el menú del usuario. */
export const sellLink = (t: T): [string, string] => ['/vender', t('Vender un coche')];

/** Lo que salió del menú principal y es de la gente: va en un segundo bloque del menú del usuario. */
export const peopleLinks = (t: T, logged: boolean): [string, string][] => [
  ...(logged ? [['/siguiendo', t('Siguiendo')] as [string, string]] : []),
  ['/usuarios', t('Coleccionistas')],
  ['/planes', t('Planes y comisiones')],
];

/** Sin sesión. */
export const guestLinks = (t: T): [string, string][] => [
  ['/login', t('Entrar')],
  ['/registro', t('Crear cuenta')],
];
