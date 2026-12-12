// Capturas reducidas del Mercado de valores (/tendencias): node capturar-valores.mjs [base] [puerto]
// (desde trabajo/historial, con un Chrome sin ventana y --remote-debugging-port). 1280 noche y 390 día.
// Comprueba además: sin desbordamiento horizontal, nº de tarjetas, con ventas / sin ventas, minigráficos y enlaces.
import { abrir } from '../portada/cdp.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3210';
const b = await abrir(Number(process.argv[3] ?? 9334));
const casos = [
  { w: 1280, h: 1100, noche: true, file: 'valores-1280-noche.jpg' },
  { w: 390, h: 1400, noche: false, file: 'valores-390-dia.jpg' },
];
const medir = `JSON.stringify((() => {
  const cards = [...document.querySelectorAll('.ma-list .grid .card')];
  return {
    sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    noche: document.documentElement.classList.contains('noche'),
    linea: document.querySelector('.pg-head p, [role=status]')?.innerText,
    tarjetas: cards.length,
    conVentas: cards.filter((c) => c.querySelector('.mv-foot')).length,
    sinVentas: cards.filter((c) => /Sin ventas todavía|No sales yet/.test(c.innerText)).length,
    minis: document.querySelectorAll('.ma-list .grid .mv-spark').length,
    aHistorial: cards.filter((c) => /\\/historial$/.test(c.querySelector('a')?.getAttribute('href') ?? '')).length,
    ultimas: document.querySelectorAll('.mv-ult li').length,
    aviso: !!document.querySelector('.hv-demo'),
    orden: document.querySelector('select[name=sort]')?.selectedOptions[0]?.innerText,
  };
})())`;
for (const c of casos) {
  await b.ver(`${BASE}/tendencias`, c.w, c.h, { noche: c.noche, menos: true });
  console.log(c.file, await b.ev(medir));
  await b.foto(`capturas/${c.file}`);
}
// Otros estados, sin captura.
for (const q of ['?vendidos=1', '?sort=ventas', '?ver=ventas', '?q=zzzzqqq&vendidos=1']) {
  await b.ver(`${BASE}/tendencias${q}`, 1280, 900, {});
  console.log(q, await b.ev(`JSON.stringify({ linea: document.querySelector('[role=status], .pg-head p')?.innerText,
    tarjetas: document.querySelectorAll('.ma-list .grid .card').length, filas: document.querySelectorAll('table tbody tr').length,
    vacio: document.querySelector('.empty')?.innerText?.slice(0, 80) ?? null, sw: document.documentElement.scrollWidth })`));
}
b.cerrar();
