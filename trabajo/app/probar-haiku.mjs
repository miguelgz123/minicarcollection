// Prueba real del reconocimiento por foto, con el mismo camino que /escaner/foto: limpiar el JPEG, preguntar a
// Claude Haiku y buscar en el catálogo. Solo fotos del usuario (trabajo/foto/muestra), ya reducidas a 1.000 px.
// Uso: node --env-file=.env.local trabajo/app/probar-haiku.mjs <foto1.jpg> [foto2.jpg] [foto3.jpg]
// Nunca imprime la clave. Como mucho 3 fotos por ejecución.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { askClaude, cleanJpeg, rankCars } from '../../lib/escaner.mjs';

const key = process.env.ANTHROPIC_API_KEY;
if (!key) { console.error('Falta ANTHROPIC_API_KEY'); process.exit(1); }
const fotos = process.argv.slice(2, 5);
const db = new DatabaseSync(path.join(import.meta.dirname, '../../data/app.db'), { readOnly: true });
const out = [];
for (const f of fotos) {
  const raw = fs.readFileSync(f);
  const clean = cleanJpeg(raw);
  if (!clean) { out.push({ foto: path.basename(f), error: 'no es JPEG' }); continue; }
  const t0 = Date.now();
  try {
    const { visto, usage } = await askClaude(clean.jpeg, { key });
    const ids = rankCars(db, visto);
    out.push({ foto: path.basename(f), lado: `${clean.width}x${clean.height}`, bytes_antes: raw.length, bytes_limpia: clean.jpeg.length, segundos: (Date.now() - t0) / 1000, visto, ids, usage });
  } catch (e) {
    out.push({ foto: path.basename(f), error: e?.code ?? String(e) });
  }
}
db.close();
const dest = path.join(import.meta.dirname, 'prueba-haiku.json');
fs.writeFileSync(dest, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out.map((r) => ({ foto: r.foto, error: r.error, code: r.visto?.toy_number, names: r.visto?.names, ids: r.ids, usage: r.usage, s: r.segundos }))));
