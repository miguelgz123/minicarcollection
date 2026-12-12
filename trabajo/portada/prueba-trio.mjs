// Tanda 4: ruleta de la portada con clics rápidos. Mide, a lo largo del giro, si los nombres de los cartones se pisan
// (cajas de los <strong> visibles que se cortan) y si al final quedan bien colocados. node prueba-trio.mjs [etiqueta | sin-arreglo]
import { abrir, sleep } from './cdp.mjs';
const tag = process.argv[2] ?? 'trio';
const b = await abrir();
let fallos = 0;
const ok = (c, msg) => { console.log(c ? 'OK ' : 'MAL', msg); if (!c) fallos++; };
// Cajas letra a letra (cada una pequeña, así un nombre girado no ocupa un rectángulo enorme); solo las letras que se ven
// (dentro de su recuadro, no las cortadas por los puntos suspensivos) y de nombres con opacidad.
const estado = () => b.ev(`(() => {
  const caps = [...document.querySelectorAll('.trio-cap strong')].map((s) => {
    const o = +getComputedStyle(s.closest('.trio-cap')).opacity * +getComputedStyle(s.closest('.trio-it')).opacity;
    const box = s.getBoundingClientRect(), tx = s.firstChild, ch = [];
    for (let k = 0; tx && k < tx.length; k++) { const r = document.createRange(); r.setStart(tx, k); r.setEnd(tx, k + 1); const q = r.getBoundingClientRect(); const cx = (q.left + q.right) / 2, cy = (q.top + q.bottom) / 2; if (q.width && cx > box.left && cx < box.right && cy > box.top && cy < box.bottom) ch.push(q); }
    return { o, ch };
  });
  const vis = caps.filter((c) => c.o > 0.05);
  let pisa = 0;
  for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) if (vis[i].ch.some((a) => vis[j].ch.some((c) => a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1))) pisa++;
  const its = [...document.querySelectorAll('.trio-it')].map((e) => e.className.replace('trio-it ', ''));
  const cartas = [...document.querySelectorAll('.trio-it')].filter((e) => +getComputedStyle(e).opacity > 0.05).length;
  return { pisa, its, vis: vis.length, cartas };
})()`);
for (const [w, noche] of [[1280, true], [390, false]]) {
  await b.ver('http://localhost:3210/', w, w < 500 ? 844 : 900, { noche });
  await b.ev(`scrollTo(0, 0)`); await sleep(300);
  // «sin-arreglo»: deshace en la página el arreglo de la tanda 4 para ver cómo se comportaba antes
  if (tag === 'sin-arreglo') await b.ev(`document.head.append(Object.assign(document.createElement('style'), { textContent: '.trio.gira .trio-it:is(.p1,.p2) .trio-cap{opacity:.62!important} .trio.gira .trio-it.p0 .trio-cap{opacity:1!important} .trio-it.cruza{opacity:1!important} .trio-it:is(.p1,.p2) .trio-cap{left:-20px!important;right:-20px!important}' }))`);
  // Clic con el ratón en la parte visible del cartón de la derecha; si está fuera de la vista (móvil), clic en su botón.
  const side = () => b.ev(`(() => { const h = document.querySelector('.trio-it.p1 .trio-hit'), r = h.getBoundingClientRect(); const L = Math.max(r.left, 0), R = Math.min(r.right, innerWidth); if (R - L < 30) { h.click(); return null; } return { x: (L + R) / 2, y: r.y + r.height / 3 }; })()`);
  let peor = 0, frames = 0;
  // Cinco clics rápidos en el cartón de la derecha (cada 120 ms) y se mide cada 50 ms durante 2,2 s.
  const t0 = Date.now();
  for (let k = 0; k < 5; k++) { const p = await side(); if (p) await b.clic(p.x, p.y); await sleep(120); const e = await estado(); peor = Math.max(peor, e.pisa); frames++; }
  while (Date.now() - t0 < 2800) { const e = await estado(); peor = Math.max(peor, e.pisa); frames++; await sleep(50); }
  const fin = await estado();
  console.log(w, JSON.stringify({ peor, frames, fin }));
  await b.foto(`capturas/${tag}-${w}-${noche ? 'noche' : 'dia'}-fin.jpg`, { h: w < 500 ? 620 : 640 });
  ok(peor === 0, `${w}: durante el giro ningún nombre visible pisa a otro (peor: ${peor} cruces en ${frames} medidas)`);
  ok(fin.cartas === 3 && fin.pisa === 0 && fin.vis === 3 && new Set(fin.its).size === 3, `${w}: al terminar, tres cartones en p0/p1/p2 y tres nombres sin pisarse (${fin.its.join(' ')})`);
}
b.cerrar(); process.exit(fallos ? 1 : 0);
