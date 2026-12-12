// Recorrido del carrito en dev con la cuenta demo y capturas reducidas: node flujo.mjs (desde trabajo/carrito, con
// Chrome sin ventana en 9334). Aparta dos anuncios de vendedores distintos, pasa por caja, comprueba los tratos y al
// final los cancela desde el trato para dejar los anuncios de la base de demo como estaban.
import fs from 'node:fs';
import { abrir, sleep } from '../portada/cdp.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3210';
fs.mkdirSync('capturas', { recursive: true });
const b = await abrir();
const log = (k, v) => console.log(k, typeof v === 'string' ? v : JSON.stringify(v));
const esperar = async (expr, ms = 15000) => { for (let t = 0; t < ms; t += 250) { if (await b.ev(expr)) return true; await sleep(250); } return false; };

// 1. Sin sesión: el botón del carrito lleva a entrar y vuelve a la página.
await b.ver(`${BASE}/mercado`, 1280, 900);
await b.ev(`document.querySelector('.sp-acts button.cart-ico')?.click()`);
await esperar(`location.pathname === '/login'`);
log('sin sesión →', await b.ev('location.pathname + location.search'));

// 2. Entrar como demo.
await b.ver(`${BASE}/login?next=/mercado`, 1280, 900);
await b.ev(`(() => { const f = [...document.forms].find((f) => f.username);
  const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  set(f.username, 'demo'); set(f.password, 'demo1234'); f.requestSubmit(); })()`);
await esperar(`location.pathname === '/mercado'`);
await sleep(1500);
log('tras entrar', await b.ev(`({ path: location.pathname, cart: document.querySelector('.fe-cart')?.getAttribute('aria-label') })`));

// 3. Apartar dos anuncios de vendedores distintos desde las tarjetas (el vendedor se lee de la ficha del anuncio).
const cards = await b.ev(`[...document.querySelectorAll('.sp-acts')].map((a) => ({ l: Number(a.querySelector('a.sp-buy')?.href.match(/l=(\\d+)/)?.[1]), name: a.querySelector('button.cart-ico')?.getAttribute('aria-label') }))`);
log('tarjetas con acciones', cards.length);
const elegidos = []; const vistos = new Set();
for (const c of cards.slice(0, 12)) {
  const s = await (await fetch(`${BASE}/anuncio/${c.l}`)).text();
  const seller = s.match(/href="\/u\/([^"]+)"/)?.[1];
  if (seller && !vistos.has(seller)) { vistos.add(seller); elegidos.push({ ...c, seller }); }
  if (elegidos.length === 2) break;
}
log('elegidos', elegidos);
for (const e of elegidos) {
  await b.ev(`document.querySelector('.sp-acts a.sp-buy[href$="l=${e.l}"]').parentElement.querySelector('button.cart-ico').click()`);
  await esperar(`document.querySelector('.sp-acts a.sp-buy[href$="l=${e.l}"]').parentElement.querySelector('button.cart-ico.on')`);
}
await sleep(800);
log('tras apartar', await b.ev(`({ on: document.querySelectorAll('.sp-acts .cart-ico.on').length, badge: document.querySelector('.fe-cart b')?.textContent, label: document.querySelector('.fe-cart')?.getAttribute('aria-label') })`));
await b.ev(`scrollTo(0, 0)`);
await b.foto('capturas/1-mercado-1280-dia.jpg');

// 4. Carrito (móvil, noche).
await b.ver(`${BASE}/carrito`, 390, 844, { noche: true });
log('carrito', await b.ev(`({ grupos: document.querySelectorAll('.cr-group').length, lineas: document.querySelectorAll('.cr-line').length, total: document.querySelector('.cr-total')?.innerText, sw: document.documentElement.scrollWidth })`));
await b.foto('capturas/2-carrito-390-noche.jpg', { h: Math.min(1400, await b.ev('document.documentElement.scrollHeight')) });

// 5. Caja: revisar y confirmar.
await b.ver(`${BASE}/carrito/caja`, 1280, 900);
log('caja', await b.ev(`({ lineas: document.querySelectorAll('.cr-line').length, boton: [...document.querySelectorAll('button')].find((x) => /Confirmar/.test(x.innerText))?.innerText })`));
await b.ev(`[...document.querySelectorAll('button')].find((x) => /Confirmar/.test(x.innerText)).click()`);
await esperar(`location.search.includes('pedidos=')`);
await sleep(1200);
const pedidos = await b.ev(`[...document.querySelectorAll('a[href^="/tratos/"]')].map((a) => a.getAttribute('href'))`);
log('pedidos', { url: await b.ev('location.pathname + location.search'), pedidos, badge: await b.ev(`document.querySelector('.fe-cart b')?.textContent ?? null`) });
await b.foto('capturas/3-caja-hecha-1280-dia.jpg', { h: Math.min(1100, await b.ev('document.documentElement.scrollHeight')) });

// 6. Cada trato: aviso de la caja en el chat, estado reservado; luego se cancela para devolver el anuncio a la venta.
for (const p of [...new Set(pedidos)]) {
  await b.ver(`${BASE}${p}`, 1280, 900);
  log(p, await b.ev(`({ aviso: [...document.querySelectorAll('*')].some((n) => n.childElementCount === 0 && /desde la caja/.test(n.textContent)), cancelar: !!document.querySelector('input[name=step][value=cancel]') })`));
  await b.ev(`document.querySelector('input[name=step][value=cancel]')?.form.requestSubmit()`);
  await sleep(2500);
}
// 7. El anuncio vuelve a estar a la venta y no queda en el carrito.
for (const e of elegidos) log(`anuncio ${e.l}`, await (await fetch(`${BASE}/anuncio/${e.l}`)).text().then((s) => (/Comprar/.test(s) ? 'a la venta' : 'no disponible')));
b.cerrar();
