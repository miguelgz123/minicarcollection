// Muestra de ~300 modelos (varias marcas y décadas) contra la API de MediaWiki, con el mismo reparto, clasificador y
// filtro que scripts/fotos-catalogo.mjs. No escribe en la base de datos. Salida: muestra.json y hoja.html (para mirar
// a ojo si el clasificador acierta). Uso: node trabajo/fotos/diagnostico/muestra.mjs
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
process.env.HW_DELAY_MS ||= '500';
const { api, useWiki, readJson, writeJson, ROOT } = await import('../../../scripts/catalog/lib-fetch.mjs');
const { MARCAS } = await import('../../../scripts/catalog/marcas.mjs');
const { fotosDePagina, repartir, tituloDeUrl } = await import('../../../scripts/catalog/lib-fotos.mjs');
const { clasificar, calidad, ordenar, principal } = await import('../../../lib/fotos.mjs');
const { DatabaseSync } = await import('node:sqlite');
const db = new DatabaseSync(path.join(ROOT, 'data/app.db'), { readOnly: true });
const OUT = path.join(ROOT, 'trabajo/fotos/diagnostico');
const CUOTA = { hotwheels: 120, matchbox: 60, tomica: 40, minigt: 14, tarmac: 14, m2: 14, maisto: 14, inno64: 12, majorette: 12 };
const P = { hotwheels: { marca: 'Hot Wheels', host: 'hotwheels.fandom.com', dir: path.join(ROOT, 'data/catalog') } };
for (const [k, p] of Object.entries(MARCAS)) P[k] = { marca: p.marca, host: p.host, dir: path.join(ROOT, 'data/catalog', k) };
const h = (s) => crypto.createHash('sha1').update('muestra-2026-12-12' + s).digest('hex');
const filas = [];
let pet = 0;
for (const [k, n] of Object.entries(CUOTA)) {
  const p = P[k];
  const cars = db.prepare('SELECT id, name, year, series, source_url, image_wiki, toy_number FROM cars WHERE maker=? AND added_by IS NULL AND source_url IS NOT NULL').all(p.marca);
  // Por década, en orden estable: una de cada década por turnos hasta llenar la cuota.
  const dec = new Map();
  for (const c of cars.sort((a, b) => h(a.id).localeCompare(h(b.id)))) { const d = c.year ? Math.floor(c.year / 10) * 10 : 0; if (!dec.has(d)) dec.set(d, []); dec.get(d).push(c); }
  const elegidos = [];
  for (let i = 0; elegidos.length < n && i < 1e5; i++) { let algo = false; for (const l of dec.values()) if (l[i] && elegidos.length < n) { elegidos.push(l[i]); algo = true; } if (!algo) break; }
  useWiki(p.host, p.dir);
  const titulos = [...new Set(elegidos.map((c) => tituloDeUrl(c.source_url)))];
  const txt = new Map();
  for (let i = 0; i < titulos.length; i += 50) {
    pet++;
    const r = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: titulos.slice(i, i + 50).join('|') }, { post: true });
    const q = r.query || {}; const al = new Map();
    for (const x of [...(q.normalized || []), ...(q.redirects || [])]) al.set(x.from, x.to);
    const por = new Map((q.pages || []).map((pg) => [pg.title, pg.revisions?.[0]?.slots?.main?.content ?? null]));
    for (const t of titulos.slice(i, i + 50)) { let u = t; for (let j = 0; j < 3 && al.has(u); j++) u = al.get(u); if (por.get(u) != null) txt.set(t, por.get(u)); }
  }
  const infoFile = path.join(p.dir, 'raw', 'fotos-info.json');
  const ic = readJson(infoFile, {});
  const porPag = new Map();
  for (const c of cars) { if (!porPag.has(c.source_url)) porPag.set(c.source_url, []); porPag.get(c.source_url).push(c); }
  const rep = new Map();
  for (const c of elegidos) { const t = txt.get(tituloDeUrl(c.source_url)); if (t == null) continue; if (!rep.has(c.source_url)) rep.set(c.source_url, repartir(fotosDePagina(t), porPag.get(c.source_url))); }
  const files = [...new Set(elegidos.flatMap((c) => rep.get(c.source_url)?.get(c.id) || []).map((f) => f.file))].filter((f) => !(f in ic));
  for (let i = 0; i < files.length; i += 50) {
    pet++;
    const lote = files.slice(i, i + 50);
    const r = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url|size|mime|user', redirects: '1', titles: lote.map((f) => 'File:' + f).join('|') }, { post: true });
    const q = r.query || {}; const al = new Map();
    for (const x of [...(q.normalized || []), ...(q.redirects || [])]) al.set(x.from, x.to);
    const por = new Map((q.pages || []).map((pg) => { const ii = pg.imageinfo?.[0]; return [pg.title, ii ? { url: ii.url, w: ii.width || null, h: ii.height || null, mime: ii.mime || null, user: ii.user || null, page: ii.descriptionurl || null } : null]; }));
    for (const f of lote) { let u = 'File:' + f; for (let j = 0; j < 3 && al.has(u); j++) u = al.get(u); ic[f] = por.get(u) ?? null; }
  }
  writeJson(infoFile, ic);
  for (const c of elegidos) {
    const lista = rep.get(c.source_url)?.get(c.id);
    const fotos = [];
    for (const f of lista || []) {
      const ii = ic[f.file]; if (!ii || !ii.url) continue;
      const pista = { file: f.file, caption: f.caption, label: f.label, width: ii.w, height: ii.h, mime: ii.mime };
      const cl = clasificar(pista, { proporcion: !['tomica', 'tarmac', 'minigt', 'inno64', 'm2'].includes(k), cajaCerrada: k === 'tomica' });
      const q = calidad({ ...pista, kind: cl.kind });
      fotos.push({ ...pista, url: ii.url, kind: cl.kind, why: cl.why, ok: q.ok, motivo: q.why, origin: f.origin });
    }
    const ord = ordenar(fotos);
    filas.push({ marca: k, id: c.id, name: c.name, year: c.year, series: c.series, pagina: lista ? 'ok' : 'sin página', fotos: ord, principal: principal(ord)?.kind || null });
  }
  console.error(k, elegidos.length, 'peticiones', pet);
}
writeJson(path.join(OUT, 'muestra.json'), { fecha: '2026-12-12', peticiones: pet, filas });
// Resumen
const res = {};
for (const f of filas) {
  const r = (res[f.marca] ||= { modelos: 0, sinFoto: 0, unaFoto: 0, varias: 0, blister: 0, suelto: 0, ambas: 0, soloOtro: 0, descartadas: 0, pistas: {} });
  r.modelos++;
  const ok = f.fotos.filter((x) => x.ok);
  if (!f.fotos.length) r.sinFoto++; else if (f.fotos.length === 1) r.unaFoto++; else r.varias++;
  const b = ok.some((x) => x.kind === 'blister'), s = ok.some((x) => x.kind === 'suelto');
  if (b) r.blister++; if (s) r.suelto++; if (b && s) r.ambas++; if (ok.length && !b && !s) r.soloOtro++;
  r.descartadas += f.fotos.length - ok.length;
  for (const x of ok) { const key = `${x.kind} ← ${x.why.replace(/^(columna|texto): (.*)/, '$1 «$2»')}`; r.pistas[key] = (r.pistas[key] || 0) + 1; }
}
fs.writeFileSync(path.join(OUT, 'muestra-resumen.json'), JSON.stringify(res, null, 1));
// Hoja de contactos
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
const th = (u) => u.includes('/revision/') ? u.replace(/\/revision\/latest.*$/, '/revision/latest/scale-to-width-down/160') : u;
let html = '<!doctype html><meta charset=utf-8><style>body{font:11px sans-serif;margin:8px}div.m{display:flex;gap:6px;align-items:flex-start;border-top:1px solid #ccc;padding:4px 0}b{width:220px;flex:none}figure{margin:0;width:120px}img{width:120px;height:120px;object-fit:contain;background:#eee}figcaption{height:3em;overflow:hidden}.blister{outline:3px solid #2a2}.suelto{outline:3px solid #36c}.otro{outline:3px solid #aaa}.no{opacity:.35}</style>';
for (const f of filas) {
  html += `<div class=m><b>${esc(f.marca)} · ${esc(f.year)} · ${esc(f.name)}<br>principal: ${esc(f.principal || 'la de siempre')}</b>`;
  for (const x of f.fotos.slice(0, 6)) html += `<figure class="${x.kind} ${x.ok ? '' : 'no'}"><img referrerpolicy=no-referrer src="${esc(th(x.url))}"><figcaption>${esc(x.kind)} · ${esc(x.why)} ${x.ok ? '' : '· ' + esc(x.motivo)}</figcaption></figure>`;
  html += '</div>';
}
fs.writeFileSync(path.join(OUT, 'hoja.html'), html);
console.log(JSON.stringify(res, null, 1));
