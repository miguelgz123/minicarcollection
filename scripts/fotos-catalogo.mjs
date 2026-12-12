// Fotos del catálogo: busca, para cada modelo, su foto en el blíster (o caja) y suelta en la wiki de su marca y las
// guarda en car_photos (migración 11). Solo enlaces: las imágenes no se descargan (hoja de ruta §9).
// La principal (cars.image_url) pasa a ser la del blíster si la hay y pasa el filtro; si no, la suelta; si no hay
// ninguna buena, se queda la imagen de la importación (cars.image_wiki). Clasificador y filtro: lib/fotos.mjs.
//
// Uso:
//   node scripts/fotos-catalogo.mjs --marca=hotwheels --limite=500        # 500 modelos (páginas enteras) de Hot Wheels
//   node scripts/fotos-catalogo.mjs --marca=matchbox --desde="Ford"       # desde ese título de página
//   node scripts/fotos-catalogo.mjs --contar                              # sin red: cuántas peticiones y cuánto tardaría
// Opciones: --marca=<clave de scripts/catalog/marcas.mjs o hotwheels> (sin ella, todas, una detrás de otra)
//           --limite=<modelos> (se acaba la página en curso) · --desde=<título> · --mezcla (orden estable pero
//           repartido por años y series, para muestras) · --rehacer (vuelve a pasar páginas ya hechas) ·
//           --fresco (wikitexto de la API en vez de la copia local) · --seco (no escribe en la base de datos)
// Reanudable: cada página hecha queda en photo_pages y no se repite. Las medidas de cada archivo se guardan en
// data/catalog/<marca>/raw/fotos-info.json, así que repetir no vuelve a pedirlas.
// Educado con la API: 1 petición cada HW_DELAY_MS (400 ms por defecto aquí), 50 archivos por petición, maxlag=5.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

process.env.HW_DELAY_MS ||= '400';
const { api, useWiki, readJson, writeJson, ROOT } = await import('./catalog/lib-fetch.mjs');
const { MARCAS } = await import('./catalog/marcas.mjs');
const { fotosDePagina, repartir, tituloDeUrl } = await import('./catalog/lib-fotos.mjs');
const { clasificar, calidad, ordenar, principal } = await import('../lib/fotos.mjs');
const { openDb } = await import('../lib/dbcore.mjs');

const opt = (n) => { const a = process.argv.find((x) => x === `--${n}` || x.startsWith(`--${n}=`)); return a === undefined ? undefined : a.includes('=') ? a.slice(a.indexOf('=') + 1) : true; };
const LIMITE = Number(opt('limite')) || Infinity;
const DESDE = typeof opt('desde') === 'string' ? opt('desde') : null;
const SOLO = typeof opt('marca') === 'string' ? opt('marca') : null;
const MEZCLA = !!opt('mezcla'), REHACER = !!opt('rehacer'), FRESCO = !!opt('fresco'), SECO = !!opt('seco'), CONTAR = !!opt('contar');

const PERFILES = { hotwheels: { marca: 'Hot Wheels', host: 'hotwheels.fandom.com', dir: path.join(ROOT, 'data', 'catalog') } };
for (const [k, p] of Object.entries(MARCAS)) PERFILES[k] = { marca: p.marca, host: p.host, dir: path.join(ROOT, 'data', 'catalog', k) };
// Envases apaisados (cajas): la proporción de la foto no dice si es caja o coche suelto.
const SIN_PROPORCION = new Set(['tomica', 'tarmac', 'minigt', 'inno64', 'm2']);
const CAJA_CERRADA = new Set(['tomica']);
if (SOLO && !PERFILES[SOLO]) throw new Error(`--marca=${SOLO}: claves válidas ${Object.keys(PERFILES).join(', ')}`);

const db = openDb();
const ahora = () => new Date().toISOString();
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');

/** Wikitexto de las páginas en caché, por título. */
function cache(dir) {
  const m = new Map();
  const d = path.join(dir, 'raw', 'pages');
  if (!fs.existsSync(d)) return m;
  for (const f of fs.readdirSync(d).filter((x) => x.endsWith('.json')).sort()) {
    const j = readJson(path.join(d, f), { pages: [] });
    for (const p of j.pages || []) if (p && p.title && typeof p.text === 'string') m.set(p.title, p.text);
  }
  return m;
}

async function wikitextos(titulos) {
  const out = new Map();
  for (let i = 0; i < titulos.length; i += 50) {
    const r = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', titles: titulos.slice(i, i + 50).join('|') }, { post: true });
    const q = r.query || {};
    const alias = new Map();
    for (const n of [...(q.normalized || []), ...(q.redirects || [])]) alias.set(n.to, [...(alias.get(n.from) || [n.from]), n.to]);
    for (const p of q.pages || []) {
      const txt = p.revisions && p.revisions[0] && p.revisions[0].slots ? p.revisions[0].slots.main.content : null;
      if (txt == null) continue;
      out.set(p.title, txt);
      for (const [to, froms] of alias) if (to === p.title) for (const f of froms) out.set(f, txt);
    }
  }
  return out;
}

let peticiones = 0;
/** Medidas, formato, autor y página de cada archivo (null si no existe). Caché en fotos-info.json. */
async function info(archivos, infoCache) {
  const faltan = [...new Set(archivos)].filter((f) => !(f in infoCache));
  for (let i = 0; i < faltan.length; i += 50) {
    const lote = faltan.slice(i, i + 50);
    peticiones++;
    const r = await api({ action: 'query', prop: 'imageinfo', iiprop: 'url|size|mime|user', redirects: '1', titles: lote.map((f) => 'File:' + f).join('|') }, { post: true });
    const q = r.query || {};
    const por = new Map();
    for (const p of q.pages || []) {
      const ii = p.imageinfo && p.imageinfo[0];
      por.set(p.title, ii ? { url: ii.url, w: ii.width || null, h: ii.height || null, mime: ii.mime || null, user: ii.user || null, page: ii.descriptionurl || null } : null);
    }
    const sigue = (t) => {
      for (const n of q.normalized || []) if (n.from === t) t = n.to;
      for (const n of q.redirects || []) if (n.from === t) t = n.to;
      return t;
    };
    for (const f of lote) infoCache[f] = por.get(sigue('File:' + f)) ?? null;
  }
}

const upPhoto = db.prepare(`INSERT INTO car_photos (car_id, url, kind, file, source, page_url, author, licence, width, height, ord, ok, why, origin, fetched_at)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(car_id, url) DO UPDATE SET kind=excluded.kind, file=excluded.file, source=excluded.source, page_url=excluded.page_url,
  author=excluded.author, licence=excluded.licence, width=excluded.width, height=excluded.height, ord=excluded.ord, ok=excluded.ok,
  why=excluded.why, origin=excluded.origin, fetched_at=excluded.fetched_at`);
const delPhotos = db.prepare('DELETE FROM car_photos WHERE car_id = ?');
const setCar = db.prepare('UPDATE cars SET image_url = ?, image_kind = ? WHERE id = ? AND added_by IS NULL');
const donePage = db.prepare(`INSERT INTO photo_pages (source_url, done_at, cars, photos, status) VALUES (?,?,?,?,?)
  ON CONFLICT(source_url) DO UPDATE SET done_at=excluded.done_at, cars=excluded.cars, photos=excluded.photos, status=excluded.status`);

const total = { paginas: 0, modelos: 0, conFotos: 0, blister: 0, suelto: 0, ambas: 0, principalBlister: 0, principalSuelto: 0, sigueVieja: 0, fotos: 0, descartadas: 0, sinPagina: 0 };
const porOrigen = {}, porRegla = {}, porDescarte = {};
let restantes = LIMITE;

for (const [clave, perfil] of Object.entries(PERFILES)) {
  if (SOLO && clave !== SOLO) continue;
  if (restantes <= 0) break;
  const hechas = new Set(REHACER ? [] : db.prepare("SELECT source_url FROM photo_pages WHERE status != 'error'").all().map((r) => r.source_url));
  const filas = db.prepare(`SELECT id, source_url, image_url, image_wiki, toy_number, year FROM cars
    WHERE maker = ? AND added_by IS NULL AND source_url IS NOT NULL`).all(perfil.marca);
  const porPagina = new Map();
  for (const c of filas) { if (!porPagina.has(c.source_url)) porPagina.set(c.source_url, []); porPagina.get(c.source_url).push(c); }
  let paginas = [...porPagina.keys()].filter((u) => !hechas.has(u)).map((u) => ({ url: u, titulo: tituloDeUrl(u) || u }));
  paginas.sort((a, b) => (MEZCLA ? hash(a.url).localeCompare(hash(b.url)) : a.titulo.localeCompare(b.titulo)));
  if (DESDE) paginas = paginas.filter((p) => p.titulo.localeCompare(DESDE) >= 0);
  const elegidas = [];
  let n = 0;
  for (const p of paginas) { if (n >= restantes) break; elegidas.push(p); n += porPagina.get(p.url).length; }
  if (!elegidas.length) continue;
  useWiki(perfil.host, perfil.dir);
  const textos = FRESCO ? new Map() : cache(perfil.dir);
  const infoFile = path.join(perfil.dir, 'raw', 'fotos-info.json');
  const infoCache = readJson(infoFile, {});

  if (CONTAR) {
    let archivos = 0, pend = 0;
    for (const p of elegidas) {
      const txt = textos.get(p.titulo);
      if (txt == null) { pend++; continue; }
      const rep = repartir(fotosDePagina(txt), porPagina.get(p.url));
      const fs_ = new Set([...rep.values()].flat().map((x) => x.file));
      archivos += [...fs_].filter((f) => !(f in infoCache)).length;
    }
    const pet = Math.ceil(archivos / 50) + Math.ceil(pend / 50);
    console.log(`${clave}: ${elegidas.length} páginas · ${n} modelos · ${archivos} archivos sin medir · ~${pet} peticiones · ~${Math.ceil(pet * (Number(process.env.HW_DELAY_MS) + 700) / 60000)} min`);
    restantes -= n;
    continue;
  }

  console.error(`${clave}: ${elegidas.length} páginas, ${n} modelos`);
  const LOTE = 25;
  for (let i = 0; i < elegidas.length; i += LOTE) {
    const lote = elegidas.slice(i, i + LOTE);
    const faltan = lote.filter((p) => !textos.has(p.titulo)).map((p) => p.titulo);
    if (faltan.length) for (const [t, x] of await wikitextos(faltan)) textos.set(t, x);
    const reparto = new Map();
    for (const p of lote) {
      const txt = textos.get(p.titulo);
      if (txt == null) { reparto.set(p.url, null); continue; }
      reparto.set(p.url, repartir(fotosDePagina(txt), porPagina.get(p.url)));
    }
    await info([...reparto.values()].filter(Boolean).flatMap((m) => [...m.values()].flat().map((x) => x.file)), infoCache);
    if (!SECO) writeJson(infoFile, infoCache);

    for (const p of lote) {
      const coches = porPagina.get(p.url);
      const rep = reparto.get(p.url);
      total.paginas++;
      total.modelos += coches.length;
      restantes -= coches.length;
      if (!rep) { total.sinPagina++; if (!SECO) donePage.run(p.url, ahora(), coches.length, 0, 'sin-pagina'); continue; }
      let fotosPag = 0;
      const escribir = () => {
        for (const c of coches) {
          const fotos = [];
          for (const f of rep.get(c.id) || []) {
            const ii = infoCache[f.file];
            if (!ii || !ii.url) continue;
            const pista = { file: f.file, caption: f.caption, label: f.label, width: ii.w, height: ii.h, mime: ii.mime };
            const { kind, why } = clasificar(pista, { proporcion: !SIN_PROPORCION.has(clave), cajaCerrada: CAJA_CERRADA.has(clave) });
            const q = calidad({ ...pista, kind });
            fotos.push({ url: ii.url, kind, why: q.ok ? why : `${why} · descartada: ${q.why}`, ok: q.ok, width: ii.w, height: ii.h, file: f.file, origin: f.origin, page: ii.page, user: ii.user });
            porOrigen[f.origin] = (porOrigen[f.origin] || 0) + 1;
            if (q.ok) porRegla[`${kind}: ${why.replace(/^(columna|texto): .*/, '$1')}`] = (porRegla[`${kind}: ${why.replace(/^(columna|texto): .*/, '$1')}`] || 0) + 1;
            else { total.descartadas++; porDescarte[q.why.replace(/ \(.*/, '')] = (porDescarte[q.why.replace(/ \(.*/, '')] || 0) + 1; }
          }
          const ord = ordenar(fotos);
          const pri = principal(ord);
          const hayB = ord.some((f) => f.ok && f.kind === 'blister'), hayS = ord.some((f) => f.ok && f.kind === 'suelto');
          total.fotos += ord.length; fotosPag += ord.length;
          if (ord.length) total.conFotos++;
          if (hayB) total.blister++;
          if (hayS) total.suelto++;
          if (hayB && hayS) total.ambas++;
          if (pri && pri.kind === 'blister') total.principalBlister++; else if (pri) total.principalSuelto++; else total.sigueVieja++;
          if (SECO) continue;
          delPhotos.run(c.id);
          ord.forEach((f, k) => upPhoto.run(c.id, f.url, f.kind, f.file, perfil.host, f.page, f.user, null, f.width, f.height, k, f.ok ? 1 : 0, f.why, f.origin, ahora()));
          setCar.run(pri ? pri.url : c.image_wiki, pri ? pri.kind : null, c.id);
        }
        if (!SECO) donePage.run(p.url, ahora(), coches.length, fotosPag, 'ok');
      };
      if (SECO) escribir();
      else { db.exec('BEGIN'); try { escribir(); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } }
    }
    console.error(`  ${Math.min(i + LOTE, elegidas.length)}/${elegidas.length} páginas · ${peticiones} peticiones de medidas`);
  }
}

if (!CONTAR) {
  const pct = (x) => (total.modelos ? ((100 * x) / total.modelos).toFixed(1) + ' %' : '-');
  console.log(JSON.stringify({ ...total, pct: { conBlister: pct(total.blister), conSuelta: pct(total.suelto), ambas: pct(total.ambas), principalBlister: pct(total.principalBlister) }, peticiones, porOrigen, porRegla, porDescarte }, null, 2));
}
