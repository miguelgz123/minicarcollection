// Uso (desde esta carpeta): node --import ./reg.mjs mide.mjs <raíz del proyecto>. Lee data/app.db y aplica las migraciones que falten.
// Mide las búsquedas del catálogo sobre la base real (DATA_DIR = carpeta de data/app.db). Uso: node --import reg.mjs mide.mjs <raiz>
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
process.chdir(root);
const q = await import(pathToFileURL(path.join(root, 'lib/queries.ts')).href);
const casos = [
  ['vacío', {}], ['kind=car (portada de descubrir)', { kind: 'car' }], ['kind=car q=hot wheels', { kind: 'car', q: 'hot wheels' }], ['kind=car q=a', { kind: 'car', q: 'a' }], ['q=ferrari', { q: 'ferrari' }], ['q=matchbox mustang', { q: 'matchbox mustang' }], ['q=porsche 911', { q: 'porsche 911' }],
  ['q=a', { q: 'a' }], ['q=red', { q: 'red' }], ['fab=Tomica', { maker: 'Tomica' }], ['fab=Matchbox q=ford', { maker: 'Matchbox', q: 'ford' }],
  ['fab=Kaido House', { maker: 'Kaido House' }], ['q=tomica', { q: 'tomica' }], ['q=hot wheels', { q: 'hot wheels' }], ['q=car', { q: 'car' }],
  ['sort=price', { sort: 'price' }], ['year=2020', { year: 2020 }],
];
const fns = Object.keys(q).filter((k) => ['searchModels', 'searchCars'].includes(k));
const rows = [];
for (const fn of fns) for (const [name, f] of casos) {
  try { q[fn]({ ...f }); } catch (e) { rows.push({ fn, name, error: String(e.message).slice(0, 80) }); continue; }
  const ts = [];
  for (let i = 0; i < 5; i++) { const t0 = performance.now(); const r = q[fn]({ ...f }); ts.push(performance.now() - t0); if (i === 0) var tot = r?.total ?? r?.length; }
  ts.sort((a, b) => a - b);
  rows.push({ fn, name, total: tot, mediana_ms: +ts[2].toFixed(1), max_ms: +ts[4].toFixed(1) });
}
console.table(rows);
const mc = q.makerCounts?.(); if (mc) console.log(mc.map((m) => `${m.name}:${m.n}`).join(' '));
