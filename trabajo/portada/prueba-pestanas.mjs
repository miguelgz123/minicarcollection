// Tanda 4: las seis pestañas del escaparate de la portada, con clic y con teclado. node prueba-pestanas.mjs (desde esta carpeta)
// Comprueba aria-selected, panel visible, nº de cartas, enlace «Ver todos» o mensaje de vacío, insignias y que el foco sigue al teclado.
import { abrir, sleep } from './cdp.mjs';
const b = await abrir();
let fallos = 0;
const ok = (c, msg) => { console.log(c ? 'OK ' : 'MAL', msg); if (!c) fallos++; };
const ESPERA = { nuevo: '/mercado', raro: '/mercado?orden=caro', barato: '/mercado?max=5&orden=barato', lote: '/mercado?tipo=lote', tienda: '/mercado?vende=tienda', particular: '/mercado?vende=particular' };
const estado = () => b.ev(`(() => {
  const tabs = [...document.querySelectorAll('.es-tabs [role=tab]')];
  const sel = tabs.filter((t) => t.getAttribute('aria-selected') === 'true').map((t) => t.id);
  const vis = [...document.querySelectorAll('.es-panel')].filter((p) => !p.hidden);
  const p = vis[0];
  return { n: tabs.length, nombres: tabs.map((t) => t.textContent), sel, foco: document.activeElement?.id ?? '', visibles: vis.map((v) => v.id),
    cartas: p ? p.querySelectorAll('a.sp, .sp, article').length : -1,
    tags: p ? [...p.querySelectorAll('.sp-tags span, .sp-tags b, .sp-tags i')].map((s) => s.textContent) : [],
    mas: p?.querySelector('.es-more a')?.getAttribute('href') ?? null, vacio: p?.querySelector('.es-empty p')?.textContent ?? null,
    vender: p?.querySelector('.es-empty a')?.getAttribute('href') ?? null };
})()`);
for (const [w, noche] of [[1280, true], [390, false]]) {
  await b.ver('http://localhost:3210/', w, w < 500 ? 844 : 900, { noche });
  const y = await b.ev(`(() => { const t = document.querySelector('.es-tabs'); t.scrollIntoView({ block: 'start' }); scrollBy(0, -90); return scrollY; })()`);
  await sleep(400);
  const ids = await b.ev(`[...document.querySelectorAll('.es-tabs [role=tab]')].map((t) => t.id.replace('es-t-', ''))`);
  ok(ids.length === 6, `${w}: seis pestañas (${ids.join(', ')})`);
  // Clic con el ratón en cada pestaña
  for (const id of ids) {
    // Se espera a que termine el desplazamiento suave de la fila (móvil) antes de medir dónde cae la pestaña
    await b.ev(`document.getElementById('es-t-${id}').scrollIntoView({ block: 'nearest', inline: 'center' })`); await sleep(600);
    const p = await b.ev(`(() => { const r = document.getElementById('es-t-${id}').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await b.clic(p.x, p.y); await sleep(350);
    const e = await estado();
    const bien = e.sel.length === 1 && e.sel[0] === `es-t-${id}` && e.visibles.length === 1 && e.visibles[0] === `es-p-${id}`;
    const fin = e.cartas > 0 ? e.mas === ESPERA[id] : (e.vacio && e.vender === '/vender');
    ok(bien && fin, `${w} clic ${id}: seleccionada y su panel visible; ${e.cartas} cartas; ${e.cartas > 0 ? 'ver todos ' + e.mas : 'vacío «' + e.vacio + '» → ' + e.vender}${e.tags.length ? '; insignias ' + [...new Set(e.tags)].join('/') + ' ×' + e.tags.length : ''}`);
    if (id === 'lote' || id === 'tienda') ok(e.cartas === 0 || e.tags.length > 0, `${w} ${id}: las cartas llevan insignia`);
    if (w === 1280 && ['lote', 'tienda', 'particular'].includes(id)) await b.foto(`capturas/pestana-${id}-1280-noche.jpg`, { y: await b.ev('scrollY'), h: 760 });
    if (w === 390 && id === 'lote') await b.foto(`capturas/pestana-lote-390-dia.jpg`, { y: await b.ev('scrollY'), h: 760 });
    // La captura (captureBeyondViewport) puede mover la vista en móvil: se vuelve a dejar la fila de pestañas arriba
    await b.ev(`(() => { document.querySelector('.es-tabs').scrollIntoView({ block: 'start' }); scrollBy(0, -90); })()`); await sleep(300);
  }
  // Teclado: foco en la primera, flecha derecha ×5, Fin, Inicio, flecha izquierda (da la vuelta)
  const p0 = await b.ev(`(() => { const t = document.getElementById('es-t-${ids[0]}'); t.scrollIntoView({ block: 'nearest', inline: 'center' }); const r = t.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await b.clic(p0.x, p0.y); await sleep(300);
  for (let k = 1; k <= 5; k++) {
    await b.tecla('ArrowRight', 'ArrowRight', 39); await sleep(250);
    const e = await estado();
    ok(e.sel[0] === `es-t-${ids[k]}` && e.foco === `es-t-${ids[k]}` && e.visibles[0] === `es-p-${ids[k]}`, `${w} teclado → ${ids[k]} (foco ${e.foco})`);
  }
  await b.tecla('Home', 'Home', 36); await sleep(250);
  let e = await estado(); ok(e.sel[0] === `es-t-${ids[0]}` && e.foco === `es-t-${ids[0]}`, `${w} Inicio → ${ids[0]}`);
  await b.tecla('End', 'End', 35); await sleep(250);
  e = await estado(); ok(e.sel[0] === `es-t-${ids[5]}` && e.foco === `es-t-${ids[5]}`, `${w} Fin → ${ids[5]}`);
  await b.tecla('ArrowRight', 'ArrowRight', 39); await sleep(250);
  e = await estado(); ok(e.sel[0] === `es-t-${ids[0]}`, `${w} flecha derecha desde la última vuelve a ${ids[0]}`);
  const sobra = await b.ev('document.documentElement.scrollWidth - innerWidth');
  ok(sobra <= 0, `${w}: sin desbordamiento horizontal (${sobra})`);
}
// Filtros del mercado que enlazan las pestañas
for (const [url, w] of [['/mercado?tipo=lote', 1280], ['/mercado?vende=tienda', 1280], ['/mercado?vende=particular', 1280], ['/m/mercado?tipo=lote', 390], ['/m/mercado?vende=tienda', 390]]) {
  await b.ver('http://localhost:3210' + url, w, 900, { noche: w > 500 });
  const r = await b.ev(`({ st: document.title, n: document.querySelectorAll('.sp').length, err: /Application error|Unhandled Runtime|Runtime Error/.test(document.body.innerText), tags: [...document.querySelectorAll('.sp-tags')].length })`);
  ok(!r.err && r.n > 0, `${url}: ${r.n} cartas, ${r.tags} con insignia`);
  if (url === '/mercado?tipo=lote') await b.foto('capturas/mercado-lote-1280-noche.jpg', { h: 800 });
}
console.log(fallos ? `${fallos} fallos` : 'todo bien');
b.cerrar();
process.exit(fallos ? 1 : 0);
