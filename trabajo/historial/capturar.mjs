// Capturas reducidas del historial de ventas: node capturar.mjs (desde trabajo/historial, con Chrome sin ventana en 9334).
// 1280 día con velas y 390 noche con línea; pasa el ratón / toca una vela o punto para que salga la etiqueta.
import { abrir, sleep } from '../portada/cdp.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3210';
const CAR = 'porsche-911-gt3-2023-hkc44-shark-blue';
const b = await abrir();
const casos = [
  { w: 1280, h: 900, noche: false, q: '?vista=velas', file: 'historial-1280-dia-velas.jpg', touch: false },
  { w: 390, h: 844, noche: true, q: '', file: 'historial-390-noche-linea.jpg', touch: true },
];
for (const c of casos) {
  await b.ver(`${BASE}/coche/${CAR}/historial${c.q}`, c.w, c.h, { noche: c.noche, menos: true });
  const m = await b.ev(`(() => {
    const svg = [...document.querySelectorAll('.hv-svg')].find((s) => s.getBoundingClientRect().width > 0);
    const hits = svg ? [...svg.querySelectorAll('.hv-hit')] : [];
    const el = hits[Math.floor(hits.length * 0.6)]?.querySelector('circle, rect:last-child');
    const r = el?.getBoundingClientRect();
    const top = document.querySelector('.hv-page').getBoundingClientRect().top + scrollY;
    return { hits: hits.length, svgW: Math.round(svg?.getBoundingClientRect().width ?? 0), x: r ? r.left + r.width / 2 : 0, y: r ? r.top + r.height / 2 : 0,
      sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, noche: document.documentElement.classList.contains('noche'), top };
  })()`);
  // En el móvil se baja hasta el resumen para que quepa el gráfico; la captura es solo de la ventana (la etiqueta se
  // cierra si se agranda la página para capturarla entera).
  const dy = c.touch ? await b.ev(`Math.round(document.querySelector('.hv-figs').getBoundingClientRect().top - 8)`) : 0;
  if (dy) await b.ev(`scrollTo(0, ${dy})`);
  await sleep(300);
  if (c.touch) {
    await b.cmd('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await b.cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: m.x, y: m.y - dy }] });
    await b.cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } else await b.cmd('Input.dispatchMouseEvent', { type: 'mouseMoved', x: m.x, y: m.y });
  await sleep(400);
  const tip = await b.ev(`document.querySelector('.chart-tip')?.innerText ?? null`);
  const r = await b.cmd('Page.captureScreenshot', { format: 'jpeg', quality: 72, clip: { x: 0, y: dy, width: c.w, height: c.h, scale: c.w > 900 ? 0.6 : 0.8 } });
  (await import('node:fs')).writeFileSync(`capturas/${c.file}`, Buffer.from(r.result.data, 'base64'));
  console.log(c.file, JSON.stringify({ ...m, tip }));
}
// Sin ventas
await b.ver(`${BASE}/coche/0032-roadster-2002-53825-black-w-black-roof/historial`, 1280, 700, {});
console.log('sin ventas:', await b.ev(`JSON.stringify({ msg: document.querySelector('.hv-empty')?.innerText, svg: document.querySelectorAll('.hv-svg').length })`));
b.cerrar();
