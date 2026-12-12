// Logotipos de los fabricantes de coches en miniatura (marca del juguete, cars.maker) para la franja de la portada.
// Archivos en public/marcas/, sacados de Wikimedia Commons; autor y licencia de cada uno en public/marcas/FUENTES.md.
// El fabricante que no está aquí sale con su nombre en texto: no se dibuja ni se inventa ningún logo.
// w y h son las proporciones del archivo (para reservar el hueco); z agranda el logo cuando el archivo trae mucho margen.

export type LogoFabricante = { src: string; w: number; h: number; z?: number };

export const LOGOS_FABRICANTE: Record<string, LogoFabricante> = {
  'hot-wheels': { src: '/marcas/hot-wheels.svg', w: 100, h: 34 },
  matchbox: { src: '/marcas/matchbox.svg', w: 1208, h: 305 },
  tomica: { src: '/marcas/tomica.png', w: 1156, h: 229 },
  'mini-gt': { src: '/marcas/mini-gt.svg', w: 144, h: 69 },
  bburago: { src: '/marcas/bburago.svg', w: 180, h: 91 },
  greenlight: { src: '/marcas/greenlight.png', w: 500, h: 100 },
  'inno-models': { src: '/marcas/inno-models.png', w: 315, h: 104 },
  majorette: { src: '/marcas/majorette.png', w: 589, h: 350, z: 1.55 },
  'johnny-lightning': { src: '/marcas/johnny-lightning.png', w: 272, h: 182 },
};

export const logoFabricante = (slug: string): LogoFabricante | null => LOGOS_FABRICANTE[slug] ?? null;
