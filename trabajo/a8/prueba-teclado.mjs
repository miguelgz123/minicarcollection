// Prueba de la lógica de A8 (barra inferior con teclado) sobre el TabBar.tsx real, sin navegador:
// transpila el componente con TypeScript, cambia React/Next/DOM por dobles mínimos y simula foco y teclado.
// Uso: node trabajo/a8/prueba-teclado.mjs
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(raiz, 'package.json'));
// TypeScript 7 no trae API de JavaScript: se transpila con el SWC que lleva Next.
const swc = require('next/dist/build/swc');
await swc.loadBindings();
const src = readFileSync(path.join(raiz, 'components/estilos/TabBar.tsx'), 'utf8');
const js = (await swc.transform(src, { jsc: { parser: { syntax: 'typescript', tsx: true }, target: 'es2022', transform: { react: { runtime: 'automatic' } } }, module: { type: 'commonjs' } })).code;

// ---- DOM mínimo ----
class Objetivo {
  constructor() { this.l = {}; }
  addEventListener(t, f) { (this.l[t] ||= []).push(f); }
  removeEventListener(t, f) { this.l[t] = (this.l[t] || []).filter((g) => g !== f); }
  emite(t, e = {}) { for (const f of this.l[t] || []) f({ type: t, ...e }); }
}
class HTMLElement { constructor(o = {}) { Object.assign(this, { disabled: false, readOnly: false, isContentEditable: false }, o); } }
class HTMLInputElement extends HTMLElement { constructor(type = 'text', o) { super(o); this.type = type; } }
class HTMLTextAreaElement extends HTMLElement {}
class HTMLSelectElement extends HTMLElement {}
class HTMLButtonElement extends HTMLElement {}
Object.assign(globalThis, { HTMLElement, HTMLInputElement, HTMLTextAreaElement, HTMLSelectElement });

const documento = new Objetivo();
documento.documentElement = { dataset: {} };
documento.body = new HTMLElement();
documento.activeElement = documento.body;
const vv = new Objetivo();
Object.assign(vv, { height: 740, scale: 1 });
globalThis.document = documento;
globalThis.window = { visualViewport: vv, innerWidth: 375, innerHeight: 740 };
// navigator: Node ya lo trae; el efecto del service worker solo actúa en producción.

// ---- React/Next mínimos: los efectos se ejecutan al momento ----
let efectos = [];
const stubs = {
  react: { useEffect: (f) => efectos.push(f), useRef: (v) => ({ current: v }) },
  'react/jsx-runtime': { jsx: () => null, jsxs: () => null },
  'next/link': { default: () => null },
  'next/navigation': { usePathname: () => '/tratos/1' },
  '@/components/i18n': { useI18n: () => ({ t: (s) => s }) },
};
const mod = { exports: {} };
new Function('require', 'module', 'exports', 'process', js)((n) => stubs[n], mod, mod.exports, { env: { NODE_ENV: 'test' } });
mod.exports.TabBar({ logged: true, garage: '/garaje', unread: 0 });
const limpiezas = efectos.map((f) => f()).filter((f) => typeof f === 'function');

// ---- utilidades ----
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const oculta = () => 'teclado' in documento.documentElement.dataset;
const enfoca = (el) => { const antes = documento.activeElement; if (antes !== documento.body) documento.emite('focusout', { target: antes }); documento.activeElement = el; documento.emite('focusin', { target: el }); };
const desenfoca = () => { const antes = documento.activeElement; documento.activeElement = documento.body; documento.emite('focusout', { target: antes }); };
const teclado = (px) => { vv.height = 740 - px; vv.emite('resize'); };
let fallos = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'OK  ' : 'FALLA'} ${msg}`); if (!cond) fallos++; };

// ---- casos ----
ok(!oculta(), 'al cargar, la barra se ve');
for (const [nombre, el] of [
  ['input text', new HTMLInputElement('text')], ['input email', new HTMLInputElement('email')], ['input number', new HTMLInputElement('number')],
  ['input password', new HTMLInputElement('password')], ['input search', new HTMLInputElement('search')], ['textarea', new HTMLTextAreaElement()],
  ['select', new HTMLSelectElement()], ['contenteditable', new HTMLElement({ isContentEditable: true })],
]) {
  enfoca(el); ok(oculta(), `foco en ${nombre}: barra oculta`);
  desenfoca(); await espera(200); ok(!oculta(), `sin foco tras ${nombre}: barra visible`);
}
for (const [nombre, el] of [['checkbox', new HTMLInputElement('checkbox')], ['radio', new HTMLInputElement('radio')], ['submit', new HTMLInputElement('submit')],
  ['button', new HTMLButtonElement()], ['input readonly', new HTMLInputElement('text', { readOnly: true })], ['input disabled', new HTMLInputElement('text', { disabled: true })]]) {
  enfoca(el); ok(!oculta(), `foco en ${nombre}: barra visible`); desenfoca(); await espera(200);
}

// paso de un campo a otro: no parpadea
const a = new HTMLInputElement('text'), b = new HTMLTextAreaElement();
enfoca(a); await espera(20);
documento.emite('focusout', { target: a }); await espera(40); ok(oculta(), 'entre focusout y el siguiente focusin (40 ms) sigue oculta');
documento.activeElement = b; documento.emite('focusin', { target: b }); await espera(200); ok(oculta(), 'pasar de un campo a otro: sigue oculta, sin parpadeo');

// refuerzo visualViewport: el teclado se cierra sin quitar el foco (atrás en Android)
teclado(300); ok(oculta(), 'teclado abierto (pantalla 300 px más baja): oculta');
teclado(0); ok(!oculta(), 'teclado cerrado con el campo aún enfocado: la barra vuelve');
teclado(300); ok(oculta(), 'se vuelve a abrir el teclado: oculta otra vez');
teclado(56); ok(!oculta(), 'solo la barra de direcciones (56 px): no cuenta como teclado');
desenfoca(); await espera(200); teclado(0); ok(!oculta(), 'sin foco: visible');

// teclado físico (tableta): sin encoger la pantalla, manda el foco
enfoca(new HTMLInputElement('text')); ok(oculta(), 'sin encoger la pantalla (teclado físico): oculta mientras hay foco');
desenfoca(); await espera(200);

// girar el teléfono con el teclado abierto: no se fía de la medida vieja
enfoca(new HTMLInputElement('text')); teclado(300);
window.innerWidth = 740; vv.height = 360; vv.emite('resize'); ok(oculta(), 'girar con el teclado abierto: sigue oculta');
desenfoca(); await espera(200); window.innerWidth = 375; vv.height = 740; vv.emite('resize');

// cambio de página con el campo eliminado sin focusout
// (React vuelve a ejecutar el efecto de [path] al navegar: es el segundo efecto registrado, tras el principal de useTeclado)
enfoca(new HTMLInputElement('search')); documento.activeElement = documento.body;
ok(oculta(), 'campo eliminado sin focusout: aún oculta antes de navegar');
efectos[1](); ok(!oculta(), 'al cambiar de página sin campo con foco: la barra vuelve');

// limpieza: al desmontar, quita la marca
enfoca(new HTMLInputElement('text')); limpiezas.forEach((f) => f()); ok(!oculta(), 'al desmontar la barra se quita la marca');

console.log(fallos ? `\n${fallos} fallos` : '\nTodo bien');
process.exit(fallos ? 1 : 0);
