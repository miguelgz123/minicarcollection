// Mide la búsqueda del catálogo con las mismas funciones que usa /catalogo (lib/queries.ts).
// Uso: DATA_DIR=<carpeta con app.db> node --import ./trabajo/servidor/ts-hook.mjs trabajo/servidor/medir-busqueda.mjs
// Una «petición» = kindCounts + searchModels (+ searchCars si sale un solo modelo), como en app/catalogo/page.tsx.
const { kindCounts, searchModels, searchCars } = await import('../../lib/queries.ts');
const { db } = await import('../../lib/db.ts');

const casos = {
  'sin filtros (portada del catálogo)': { kind: 'car' },
  'texto «skyline»': { q: 'skyline', kind: 'car' },
  'texto «ford mustang»': { q: 'ford mustang', kind: 'car' },
  'texto corto «a»': { q: 'a', kind: 'car' },
  'color rojo': { kind: 'car', colour: 'rojo' },
  'texto «porsche» + color rojo': { q: 'porsche', kind: 'car', colour: 'rojo' },
  'año 2020': { kind: 'car', year: 2020 },
  'década 1970 + con foto': { kind: 'car', decade: 1970, img: true },
  'marca Ford': { kind: 'car', brand: 'Ford' },
  'país Malasia, página 20': { kind: 'car', country: 'my', page: 20 },
  'en venta': { kind: 'car', selling: true },
  'mi garaje: lo que tengo (usuario 1)': { kind: 'car', userId: 1, mine: 'tengo' },
  'mi garaje: lo que me falta (usuario 1)': { kind: 'car', userId: 1, mine: 'falta' },
  'mi lista de deseos (usuario 1)': { kind: 'car', userId: 1, mine: 'deseo' },
  'versiones, sin filtros, página 50': { kind: 'car', versiones: true, page: 50 },
  'versiones, texto «camaro»': { kind: 'car', q: 'camaro', versiones: true },
  'modelo «Twin Mill» (versiones)': { casting: 'Twin Mill', versiones: true },
};

function peticion(f) {
  const { versiones, ...filtros } = f;
  if (filtros.kind) kindCounts(filtros);
  if (versiones) return searchCars(filtros).total;
  const g = searchModels(filtros);
  return g.total > 1 ? g.total : searchCars(filtros).total;
}

const filas = [];
for (const [nombre, f] of Object.entries(casos)) {
  const t0 = performance.now();
  const total = peticion(f);
  const frio = performance.now() - t0;
  const ts = [];
  for (let i = 0; i < 7; i++) { const t = performance.now(); peticion(f); ts.push(performance.now() - t); }
  ts.sort((a, b) => a - b);
  filas.push({ caso: nombre, resultados: total, 'primera (ms)': +frio.toFixed(1), 'mediana (ms)': +ts[3].toFixed(1), 'peor (ms)': +ts[6].toFixed(1) });
}
console.table(filas);
const peor = Math.max(...filas.map((r) => r['peor (ms)']));
console.log(`Versión del esquema: ${db.prepare('PRAGMA user_version').get().user_version} · peor tiempo repetido: ${peor.toFixed(1)} ms · objetivo < 150 ms: ${peor < 150 ? 'CUMPLE' : 'NO CUMPLE'}`);
