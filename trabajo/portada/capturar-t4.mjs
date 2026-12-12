// Tanda 4: capturas reducidas de las piezas cambiadas (tira de ventas + fabricantes, novedades, «Así funciona»). node capturar-t4.mjs
import { abrir, sleep } from './cdp.mjs';
const b = await abrir();
for (const [w, noche] of [[1280, true], [390, false]]) {
  const m = `${w}-${noche ? 'noche' : 'dia'}`;
  await b.ver('http://localhost:3210/', w, w < 500 ? 844 : 900, { noche });
  for (const [sel, nom, h] of [['.mk-tick', 'tira-fabricantes', 260], ['.fe-news', 'novedades', w < 500 ? 620 : 560], ['.mine-how', 'asi-funciona', w < 500 ? 700 : 520]]) {
    const y = await b.ev(`(() => { const e = document.querySelector('${sel}'); if (!e) return -1; return Math.max(0, e.getBoundingClientRect().top + scrollY - 90); })()`);
    if (y < 0) { console.log('no está', sel); continue; }
    await b.ev(`scrollTo(0, ${y})`); await sleep(500);
    await b.foto(`capturas/t4-${nom}-${m}.jpg`, { y, h });
    console.log('ok', nom, m);
  }
}
b.cerrar(); process.exit(0);
