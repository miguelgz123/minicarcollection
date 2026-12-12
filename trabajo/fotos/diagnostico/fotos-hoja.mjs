import { abrir, sleep } from '../../portada/cdp.mjs';
const b = await abrir(9334);
await b.cmd('Network.enable'); await b.cmd('Network.setUserAgentOverride', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' });
await b.ver('file:///C:/Users/Miguel/sistema/proyectos/hotwheels/trabajo/fotos/diagnostico/hoja.html', 1100, 1500);
for (const [m, n] of process.argv.slice(2).map((s) => s.split(':'))) {
  const y = await b.ev(`(()=>{const d=[...document.querySelectorAll('div.m')].filter(e=>e.textContent.startsWith('${m} '));const e=d[${n||0}];e.scrollIntoView();return scrollY})()`);
  await sleep(6000);
  await b.foto(`trabajo/fotos/diagnostico/hoja-${m}-${n||0}.jpg`, { y, h: 1500 });
}
b.cerrar();
