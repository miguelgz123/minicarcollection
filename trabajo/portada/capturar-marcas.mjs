// Portada sin el semicírculo y con la franja de marcas: comprueba y saca capturas reducidas.
// node capturar-marcas.mjs [url] [anchos] → capturas/marcas-<ancho>-<dia|noche>.jpg (de arriba hasta el Escaparate)
// y capturas/marcas-<ancho>-<dia|noche>-hover.jpg (la franja con una marca en hover).
import { abrir, sleep } from './cdp.mjs';
const url = process.argv[2] ?? 'http://localhost:3210/';
const anchos = (process.argv[3] ?? '390,1280').split(',').map(Number);
const b = await abrir();
let fallos = 0;
const ok = (c, msg) => { console.log(c ? 'OK ' : 'MAL', msg); if (!c) fallos++; };
for (const w of anchos) for (const noche of [false, true]) {
  const tag = `${w}-${noche ? 'noche' : 'dia'}`;
  await b.ver(url, w, w < 500 ? 844 : 900, { noche, menos: true });
  const m = await b.ev(`(() => {
    const q = (s) => document.querySelector(s);
    const sec = q('.mk-brands'), tick = q('.mk-tick'), show = q('.mk-show');
    const as = [...document.querySelectorAll('.mk-brands a')];
    const ul = q('.mk-brands ul');
    const r = (el) => el ? el.getBoundingClientRect() : null;
    const stage = r(q('.trio-stage')), cards = [...document.querySelectorAll('.trio-it')].map((e) => r(e).top);
    return {
      arco: !!q('.trio-arc'),
      huecoArriba: Math.round(Math.min(...cards) - r(q('.mk-hero')).top),
      orden: !!(tick && sec && show && (tick.compareDocumentPosition(sec) & 4) && (sec.compareDocumentPosition(show) & 4)),
      n: as.length, logos: as.filter((a) => a.classList.contains('logo')).length, textos: as.filter((a) => a.classList.contains('txt')).length,
      primeras: as.slice(0, 4).map((a) => a.getAttribute('aria-label') + ' → ' + a.getAttribute('href')),
      malas: as.filter((a) => !/^\\/descubrir\\?marca=/.test(a.getAttribute('href')) || !a.getAttribute('aria-label')?.includes(a.title)).length,
      filas: new Set(as.map((a) => Math.round(r(a).top))).size,
      desliza: ul.scrollWidth > ul.clientWidth, ov: getComputedStyle(ul).overflowX,
      flechas: [...document.querySelectorAll('.mk-brands-arr')].map((x) => getComputedStyle(x).display + (x.disabled ? ':off' : ':on')),
      cajas: [...new Set(as.map((a) => Math.round(r(a).width) + 'x' + Math.round(r(a).height)))],
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
      bottom: Math.round(r(show.querySelector('header')).bottom + scrollY),
      noche: document.documentElement.classList.contains('noche'),
    };
  })()`);
  console.log(tag, JSON.stringify(m));
  ok(!m.arco, `${tag}: sin semicírculo`);
  ok(m.orden, `${tag}: franja entre «Últimas ventas» y el Escaparate`);
  ok(m.n > 3 && m.malas === 0, `${tag}: ${m.n} enlaces a /descubrir?marca= con nombre «Ver coches de …»`);
  ok(m.filas === 1 && m.desliza && m.ov === 'auto', `${tag}: una fila con desplazamiento horizontal`);
  ok(m.cajas.length === 1, `${tag}: todas las cajas iguales (${m.cajas})`);
  ok(m.sw <= m.cw, `${tag}: la página no desborda`);
  ok(m.noche === noche, `${tag}: modo ${noche ? 'noche' : 'día'}`);
  await b.foto(`capturas/marcas-${tag}.jpg`, { h: m.bottom + 10 });

  // Gris en reposo; color al pasar el ratón (Ferrari) y al recibir el foco (Toyota).
  const pos = await b.ev(`(() => { const a = document.querySelector('.mk-brands a[title="Ferrari"]'); a.scrollIntoView({ inline: 'center', block: 'center' });
    const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, antes: getComputedStyle(a).color }; })()`);
  await sleep(300);
  await b.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y });
  await sleep(400);
  const hov = await b.ev(`getComputedStyle(document.querySelector('.mk-brands a[title="Ferrari"]')).color`);
  ok(hov === "rgb(212, 0, 0)", `${tag}: Ferrari ${pos.antes} → ${hov} con el ratón (#D40000)`);
  const top = await b.ev(`Math.round(document.querySelector('.mk-brands').getBoundingClientRect().top + scrollY)`);
  await b.foto(`capturas/marcas-${tag}-hover.jpg`, { y: Math.max(0, top - 70), h: 170 });
  await b.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  const foc = await b.ev(`(() => { const a = document.querySelector('.mk-brands a[title="Toyota"]'); const antes = getComputedStyle(a).color; a.focus({ focusVisible: true }); return [antes, getComputedStyle(a).color]; })()`);
  ok(foc[1] === "rgb(235, 10, 30)", `${tag}: Toyota ${foc[0]} → ${foc[1]} con el foco (#EB0A1E)`);
}

// Las flechas de escritorio avanzan la fila.
await b.ver(url, 1280, 900, { menos: true });
const fl = await b.ev(`(async () => { const ul = document.querySelector('.mk-brands ul'); const a = ul.scrollLeft;
  document.querySelector('.mk-brands-arr.next').click(); await new Promise((r) => setTimeout(r, 400));
  const prevOn = !document.querySelector('.mk-brands-arr.prev').disabled; return [a, ul.scrollLeft, prevOn]; })()`);
ok(fl[1] > fl[0] && fl[2], `flecha «Más marcas»: scrollLeft ${fl[0]} → ${fl[1]} y se enciende la de volver`);

// El enlace abre el filtro que ya existe.
for (const marca of ['Ferrari', 'Mercedes-Benz', 'Citroën']) {
  await b.ver(url, 1280, 900, { menos: true });
  const href = await b.ev(`document.querySelector('.mk-brands a[title="${marca}"]').getAttribute('href')`);
  await b.ev(`document.querySelector('.mk-brands a[title="${marca}"]').click()`);
  await sleep(3500);
  const r = await b.ev(`({ url: location.pathname + location.search, h1: document.querySelector('h1')?.textContent, chip: [...document.querySelectorAll('a, button, span')].some((e) => e.textContent.trim() === ${JSON.stringify(marca)} || e.textContent.includes(${JSON.stringify(marca)} + ' ×') || e.textContent.includes(${JSON.stringify(marca)} + ' ✕')), texto: document.body.innerText.match(/\\d[\\d.,]*\\s+(coches|resultados|versiones|modelos)/)?.[0] ?? '' })`);
  ok(decodeURIComponent(r.url).includes(`/descubrir?marca=${marca}`) && r.chip, `${marca}: ${href} → ${decodeURIComponent(r.url)} · ${r.texto} · filtro visible ${r.chip}`);
}
if (anchos.includes(1280)) {
  await b.ver(url + 'descubrir?marca=Ferrari', 1280, 900, { menos: true });
  await b.foto('capturas/marcas-filtro-ferrari.jpg', { h: 700 });
}
b.cerrar();
console.log(fallos ? `${fallos} fallos` : 'todo OK');
process.exit(fallos ? 1 : 0);
