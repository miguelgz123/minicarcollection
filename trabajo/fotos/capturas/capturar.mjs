// Capturas de la entrega de fotos (Chrome sin ventana en 9334, servidor de desarrollo en 3210).
// node trabajo/fotos/capturas/capturar.mjs
// El CDN de Fandom (static.wikia.nocookie.net) contesta 403 a este Chrome sin ventana, así que las fotos de la wiki se
// sustituyen al vuelo por un rectángulo SVG con las medidas reales de cada foto (las de car_photos) y un rótulo. Así se
// comprueba la maqueta (pestañas, crédito, contain sin recortar ni deformar), no el aspecto de las fotos reales.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
const D = import.meta.dirname, B = 'http://localhost:3210';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const AMBAS = '70-chevelle-ss-2020-ghc78-red', SUELTA = '58-impala-2007-l0732-spectraflame-red';

const db = new DatabaseSync(path.join(D, '../../../data/app.db'), { readOnly: true });
const medidas = new Map();
for (const r of db.prepare('SELECT url, kind, width, height FROM car_photos WHERE width IS NOT NULL').all()) medidas.set(r.url.split('/revision/')[0], r);
const svg = (url) => {
  const m = medidas.get(url.split('/revision/')[0]);
  const esc = /scale-to-width-down\/(\d+)/.exec(url);
  let w = m?.width ?? 640, h = m?.height ?? 400;
  if (esc && w > +esc[1]) { h = Math.round(h * +esc[1] / w); w = +esc[1]; }
  const k = m?.kind ?? 'sin medidas';
  const col = k === 'blister' ? '#3b6fb6' : k === 'suelto' ? '#7a8b52' : '#777';
  const f = Math.max(12, Math.round(Math.min(w, h) / 9));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="${col}"/><rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="none" stroke="#fff" stroke-width="4" stroke-dasharray="14 8"/><text x="50%" y="46%" font-family="sans-serif" font-size="${f}" fill="#fff" text-anchor="middle">${k}</text><text x="50%" y="62%" font-family="sans-serif" font-size="${Math.round(f * 0.7)}" fill="#fff" text-anchor="middle">${m ? m.width + '×' + m.height : ''}</text></svg>`;
};

const tgt = await (await fetch('http://127.0.0.1:9334/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let n = 0; const wait = new Map();
const cmd = (method, params = {}) => new Promise((r) => { const id = ++n; wait.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && wait.has(m.id)) { wait.get(m.id)(m); wait.delete(m.id); return; }
  if (m.method === 'Fetch.requestPaused') {
    const body = Buffer.from(svg(m.params.request.url)).toString('base64');
    cmd('Fetch.fulfillRequest', { requestId: m.params.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/svg+xml' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body });
  }
});
const ev = async (expr) => (await cmd('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;
await cmd('Page.enable'); await cmd('Runtime.enable');
await cmd('Fetch.enable', { patterns: [{ urlPattern: '*static.wikia.nocookie.net*', requestStage: 'Request' }] });
const ver = async (url, w, noche) => {
  await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: w > 900 ? 900 : 844, deviceScaleFactor: 1, mobile: w < 500 });
  await cmd('Network.setCookie', { name: 'modo', value: noche ? 'noche' : 'dia', url });
  await cmd('Page.navigate', { url }); await sleep(3000);
  await ev('document.fonts.ready.then(() => 1)');
};
const foto = async (file, y) => {
  const W = await ev('innerWidth'), H = await ev('innerHeight');
  const r = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 72, captureBeyondViewport: true, clip: { x: 0, y, width: W, height: H, scale: W > 900 ? 0.6 : 0.8 } });
  fs.writeFileSync(file, Buffer.from(r.result.data, 'base64'));
};
const tecla = async (key, vk) => { for (const type of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: vk }); };
const imgs = (sel) => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].slice(0, 16).map((i) => (i.naturalWidth ? i.naturalWidth + 'x' + i.naturalHeight : 'x') + ':' + (i.className || '-') + ':' + getComputedStyle(i).objectFit).join(' ')`);
const arriba = (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 0; const y = Math.max(0, Math.round(e.getBoundingClientRect().top + scrollY - 70)); scrollTo(0, y); return y; })()`);
const estado = () => ev(`JSON.stringify({ foco: document.activeElement?.getAttribute('role') === 'tab' ? document.activeElement.textContent : null, tabs: [...document.querySelectorAll('[role=tab]')].map((b) => b.textContent + (b.getAttribute('aria-selected') === 'true' ? '*' : '')), credito: document.querySelector('.ff-credit')?.textContent ?? null })`);
const log = [];
async function ficha(id, w, noche, nombre, ruta = '/coche/') {
  await ver(B + ruta + id, w, noche);
  const sel = ruta === '/coche/' ? '.fc-stage img' : '.mv-stage img', caja = ruta === '/coche/' ? '.fc-grid' : '.mv-stage';
  const y = await arriba(caja); await sleep(800);
  log.push(`${nombre}: ${await imgs(sel)} ${await estado()}`);
  await foto(path.join(D, nombre + '.jpg'), y);
  const hay = await ev(`(() => { const b = document.querySelector('[role=tab][aria-selected=true]'); if (!b) return false; b.focus(); return true; })()`);
  if (hay) {
    await tecla('ArrowRight', 39); await sleep(1500);
    await arriba(caja); await sleep(400);
    log.push(`${nombre}-fuera: ${await imgs(sel)} ${await estado()}`);
    await foto(path.join(D, nombre + '-fuera.jpg'), y);
  }
}
async function grid(url, w, noche, nombre) {
  await ver(B + url, w, noche);
  const y = await arriba('main .grid, main [class*=grid]'); await sleep(2500);
  log.push(`${nombre}: ${await imgs('main img')}`);
  await foto(path.join(D, nombre + '.jpg'), y);
}
await ficha(AMBAS, 1280, true, 'ambas-1280-noche');
await ficha(AMBAS, 390, false, 'ambas-390-dia');
await ficha(AMBAS, 390, false, 'ambas-movil-390-dia', '/m/coche/');
await ficha(SUELTA, 1280, true, 'suelta-1280-noche');
await ficha(SUELTA, 390, false, 'suelta-390-dia');
await grid('/descubrir?fab=tarmac-works', 1280, true, 'descubrir-tarmac-1280-noche');
await grid('/descubrir?fab=tarmac-works', 390, false, 'descubrir-tarmac-390-dia');
await grid('/descubrir', 1280, true, 'descubrir-1280-noche');
await grid('/descubrir', 390, false, 'descubrir-390-dia');
console.log(log.join('\n'));
ws.close();
