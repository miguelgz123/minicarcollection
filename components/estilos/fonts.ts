import localFont from 'next/font/local';

// Fontsource mantiene las familias del diseño dentro de la compilación, sin llamadas a Google.
// Archivo (SIL Open Font License), variable en peso (100–900) y ancho (62–125): koenigsegg y los nombres en texto de la
// franja de fabricantes de la portada.
const archivo = localFont({ src: '../../node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2', weight: '100 900', variable: '--f-archivo', display: 'swap' });
// Titular de la portada del tema ferrari y cifras de sus subtítulos (Miguel, 11 dic: «más elegante pero juvenil»; descartó
// Cormorant por clásica y Archivo en mayúsculas). Miguel eligió el 12 dic Unbounded (SIL OFL 1.1) entre tres opciones; variable en peso (200–900),
// de dibujo ancho y redondeado. Antes estuvo Bricolage Grotesque.
const titular = localFont({ src: '../../node_modules/@fontsource-variable/unbounded/files/unbounded-latin-wght-normal.woff2', weight: '200 900', variable: '--f-titular', display: 'swap' });
const barlowSemi = localFont({ src: [
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-300-normal.woff2', weight: '300', style: 'normal' },
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-300-italic.woff2', weight: '300', style: 'italic' },
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-400-normal.woff2', weight: '400', style: 'normal' },
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-400-italic.woff2', weight: '400', style: 'italic' },
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-500-normal.woff2', weight: '500', style: 'normal' },
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-500-italic.woff2', weight: '500', style: 'italic' },
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2', weight: '600', style: 'normal' },
  { path: '../../node_modules/@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-italic.woff2', weight: '600', style: 'italic' },
], variable: '--f-barlow-semi', display: 'swap' });
const alegreya = localFont({ src: [
  { path: '../../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff2', weight: '400', style: 'normal' },
  { path: '../../node_modules/@fontsource/alegreya-sans/files/alegreya-sans-latin-500-normal.woff2', weight: '500', style: 'normal' },
], variable: '--f-alegreya', display: 'swap' });
const lato = localFont({ src: [
  { path: '../../node_modules/@fontsource/lato/files/lato-latin-300-normal.woff2', weight: '300', style: 'normal' },
  { path: '../../node_modules/@fontsource/lato/files/lato-latin-400-normal.woff2', weight: '400', style: 'normal' },
  { path: '../../node_modules/@fontsource/lato/files/lato-latin-700-normal.woff2', weight: '700', style: 'normal' },
], variable: '--f-lato', display: 'swap' });
const lexendExa = localFont({ src: '../../node_modules/@fontsource-variable/lexend-exa/files/lexend-exa-latin-wght-normal.woff2', weight: '100 900', variable: '--f-lexend-exa', display: 'swap' });
const lexend = localFont({ src: '../../node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2', weight: '100 900', variable: '--f-lexend', display: 'swap' });
const barlowCond = localFont({ src: [
  { path: '../../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-400-normal.woff2', weight: '400', style: 'normal' },
  { path: '../../node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2', weight: '500', style: 'normal' },
], variable: '--f-barlow-cond', display: 'swap' });
const mono = localFont({ src: '../../node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2', weight: '100 800', variable: '--f-jb-mono', display: 'swap' });
const hanken = localFont({ src: '../../node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', weight: '100 900', variable: '--f-hanken', display: 'swap' });
// Diseño de la web: una sola grotesca sobria, con los titulares en peso medio y apretados.
const instrument = localFont({ src: '../../node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2', weight: '400 700', variable: '--f-instrument', display: 'swap' });
const istok = localFont({ src: [
  { path: '../../node_modules/@fontsource/istok-web/files/istok-web-latin-400-normal.woff2', weight: '400', style: 'normal' },
  { path: '../../node_modules/@fontsource/istok-web/files/istok-web-latin-400-italic.woff2', weight: '400', style: 'italic' },
  { path: '../../node_modules/@fontsource/istok-web/files/istok-web-latin-700-normal.woff2', weight: '700', style: 'normal' },
  { path: '../../node_modules/@fontsource/istok-web/files/istok-web-latin-700-italic.woff2', weight: '700', style: 'italic' },
], variable: '--f-istok', display: 'swap' });

export const FONT_VARS: Record<string, string> = {
  ferrari: `${instrument.variable} ${archivo.variable} ${titular.variable}`,
  porsche: barlowSemi.variable,
  'aston-martin': `${alegreya.variable} ${lato.variable}`,
  mclaren: `${lexendExa.variable} ${lexend.variable}`,
  bugatti: `${barlowCond.variable} ${mono.variable}`,
  maserati: hanken.variable,
  pagani: istok.variable,
  koenigsegg: archivo.variable,
};
