// Mide la barra superior: anchos de cada bloque y si desborda o salta de línea. Uso: node medir-barra.mjs [url]
import { abrir } from './cdp.mjs';
const url = process.argv[2] ?? 'http://localhost:3210/';
const b = await abrir();
const out = [];
for (const w of (process.argv[3] ?? "861,900,1024,1100,1101,1201,1280,1440,860,390").split(",").map(Number)) {
  await b.ver(url, w, 700);
  out.push(await b.ev(`(() => { const h = document.querySelector('.fe-top'); const r = (s) => { const e = h.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return x.width ? [Math.round(x.left), Math.round(x.right), Math.round(x.height)] : 'oculto'; };
    const kids = [...h.children].map((e) => e.getBoundingClientRect()); const sola = kids.every((k) => Math.abs(k.top + k.height / 2 - (kids[0].top + kids[0].height / 2)) < 3);
    const nombre = h.querySelector('.fe-word'); const nr = nombre?.getBoundingClientRect();
    const solapes = []; const els = [...h.querySelectorAll('.fe-logo, nav a, .fe-lupa, .fe-tools > *')].filter((e) => e.getBoundingClientRect().width);
    for (let i = 1; i < els.length; i++) { const a = els[i - 1].getBoundingClientRect(), c = els[i].getBoundingClientRect(); if (c.left < a.right - 0.5 && c.top < a.bottom && a.top < c.bottom) solapes.push(els[i - 1].className + ' | ' + els[i].className); }
    return { w: innerWidth, desborda: h.scrollWidth > h.clientWidth, unaLinea: sola, nombre: nr && nr.width ? [Math.round(nr.left), Math.round(nr.right), Math.round(nr.height)] : 'oculto', nombreTexto: nombre?.textContent,
      logo: r('.fe-logo'), casa: r('.fe-home'), nav: r('nav'), lupa: r('.fe-lupa'), busca: r('.fe-busca'), tools: r('.fe-tools'), solapes }; })()`));
}
console.log(out.map((o) => JSON.stringify(o)).join('\n'));
b.cerrar();
