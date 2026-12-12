import { abrir, sleep } from '../../portada/cdp.mjs';
const c = await abrir(9334);
await c.ver('http://localhost:3210/coche/70-chevelle-ss-2020-ghc78-red', 1280, 900, { noche: true });
await sleep(4000);
console.log(await c.ev(`JSON.stringify([...document.querySelectorAll('.fc-stage *')].map(e => e.tagName + '.' + (e.getAttribute('class')||'') + (e.tagName==='IMG' ? ' ' + e.src.slice(0,140) + ' nw=' + e.naturalWidth : '')))`));
console.log(await c.ev(`new Promise(r => { const i = new Image(); i.referrerPolicy = 'no-referrer'; i.onload = () => r('load ' + i.naturalWidth); i.onerror = (e) => r('error'); i.src = document.querySelector('[role=tab]') ? 'https://static.wikia.nocookie.net/hotwheels/images/5/5b/Image_Not_Available.jpg/revision/latest' : ''; setTimeout(() => r('timeout'), 10000); })`));
c.cerrar();
