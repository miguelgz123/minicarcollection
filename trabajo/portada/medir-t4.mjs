// Tanda 4: mide tamaños de títulos de sección, la cinta, la franja y las novedades de la portada (sin sesión).
import { abrir, sleep } from './cdp.mjs';
const b = await abrir();
for (const [w, noche] of [[1280, true], [390, false]]) {
  await b.ver('http://localhost:3210/', w, w < 500 ? 844 : 900, { noche });
  console.log(w, JSON.stringify(await b.ev(`(() => {
    const fs = (el) => el ? getComputedStyle(el).fontSize + ' ' + getComputedStyle(el).fontFamily.slice(0, 20) : null;
    const h2 = [...document.querySelectorAll('.mk h2')].map((h) => h.textContent.slice(0, 22) + ': ' + fs(h));
    const how = document.querySelector('.mine-how');
    const tick = document.querySelector('.mk-tick > strong'), fab = document.querySelector('.mk-fab'), first = document.querySelector('.mk-fab li a');
    return { h2, eyebrow: how && fs(how.querySelector('.eyebrow')), eyeOtros: [...document.querySelectorAll('.mk .eyebrow')].map(fs),
      tickMark: !!tick.querySelector('.e-mark'), tickColor: getComputedStyle(tick).color, markColor: getComputedStyle(tick.querySelector('.e-mark i')).backgroundColor,
      fabStrong: !!fab.querySelector(':scope > strong'), fabAria: fab.getAttribute('aria-label'), fabLeft: Math.round(fab.getBoundingClientRect().left), firstLeft: Math.round(first.getBoundingClientRect().left), fabW: Math.round(fab.getBoundingClientRect().width),
      dots: document.querySelector('.fe-news-sl .sl-dots') ? getComputedStyle(document.querySelector('.fe-news-sl .sl-dots')).display : 'no hay', feAll: !!document.querySelector('.fe-all'),
      arrows: [...document.querySelectorAll('.fe-news-sl :is(.sl-prev,.sl-next)')].map((a) => getComputedStyle(a).display),
      tabs: [...document.querySelectorAll('.es-tabs [role=tab]')].map((x) => x.textContent), sw: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  })()`)));
}
b.cerrar(); process.exit(0);
