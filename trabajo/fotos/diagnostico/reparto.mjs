// Sin red: cuántos modelos reciben más de una foto y por qué vía (para afinar repartir()).
import path from 'node:path'; import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fotosDePagina, repartir, tituloDeUrl } from '../../../scripts/catalog/lib-fotos.mjs';
import { clasificar } from '../../../lib/fotos.mjs';
const ROOT = path.resolve('.');
const db = new DatabaseSync(path.join(ROOT, 'data/app.db'), { readOnly: true });
const marcas = { 'Hot Wheels': 'data/catalog', Matchbox: 'data/catalog/matchbox', Tomica: 'data/catalog/tomica', 'Mini GT': 'data/catalog/minigt', 'Tarmac Works': 'data/catalog/tarmac', 'M2 Machines': 'data/catalog/m2', Maisto: 'data/catalog/maisto' };
for (const [m, dir] of Object.entries(marcas)) {
  const txt = new Map();
  const d = path.join(dir, 'raw/pages');
  for (const f of fs.readdirSync(d)) for (const p of JSON.parse(fs.readFileSync(path.join(d, f))).pages) txt.set(p.title, p.text);
  const cars = db.prepare('select id, source_url, image_wiki, toy_number from cars where maker=? and added_by is null').all(m);
  const by = new Map(); for (const c of cars) { if (!by.has(c.source_url)) by.set(c.source_url, []); by.get(c.source_url).push(c); }
  const st = { cars: cars.length, conImg: 0, mas1: 0, textoB: 0, textoS: 0, origen: {} , sueltasPag: 0, filasPag:0, pags:0};
  for (const [u, cs] of by) {
    const t = txt.get(tituloDeUrl(u)); if (t == null) continue;
    const pag = fotosDePagina(t); st.pags++; st.sueltasPag += pag.sueltas.length; st.filasPag += pag.filas.length;
    for (const [id, l] of repartir(pag, cs)) {
      if (l.length) st.conImg++; if (l.length > 1) st.mas1++;
      for (const f of l) st.origen[f.origin] = (st.origen[f.origin] || 0) + 1;
      const k = l.map((f) => clasificar({ ...f, width: 0, height: 0 }).kind);
      if (k.includes('blister')) st.textoB++; if (k.includes('suelto')) st.textoS++;
    }
  }
  console.log(m, JSON.stringify(st));
}
