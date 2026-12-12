import {
  Alegreya_Sans, Archivo, Barlow_Condensed, Barlow_Semi_Condensed, Bricolage_Grotesque, Hanken_Grotesk, Instrument_Sans, Istok_Web, JetBrains_Mono, Lato, Lexend, Lexend_Exa,
} from 'next/font/google';

// Tipografías libres elegidas por parecido con la corporativa de cada marca (que no se puede usar).
// next/font las descarga al compilar y las sirve desde la propia web: el navegador no pide nada a Google.
// Archivo (SIL Open Font License), variable en peso (100–900) y ancho (62–125): koenigsegg y los nombres en texto de la
// franja de fabricantes de la portada.
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--f-archivo', display: 'swap' });
// Titular de la portada del tema ferrari y cifras de sus subtítulos (Miguel, 11 dic: «más elegante pero juvenil»; descartó
// Cormorant por clásica y Archivo en mayúsculas). Bricolage Grotesque (SIL OFL 1.1), variable en peso (200–800) y tamaño
// óptico (12–96), que afina el dibujo a tamaño grande.
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], axes: ['opsz'], variable: '--f-titular', display: 'swap' });
const barlowSemi = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['300', '400', '500', '600'], style: ['normal', 'italic'], variable: '--f-barlow-semi', display: 'swap' });
const alegreya = Alegreya_Sans({ subsets: ['latin'], weight: ['400', '500'], variable: '--f-alegreya', display: 'swap' });
const lato = Lato({ subsets: ['latin'], weight: ['300', '400', '700'], variable: '--f-lato', display: 'swap' });
const lexendExa = Lexend_Exa({ subsets: ['latin'], variable: '--f-lexend-exa', display: 'swap' });
const lexend = Lexend({ subsets: ['latin'], variable: '--f-lexend', display: 'swap' });
const barlowCond = Barlow_Condensed({ subsets: ['latin'], weight: ['400', '500'], variable: '--f-barlow-cond', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--f-jb-mono', display: 'swap' });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--f-hanken', display: 'swap' });
// Diseño de la web: una sola grotesca sobria, con los titulares en peso medio y apretados.
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--f-instrument', display: 'swap' });
const istok = Istok_Web({ subsets: ['latin'], weight: ['400', '700'], style: ['normal', 'italic'], variable: '--f-istok', display: 'swap' });

export const FONT_VARS: Record<string, string> = {
  ferrari: `${instrument.variable} ${archivo.variable} ${bricolage.variable}`,
  porsche: barlowSemi.variable,
  'aston-martin': `${alegreya.variable} ${lato.variable}`,
  mclaren: `${lexendExa.variable} ${lexend.variable}`,
  bugatti: `${barlowCond.variable} ${mono.variable}`,
  maserati: hanken.variable,
  pagani: istok.variable,
  koenigsegg: archivo.variable,
};
