// Titular grotesco, tres subtítulos sin viñetas y franja de fabricantes de coches en miniatura: comprueba y saca capturas.
// node prueba-fabricantes.mjs [url] → capturas/fabricantes-1280-dia.jpg y capturas/fabricantes-390-noche.jpg
// Necesita Chrome sin ventana con --remote-debugging-port=9334 (ver cdp.mjs).
import { abrir, sleep } from './cdp.mjs';
const url = process.argv[2] ?? 'http://localhost:3210/';
const b = await abrir();
let fallos = 0;
const ok = (c, msg) => { console.log(c ? 'OK ' : 'MAL', msg); if (!c) fallos++; };

const medir = () => b.ev(`(() => {
  const q = (s) => document.querySelector(s), r = (el) => el.getBoundingClientRect();
  const h1 = q('.mk-hero h1'), cs = getComputedStyle(h1);
  const pts = q('.mk-points'), sec = q('.mk-fab'), tick = q('.mk-tick'), show = q('.mk-show');
  const real = [...document.querySelectorAll('.mk-fab ul:not([aria-hidden]) a')];
  const copia = [...document.querySelectorAll('.mk-fab ul[aria-hidden] a')];
  const imgs = real.map((a) => a.querySelector('img')).filter(Boolean);
  const tira = q('.mk-fab > div > div');
  return {
    fuente: cs.fontFamily.slice(0, 60), peso: cs.fontWeight, mayus: cs.textTransform, ls: cs.letterSpacing, tam: cs.fontSize,
    ul: !!q('.mk-hero-foot ul, .mk-hero-foot li'), p: pts ? pts.querySelectorAll(':scope > p').length : 0,
    marcas: pts ? pts.querySelectorAll('.e-mark').length : 0, bFuente: pts ? getComputedStyle(pts.querySelector('b')).fontFamily.slice(0, 30) : '',
    puntos: pts ? [...pts.querySelectorAll('p')].map((p) => p.textContent.trim()) : [],
    izquierda: pts ? Math.round(r(pts).left) : null, botonesDcha: Math.round(r(q('.mk-acts')).right), anchoVista: innerWidth,
    orden: !!(tick && sec && show && (tick.compareDocumentPosition(sec) & 4) && (sec.compareDocumentPosition(show) & 4)),
    viejas: !!q('.mk-brands'),
    n: real.length, copia: copia.length, copiaTab: copia.every((a) => a.tabIndex === -1),
    logos: real.filter((a) => a.classList.contains('logo')).map((a) => a.title),
    textos: real.filter((a) => a.classList.contains('txt')).map((a) => a.title),
    malas: real.filter((a) => !/^\\/descubrir\\?fab=[a-z0-9-]+$/.test(a.getAttribute('href')) || a.getAttribute('aria-label') !== 'Ver coches de ' + a.title).length,
    rotas: imgs.filter((i) => !i.complete || i.naturalWidth === 0).length,
    anim: getComputedStyle(tira).animationName, cols: getComputedStyle(q('.mk-fab ul')).gridTemplateColumns,
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    bottom: Math.round(r(show.querySelector('header')).bottom + scrollY),
    noche: document.documentElement.classList.contains('noche'),
  };
})()`);

for (const [w, noche] of [[1280, false], [390, true]]) {
  const tag = `${w}-${noche ? 'noche' : 'dia'}`;
  await b.ver(url, w, w < 500 ? 844 : 900, { noche });
  // Carga los logos (van con loading=lazy) bajando hasta la franja y volviendo arriba.
  await b.ev(`document.querySelector('.mk-fab').scrollIntoView({ block: 'center' })`); await sleep(1200);
  await b.ev(`Promise.all([...document.querySelectorAll('.mk-fab img')].map((i) => { i.loading = 'eager'; return Promise.race([i.decode().catch(() => 0), new Promise((r) => setTimeout(r, 4000))]); })).then(() => scrollTo(0, 0))`); await sleep(300);
  const m = await medir();
  console.log(tag, JSON.stringify(m));
  ok(/archivo/i.test(m.fuente) && +m.peso >= 700 && m.mayus === 'uppercase' && parseFloat(m.ls) < 0, `${tag}: titular en Archivo ${m.peso}, mayúsculas, interletrado ${m.ls}, ${m.tam}`);
  ok(!m.ul && m.p === 3 && m.marcas === 3 && /archivo/i.test(m.bFuente), `${tag}: tres subtítulos sin <ul>, con «///» y la cifra en Archivo`);
  ok(m.botonesDcha <= m.anchoVista, `${tag}: botones dentro de la vista (borde dcho ${m.botonesDcha})`);
  ok(m.orden && !m.viejas, `${tag}: franja de fabricantes entre «Últimas ventas» y el Escaparate; sin la de marcas de coche`);
  ok(m.n === 17 && m.malas === 0, `${tag}: ${m.n} fabricantes enlazan a /descubrir?fab= con «Ver coches de …»`);
  ok(m.copia === m.n && m.copiaTab, `${tag}: la copia del bucle está fuera del tabulador`);
  ok(m.rotas === 0, `${tag}: ${m.logos.length} logos cargados, ninguno roto`);
  ok(m.anim === 'cinta', `${tag}: la fila se mueve en bucle (${m.anim})`);
  ok(m.sw <= m.cw, `${tag}: la página no desborda`);
  ok(m.noche === noche, `${tag}: modo ${noche ? 'noche' : 'día'}`);
  // Pausa con el ratón encima.
  const pos = await b.ev(`(() => { const s = document.querySelector('.mk-fab'); s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await b.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: pos.x, y: pos.y }); await sleep(300);
  ok(await b.ev(`getComputedStyle(document.querySelector('.mk-fab > div > div')).animationPlayState`) === 'paused', `${tag}: se para con el ratón encima`);
  await b.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2 });
  await b.ev(`scrollTo(0, 0)`); await sleep(400);
  await b.foto(`capturas/fabricantes-${tag}.jpg`, { h: m.bottom + 10 });
}

// Menos movimiento: rejilla fija sin la copia.
await b.ver(url, 1280, 900, { menos: true });
const fija = await medir();
const visibles = await b.ev(`[...document.querySelectorAll('.mk-fab ul')].filter((u) => getComputedStyle(u).display !== 'none').length`);
ok(fija.anim === 'none' && fija.cols.split(' ').length === 4 && visibles === 1, `menos movimiento: rejilla de 4 columnas, quieta, sin la copia (${fija.cols})`);

// Clic en Hot Wheels y en Majorette (logo) y en Kaido House (texto): Descubrir con el filtro de fabricante puesto.
for (const name of ['Hot Wheels', 'Majorette', 'Kaido House']) {
  await b.ver(url, 1280, 900, { menos: true });
  const p = await b.ev(`(() => { const a = document.querySelector('.mk-fab ul:not([aria-hidden]) a[title="${name}"]'); a.scrollIntoView({ block: 'center' }); const r = a.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
  await sleep(300); await b.clic(p.x, p.y); await sleep(3500);
  const d = await b.ev(`({ href: location.pathname + location.search, sel: document.querySelector('select[name=fab]')?.selectedOptions[0]?.textContent ?? '', h1: document.querySelector('h1')?.textContent ?? '', obra: /construcción/.test(document.body.innerText) })`);
  console.log(name, JSON.stringify(d));
  ok(d.href.startsWith('/descubrir?fab=') && d.sel.includes(name), `clic en ${name}: ${d.href}, filtro «${d.sel.trim()}»${d.obra ? ' (catálogo en construcción)' : ''}`);
}
b.cerrar();
console.log(fallos ? `${fallos} fallos` : 'todo bien');
process.exit(fallos ? 1 : 0);
