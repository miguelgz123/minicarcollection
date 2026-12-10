// Genera data/catalog/<marca>/FUENTE.md a partir de la base local y del sondeo de licencias.
// Uso (desde la raíz del proyecto): node trabajo/marcas/fuentes.mjs
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { MARCAS } from '../../scripts/catalog/marcas.mjs';
const db = new DatabaseSync('data/app.db', { readOnly: true });
const sondeo = new Map(fs.readFileSync('trabajo/marcas/sondeo-2026-12-09.ndjson', 'utf8').trim().split('\n').map((l) => JSON.parse(l)).map((o) => [o.host, o]));
const REEXTRAIDAS = ['maisto', 'matchbox', 'majorette', 'm2'];
const NOTAS = {
  matchbox: 'Tablas «Versions» de las páginas de cada casting, como en Hot Wheels. 2.386 fichas son de otras escalas o productos y van a «otros». Revisión del 2026-12-10: las variables de plantilla sin expandir ({{PAGENAME}}) se resuelven con el título de la página (2 nombres, 2 modelos y 4 series) y las 77 series «List of …» (índices de la wiki, no series) quedan vacías.',
  maisto: 'La wiki no da escala por ficha: la columna `scale` queda vacía. Solo 3 fichas tienen una referencia limpia. Revisión del 2026-12-10: 291 fichas salían con el nombre «PAGENAME» (variable de plantilla sin expandir); ahora el extractor la resuelve con el título de la página (341 nombres y 69 modelos corregidos). No se excluye ninguna.',
  inno64: 'Wiki pequeña (24 artículos): tablas de lanzamientos. Toda la línea es 1:64 (escala del perfil).',
  majorette: 'Wiki pequeña (44 artículos). Revisión del 2026-12-10: 23 fichas tenían como serie el título de la página («List of 1976 …»), que es un índice de la wiki y no una serie: la serie queda vacía. Pendiente: en algunas fichas el año puede ser el de la página índice y no el del modelo (hallazgo 7 de la revisión, sin corregir).',
  minigt: 'Una página por modelo con su decoración: el casting incluye la decoración, así que cada ficha es su propio modelo en /descubrir.',
  tarmac: 'Una página por modelo. La referencia (T64-…, T43-…, T18-…) da la escala; las de 1:43 y 1:18 van a «otros».',
  m2: 'El extractor solo saca 109 fichas de las 1.572 páginas: la mayoría de páginas no tiene ni ficha ni tabla que se pueda leer de forma fiable. Queda para mejorar. Revisión del 2026-12-10: el extractor leía la línea «Related:» de la página, así que 31 fichas salían con la referencia de otra ficha como nombre o como serie. 24 se corrigen con la cabecera de la página; 7 no tienen la serie enlazada y se excluyen (31500-S14, 31500-S15, 32500-S05, 32500-S55, 32500-S56, 63800-S01, 63800-S02). Antes eran 116.',
  tomica: 'Una página por modelo. Pocas fichas traen referencia (1.264) y escala; las escalas de bolsillo (1:55, 1:60…) se quedan como coches.',
};
for (const [key, p] of Object.entries(MARCAS)) {
  const s = sondeo.get(p.host);
  const q = (w) => db.prepare(`SELECT COUNT(*) n FROM cars WHERE maker = ? AND added_by IS NULL ${w}`).get(p.marca).n;
  const nd = fs.readFileSync(`data/catalog/${key}/versions.ndjson`, 'utf8').trim().split('\n').length;
  const yr = db.prepare('SELECT MIN(year) a, MAX(year) b FROM cars WHERE maker = ? AND added_by IS NULL').get(p.marca);
  const script = p.modo === 'fichas' ? 'scrape-fichas' : 'scrape';
  const md = `# ${p.marca} · fuente del catálogo

| | |
|---|---|
| Fuente | ${s?.sitename ?? p.host} · https://${p.host} (API pública de MediaWiki, \`/api.php\`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en \`meta=siteinfo&siprop=rightsinfo\` de la wiki${s ? ` («${s.licence}», ${s.licenceUrl})` : ''} y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | ${s ? `${s.articles} artículos, ${s.pages} páginas` : 'sin dato'} |
| Descarga | 2026-12-09 · \`node scripts/catalog/${script}.mjs --marca=${key}\` (una petición cada vez, con pausa y User-Agent genérico)${REEXTRAIDAS.includes(key) ? '; vuelta a extraer sin red el 2026-12-10 desde la copia de la descarga' : ''} |
| Filas descargadas | ${nd} (\`versions.ndjson\`) |
| Fichas importadas | ${q('')} (importación del 2026-12-10, \`node scripts/import-catalog.mjs --marca=${key}\`) |
| Clase | ${q("AND kind = 'car'")} coches · ${q("AND kind = 'other'")} otros productos · ${q("AND kind = 'monster'")} monster trucks |
| Con foto enlazada | ${q('AND image_url IS NOT NULL')} |
| Con referencia del fabricante | ${q('AND maker_ref IS NOT NULL')} |
| Años | ${yr.a ?? '–'}–${yr.b ?? '–'} |
| Precio | Sin estimación (0): el modelo de demostración de \`lib/pricing.mjs\` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

${NOTAS[key] ?? ''}

Atribución en la web: cada ficha enlaza a su página de origen y dice «${p.marca} Wiki · CC BY-SA 3.0» (\`app/coche/[id]/page.tsx\`).
`;
  fs.writeFileSync(`data/catalog/${key}/FUENTE.md`, md);
  console.log(key, q(''));
}
