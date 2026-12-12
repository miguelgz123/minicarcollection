// Capturas reducidas de la cabecera de la portada: node capturar.mjs [url] [anchos] → capturas/portada-<ancho>-<dia|noche>.jpg
import { abrir } from './cdp.mjs';
const url = process.argv[2] ?? 'http://localhost:3210/';
const anchos = (process.argv[3] ?? '390,1024,1280,1440').split(',').map(Number);
const b = await abrir();
for (const w of anchos) for (const noche of [false, true]) {
  await b.ver(url, w, w < 500 ? 844 : 900, { noche, menos: true });
  const m = await b.ev(`(() => { const h = document.querySelector('.mk-hero').getBoundingClientRect();
    return { bottom: Math.round(h.bottom + scrollY), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, noche: document.documentElement.classList.contains('noche') }; })()`);
  await b.foto(`capturas/portada-${w}-${noche ? 'noche' : 'dia'}.jpg`, { h: m.bottom + 10 });
  console.log(w, noche ? 'noche' : 'dia', JSON.stringify(m));
}
b.cerrar();
