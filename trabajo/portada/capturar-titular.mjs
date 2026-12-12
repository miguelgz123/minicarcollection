// Tanda 4: capturas del titular de la portada con la fuente aplicada (A, Bricolage Grotesque) y dos alternativas (B, Syne;
// C, Unbounded). Las alternativas se cargan SOLO en este navegador de prueba desde Google Fonts; la web no las usa.
// node capturar-titular.mjs → capturas/titular-opcion-A.jpg, -B.jpg, -C.jpg (1280 noche) y titular-opcion-A-390-dia.jpg
import { abrir, sleep } from './cdp.mjs';
const url = 'http://localhost:3210/';
const dir = new URL('./capturas/', import.meta.url);
const OPC = [
  ['A', null],
  ['B', ['Syne', 'wght@400..800', 700]],
  ['C', ['Unbounded', 'wght@200..900', 600]],
];
const b = await abrir();
// La CSP de la web solo deja fuentes propias: en ESTE navegador de prueba se salta para poder cargar las alternativas.
await b.cmd('Page.setBypassCSP', { enabled: true });
for (const [k, alt] of OPC) {
  await b.ver(url, 1280, 900, { noche: true });
  if (alt) {
    const [name, axes, w] = alt;
    await b.ev(`(() => {
      const l = document.createElement('link'); l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=${name}:${axes}&display=block'; document.head.append(l);
      const s = document.createElement('style');
      s.textContent = "body.t-ferrari .e-home .mk-hero h1, .mk-points b { font-family: '${name}', sans-serif !important; font-weight: ${w} !important; }";
      document.head.append(s);
      return new Promise((r) => { l.onload = l.onerror = r; setTimeout(r, 8000); });
    })()`);
    await sleep(800); await b.ev(`document.fonts.load("700 40px '${name}'").then(() => document.fonts.ready).then(() => 1)`);
  }
  await b.ev('scrollTo(0, 0)'); await sleep(400);
  const f = await b.ev(`getComputedStyle(document.querySelector('.mk-hero h1')).fontFamily.slice(0, 40)`);
  console.log(k, f);
  await b.foto(new URL(`titular-opcion-${k}.jpg`, dir).pathname.slice(1));
}
await b.ver(url, 390, 844, { noche: false });
await b.foto(new URL('titular-opcion-A-390-dia.jpg', dir).pathname.slice(1), { h: 1100 });
b.cerrar(); process.exit(0);
