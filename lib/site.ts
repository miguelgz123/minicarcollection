// Identidad del sitio en un solo lugar: cambiar el nombre aquí lo cambia en toda la web.
// Nombre definitivo (decisión de Miguel, 2026-12-09): «Mini Car Collection». No se traduce.
// shortName es para donde no cabe el nombre entero (icono del móvil, manifiesto de la PWA, cartón del blíster).
export const SITE = {
  name: 'Mini Car Collection',
  shortName: 'MiniCar',
  tagline: 'El garaje del coleccionista de coches a escala',
  description:
    'Catálogo de coches en miniatura (Hot Wheels, Matchbox, Tomica, Mini GT y más marcas), tu colección ordenada en un garaje digital y compraventa entre coleccionistas.',
};

// Coches de portada: deportivos elegidos a mano por la calidad de su foto. Rota uno por día.
// Cada uno tiene su recorte ya hecho en public/hero/ (se generan desde /dev/hero y /dev/save-hero).
/** Los tres blísteres de la cabecera, con los dos colores de su cartón. Necesitan su recorte en public/hero/ y la versión ligera (760 px) en public/hero/s/. */
export const TRIO: { id: string; tone: [string, string] }[] = [
  { id: 'ferrari-f50-2025-jbk56-rosso-barchetta', tone: ['#f04a2a', '#8c1208'] },
  { id: '21-pagani-huayra-r-2024-hwf21-spectraflame-indigo-blue', tone: ['#2f8fe0', '#0d2f78'] },
  { id: 'lamborghini-huracan-lp-610-4-2021-grj74-verde-ithaca', tone: ['#59b837', '#0f5a2c'] },
];
export const HERO_CARS: string[] = [
  'lamborghini-countach-lp-5000-qv-2023-hkc47-giallo-sole',
  'porsche-911-gt3-2023-hkc44-shark-blue',
  'mclaren-720s-2023-hkc43-ventura-orange',
  'ferrari-f50-2025-jbk56-rosso-barchetta',
  '21-pagani-huayra-r-2024-hwf21-spectraflame-indigo-blue',
  'lamborghini-huracan-lp-610-4-2021-grj74-verde-ithaca',
  'porsche-carrera-gt-2025-jbk91-fayence-yellow',
  'mclaren-senna-2025-jbl92-mira-orange',
  'nissan-skyline-gt-r-bnr34-2023-hnt21-silver',
  'lamborghini-aventador-lp-700-4-2022-hff32-metalflake-grigio-telesto',
  '2021-toyota-gr-supra-2024-hrx54-yellow',
];
