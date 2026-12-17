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
/**
 * Los tres blísteres de la cabecera (Miguel, 16 dic): fotos reales de la Hot Wheels Wiki, enlazadas y no guardadas, de
 * frente y con el cartón entero. `path` es la silueta del cartón, para quitar el fondo, en una caja de 542 × `h`: está
 * trazada sobre esa foto concreta, así que si se cambia la foto hay que volver a trazarla. Igual `car`
 * (contorno del coche) y `bub` (caja del plástico: x, y, ancho, alto), que son lo que sale en relieve. Autor: Admiral747.
 */
export const TRIO: { id: string; ref: string; photo: string; h: number; path: string; car: string; bub: [number, number, number, number] }[] = [
  {
    ref: 'HYW59', id: 'ferrari-f40-competizione-2025-hyw59-rosso-corsa', h: 835.6, bub: [28, 635, 494, 170],
    car: 'M92 684Q92 677 99 677L126 679Q132 680 134 688L139 709L160 708Q190 696 218 691Q260 686 300 690Q325 698 346 713L372 717Q410 720 440 728Q475 742 490 760Q499 772 499 791L444 793Q434 786 432 793Q422 800 408 799Q390 798 381 787L212 786Q200 799 176 800Q156 799 147 784L96 783Q91 782 92 776Z',
    photo: 'https://static.wikia.nocookie.net/hotwheels/images/f/f1/Mainline_2025_Ferrari_F40_Competizione_Red_Malaysia_HYW59.jpg/revision/latest/scale-to-width-down/760',
    path: 'M0 93Q20 79 30 61L56 18Q65 3 77 2L364 2Q376 3 376 14L376 68Q375 79 364 79L294 79Q284 79 284 68L284 60Q282 44 265 44Q248 45 248 62L248 98Q249 112 264 113L455 113Q466 112 474 100Q483 85 496 85L528 86Q540 87 542 98L542 815Q540 834 522 835L20 835Q2 834 0 815Z',
  },
  {
    ref: 'JBY31', id: 'nissan-skyline-gt-r-bnr34-2025-jby31-silver', h: 822.3, bub: [54, 568, 446, 222],
    car: 'M74 664Q75 659 82 660L117 661Q122 663 120 671L119 684L150 685Q178 668 200 659Q245 654 290 661Q320 672 346 692L440 699Q478 704 489 716Q498 735 498 765Q494 772 470 772L438 771Q426 782 404 782Q384 781 372 771L182 771Q170 782 148 782Q128 780 117 767L76 760Q70 756 71 745L70 712Q71 694 78 685Z',
    photo: 'https://static.wikia.nocookie.net/hotwheels/images/c/c0/Silver_Series_2025_Fast_%26_Furious_Brian_O%27Conner_Nissan_Skyline_GT-R_%28BNR34%29_Silver_Thailand_JBY31.jpg/revision/latest/scale-to-width-down/760',
    path: 'M0 22Q2 2 20 1L366 1Q378 2 378 13L378 55Q377 66 366 66L296 66Q286 66 286 56Q284 44 270 44Q256 45 256 60L256 92Q257 105 270 105L396 105Q409 104 409 92L409 14Q410 2 422 1L522 1Q540 2 542 20L542 802Q540 821 522 822L20 822Q2 821 0 802Z',
  },
  {
    ref: 'JCP14', id: '1997-toyota-supra-2025-jcp14-spectraflame-british-racing-green', h: 838.7, bub: [50, 564, 442, 229],
    car: 'M84 662Q88 655 94 663Q104 675 120 677Q165 668 208 651Q238 647 268 651Q292 657 322 686Q370 652 426 626Q437 624 437 632Q434 642 400 660L352 679Q400 680 440 700Q462 706 467 716L466 754Q455 760 424 757Q412 775 388 775Q366 774 354 757L198 757Q182 773 155 773Q132 772 120 754L88 750Q78 744 79 720Q79 700 88 685Z',
    photo: 'https://static.wikia.nocookie.net/hotwheels/images/6/66/RLC_2025_1997_Toyota_Supra_China_JCP14.jpg/revision/latest/scale-to-width-down/760',
    path: 'M0 92Q14 62 24 46L47 14Q51 9 54 14Q66 33 88 46Q110 54 138 53C206 47 262 10 400 1.5Q500 2 542 38L542 812Q538 838 512 839L30 839Q4 838 0 812Z',
  },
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
