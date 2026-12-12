// Comprueba la cabecera de la portada (boceto del arco): node prueba-portada.mjs [url]. Chrome sin ventana en el 9334.
import { abrir, sleep } from './cdp.mjs';
const url = process.argv[2] ?? 'http://localhost:3210/';
const b = await abrir();
let fallos = 0;
const ok = (c, msg, extra = '') => { console.log(`${c ? 'OK  ' : 'FALLO'} ${msg}${extra ? ' · ' + extra : ''}`); if (!c) fallos++; };
const estado = () => b.ev(`(() => {
  const its = [...document.querySelectorAll('.mk-hero .trio-it')];
  return its.map((el) => ({ pos: el.className.match(/p(\\d)/)[1], name: el.querySelector('.trio-cap strong').textContent,
    tag: el.querySelector('.trio-hit').tagName, label: el.querySelector('.trio-hit').getAttribute('aria-label'), href: el.querySelector('.trio-hit').getAttribute('href') }));
})()`);

for (const w of [390, 1024, 1280, 1440]) {
  await b.ver(url, w, w < 500 ? 844 : 900, { menos: true });
  const o = await b.ev(`[document.documentElement.scrollWidth, document.documentElement.clientWidth]`);
  ok(o[0] <= o[1], `${w} px: sin desbordamiento horizontal`, o.join(' / '));
}

await b.ver(url, 1280, 900, { menos: true });
const s = await estado();
ok(s.length === 3 && s.filter((x) => x.pos === '0').length === 1, 'tres modelos y uno delante', s.map((x) => x.pos + ':' + x.name).join(', '));
const front = s.find((x) => x.pos === '0'); const back = s.filter((x) => x.pos !== '0');
ok(front.tag === 'A' && /^\/coche\//.test(front.href), 'el del frente enlaza a su ficha', front.href);
ok(back.every((x) => x.tag === 'BUTTON' && x.label === `Ver ${x.name}`), 'los de detrás son botones «Ver …»', back.map((x) => x.label).join(' | '));
const txt = await b.ev(`document.querySelector('.mk-hero').innerText`);
ok(!/Anterior|Siguiente/.test(txt) && !(await b.ev(`!!document.querySelector('.mk-hero button[aria-label*="nterior"], .mk-hero button[aria-label*="iguiente"]')`)), 'sin flechas Anterior/Siguiente');
ok(!/Desde|€|vendedor/i.test(txt), 'sin precios ni «Desde» en la cabecera');
ok(!/Busca por marca/.test(txt), 'sin «Busca por marca»');
const h1 = await b.ev(`(() => { const h = document.querySelector('.mk-hero h1'); const cs = getComputedStyle(h); return [h.textContent, cs.textTransform, cs.fontFamily]; })()`);
ok(h1[0] === 'La colección & el mercado de los coches a escala' && h1[1] === 'uppercase' && /Cormorant/.test(h1[2]), 'titular en versalitas con la fuente del titular', h1.join(' · '));
const acts = await b.ev(`[...document.querySelectorAll('.mk-acts a')].map((a) => a.getAttribute('href') + ' ' + a.textContent + (a.querySelector('svg') ? ' [icono]' : ''))`);
ok(acts.length === 2 && acts[0].startsWith('/tendencias Mercado de valores [icono]') && acts[1].startsWith('/mercado Comprar / Vender'), 'botones de abajo', acts.join(' | '));
const pts = await b.ev(`[...document.querySelectorAll('.mk-points li')].map((l) => l.textContent)`);
ok(pts.length >= 2 && /\d/.test(pts[0]) && /\d/.test(pts[1]), 'lista con cifras', pts.join(' | '));
const specs = await b.ev(`[...document.querySelectorAll('.mk-hero .trio-it')].map((el) => el.querySelectorAll('.bl-specs dd').length)`);
ok(specs.every((n) => n >= 2 && n <= 4), 'cada cartón lleva de 2 a 4 datos', specs.join(','));
ok(await b.ev(`getComputedStyle(document.querySelector('.trio-it')).transitionDuration === '0s'`), 'con menos movimiento no hay animación de giro');

// clic en uno de los de detrás: pasa al frente
await b.ver(url, 1280, 900);
let antes = await estado();
const lado = antes.find((x) => x.pos === '1');
const pt = await b.ev(`(() => { const r = [...document.querySelectorAll('.trio-it')].find((e) => e.classList.contains('p1')).getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return [x, y, document.elementFromPoint(x, y)?.getAttribute('aria-label')]; })()`);
ok(pt[2] === `Ver ${lado.name}`, 'el punto del clic cae en el botón del de detrás', pt[2]);
await b.clic(pt[0], pt[1]); await sleep(1300);
let despues = await estado();
ok(despues.find((x) => x.name === lado.name).pos === '0', 'clic en el de detrás lo trae al frente', despues.map((x) => x.pos + ':' + x.name).join(', '));
ok(await b.ev(`getComputedStyle(document.querySelector('.trio-it')).transitionDuration !== '0s'`), 'con movimiento normal sí hay animación de giro');

// teclado: Intro en uno de detrás gira y el foco pasa al enlace del nuevo del frente
antes = despues;
const otro = antes.find((x) => x.pos === '2');
await b.ev(`[...document.querySelectorAll('.trio-it')].find((e) => e.classList.contains('p2')).querySelector('.trio-hit').focus()`);
// (CDP solo activa el botón si la pulsación lleva su texto, como haría un teclado de verdad)
await b.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
await b.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(1300);
despues = await estado();
const foco = await b.ev(`(() => { const a = document.activeElement; return [a.tagName, a.getAttribute('aria-label'), a.getAttribute('href')]; })()`);
ok(despues.find((x) => x.name === otro.name).pos === '0' && foco[0] === 'A' && foco[1] === otro.name, 'Intro en uno de detrás lo trae y el foco pasa a su enlace', foco.join(' '));
const anuncio = await b.ev(`document.querySelector('.trio .fe-sr').textContent`);
ok(anuncio === otro.name, 'se anuncia el modelo que queda delante', anuncio);
// Espacio también
const tercero = despues.find((x) => x.pos === '1');
await b.ev(`[...document.querySelectorAll('.trio-it')].find((e) => e.classList.contains('p1')).querySelector('.trio-hit').focus()`);
await b.cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' });
await b.cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 }); await sleep(1300);
ok((await estado()).find((x) => x.name === tercero.name).pos === '0', 'Espacio en uno de detrás también lo trae');

// el del frente abre la ficha
const ficha = (await estado()).find((x) => x.pos === '0').href;
const c = await b.ev(`(() => { const r = document.querySelector('.trio-it.p0').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 3]; })()`);
await b.clic(c[0], c[1]); await sleep(2500);
const fue = await b.ev('location.pathname');
ok(fue === ficha, 'clic en el del frente abre su ficha', fue);

b.cerrar();
console.log(fallos ? `${fallos} fallo(s)` : 'todo bien');
process.exit(fallos ? 1 : 0);
