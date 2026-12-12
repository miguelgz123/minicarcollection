import {
  siAcura, siAstonmartin, siAudi, siBentley, siBmw, siBugatti, siCadillac, siChevrolet, siChrysler, siCitroen, siDucati,
  siFerrari, siFiat, siFord, siHonda, siHyundai, siJeep, siKia, siKoenigsegg, siLamborghini, siMaserati, siMazda, siMclaren,
  siMini, siMitsubishi, siNissan, siPeugeot, siPorsche, siRenault, siRollsroyce, siSubaru, siSuzuki, siTesla, siToyota,
  siVolkswagen, siVolvo, siYamahamotorcorporation, type SimpleIcon,
} from 'simple-icons';

/**
 * Logos de las marcas de coche del catálogo, del paquete npm `simple-icons` (CC0; ver su DISCLAIMER.md: los logos siguen
 * siendo marcas registradas de sus dueños). Se pintan como SVG dentro de la propia página: el navegador no pide nada fuera.
 * Solo se usan para identificar el filtro de cada marca. La clave es el nombre exacto de `cars.brand`; las marcas que no
 * están aquí (simple-icons no las tiene) salen con su nombre en texto. No se dibuja ni se inventa ningún logo.
 * Para revisar qué marcas de la base tienen icono: `node trabajo/portada/marcas-iconos.mjs data/app.db`.
 */
const LOGOS: Record<string, SimpleIcon> = {
  Acura: siAcura, 'Aston Martin': siAstonmartin, Audi: siAudi, Bentley: siBentley, BMW: siBmw, Bugatti: siBugatti,
  Cadillac: siCadillac, Chevrolet: siChevrolet, Chrysler: siChrysler, 'Citroën': siCitroen, Ducati: siDucati,
  Ferrari: siFerrari, Fiat: siFiat, Ford: siFord, Honda: siHonda, Hyundai: siHyundai, Jeep: siJeep, Kia: siKia,
  Koenigsegg: siKoenigsegg, Lamborghini: siLamborghini, Maserati: siMaserati, Mazda: siMazda, McLaren: siMclaren,
  Mini: siMini, Mitsubishi: siMitsubishi, Nissan: siNissan, Peugeot: siPeugeot, Porsche: siPorsche, Renault: siRenault,
  'Rolls-Royce': siRollsroyce, Subaru: siSubaru, Suzuki: siSuzuki, Tesla: siTesla, Toyota: siToyota,
  Volkswagen: siVolkswagen, Volvo: siVolvo, Yamaha: siYamahamotorcorporation,
};

/** Luminancia relativa (WCAG) de un color «RRGGBB». */
function lum(hex: string) {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export type LogoMarca = { path: string; day: string | null; night: string | null };

/** Contraste WCAG entre dos luminancias. Para un logo (gráfico, no texto) se pide al menos 3:1. */
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const DAY_BG = 1; // #fff
const NIGHT_BG = lum('0f0f0f');

/**
 * El logo de una marca, o null si no hay. `day`/`night` es el color de la marca para el estado activo (ratón o foco)
 * de día y de noche; null cuando ese color no llega a 3:1 sobre el fondo (azul marino o negro de noche, amarillo claro
 * de día) y entonces se usa el color del texto.
 */
export function logoMarca(brand: string): LogoMarca | null {
  const ic = LOGOS[brand];
  if (!ic) return null;
  const l = lum(ic.hex);
  return { path: ic.path, day: ratio(l, DAY_BG) >= 3 ? `#${ic.hex}` : null, night: ratio(l, NIGHT_BG) >= 3 ? `#${ic.hex}` : null };
}
