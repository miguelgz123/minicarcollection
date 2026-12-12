// Capturas de la barra de arriba: node capturar-barra.mjs [url] → capturas/barra-<ancho>.jpg (día) y barra-<ancho>-busca.jpg
import { abrir, sleep } from './cdp.mjs';
const url = process.argv[2] ?? 'http://localhost:3210/';
const b = await abrir();
for (const w of [861, 1024, 1280, 1440, 600]) {
  await b.ver(url, w, 900, { menos: true });
  const h = await b.ev(`Math.ceil(document.querySelector('.fe-top').getBoundingClientRect().bottom)`);
  await b.foto(`capturas/barra-${w}.jpg`, { h });
  if (w === 861) { await b.ev(`document.querySelector('.fe-top .fe-lupa').click()`); await sleep(500); await b.foto(`capturas/barra-${w}-busca.jpg`, { h }); }
}
b.cerrar();
