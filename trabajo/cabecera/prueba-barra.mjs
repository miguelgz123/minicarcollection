// Prueba de la barra superior con Chrome sin ventana (CDP, sin dependencias).
// Uso: arrancar Chrome con --headless=new --remote-debugging-port=9333 y luego: node prueba-barra.mjs <carpeta_capturas>
// Comprueba en 1080, 1201, 1280, 1440 y 390 px: que la barra no desborda, que al abrir la lupa no se mueve nada,
// foco en el campo, lista bajo el campo y de su ancho, Esc, «/», clic fuera con el campo vacío e Intro.
import { writeFileSync } from 'node:fs';
const out = process.argv[2] ?? '.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const tgt = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let n = 0; const wait = new Map();
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); } });
const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async (expr) => (await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
const VK = { Escape: 27, Enter: 13, '/': 191 };
const key = async (k, code, text) => { await cmd('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text, windowsVirtualKeyCode: VK[k] }); await cmd('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: VK[k] }); };
const shot = async (name, h) => { const r = await cmd('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: await ev('innerWidth'), height: h, scale: 1 } }); writeFileSync(`${out}/${name}.png`, Buffer.from(r.result.data, 'base64')); };
const RECTS = `(() => { const q = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? [Math.round(r.left), Math.round(r.right)] : 'oculto'; };
  const h = document.querySelector('.fe-top');
  return { desborda: h.scrollWidth > h.clientWidth, logo: q('.fe-logo'), nav: q('.fe-top nav'), lupa: q('.fe-lupa'), campo: q('.fe-busca-form'), tools: q('.fe-tools'),
    expanded: document.querySelector('.fe-lupa').getAttribute('aria-expanded'), foco: document.activeElement?.className || document.activeElement?.tagName }; })()`;
await cmd('Page.enable'); await cmd('Runtime.enable');
const res = [];
for (const w of [1080, 1201, 1280, 1440, 390]) {
  await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 500 });
  await cmd('Page.navigate', { url: 'http://localhost:3210/' }); await sleep(3000);
  const antes = await ev(RECTS);
  await ev(`document.querySelector('.fe-lupa').click()`); await sleep(450);
  const abierto = await ev(RECTS);
  await cmd('Input.insertText', { text: 'sky' }); await sleep(1500);
  const lista = await ev(`(() => { const l = document.querySelector('.fe-busca-list'); const i = document.querySelector('.fe-busca input'); const a = l.getBoundingClientRect(), b = i.getBoundingClientRect();
    return { oculta: l.hidden, opciones: l.querySelectorAll('[role=option]').length, lista: [Math.round(a.left), Math.round(a.right)], campo: [Math.round(b.left), Math.round(b.right)], separacion: Math.round(a.top - b.bottom), comboExpanded: i.getAttribute('aria-expanded') }; })()`);
  await shot(`w${w}-abierto`, w < 500 ? 420 : 340);
  await key('Escape', 'Escape'); await sleep(350);
  const esc = await ev(RECTS);
  await key('/', 'Slash', '/'); await sleep(350);
  const barra = await ev(RECTS);
  // clic en una zona vacía de la barra (sin enlaces): a la derecha del campo
  const cx = w < 500 ? w - 4 : barra.campo[1] + 10;
  await cmd('Input.dispatchMouseEvent', { type: 'mousePressed', x: cx, y: 4, button: 'left', clickCount: 1 });
  await cmd('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cx, y: 4, button: 'left', clickCount: 1 });
  await sleep(350);
  const fuera = await ev(RECTS);
  fuera.clicEn = await ev(`(() => { const e = document.elementFromPoint(${cx}, 4); return e ? e.tagName + '.' + e.className + (e.closest('a, button, input, select, textarea, [tabindex]') ? ' (toma el foco)' : '') : null; })()`);
  res.push({ w, antes, abierto, lista, esc, barra, fuera });
}
await cmd('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await cmd('Page.navigate', { url: 'http://localhost:3210/' }); await sleep(3000);
await ev(`document.documentElement.classList.add('noche')`);
await ev(`document.querySelector('.fe-lupa').click()`); await sleep(400);
await cmd('Input.insertText', { text: 'skyline' }); await sleep(1500);
await shot('w1280-noche', 340);
await key('Enter', 'Enter', '\r'); await sleep(3000);
res.push({ intro: await ev('location.pathname + location.search') });
console.log(JSON.stringify(res));
ws.close();
