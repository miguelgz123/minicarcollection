// Stage 1+2: enumerate every main-namespace article and cache its wikitext.
import fs from 'node:fs';
import path from 'node:path';
import { api, RAW, readJson, writeJson } from './lib-fetch.mjs';

export async function listAllPages(force = false) {
  const file = path.join(RAW, 'allpages.json');
  if (!force && fs.existsSync(file)) return readJson(file);
  const pages = [];
  let cont = {};
  for (;;) {
    const r = await api({ action: 'query', list: 'allpages', apnamespace: '0', apfilterredir: 'nonredirects', aplimit: '500', ...cont });
    for (const p of r.query.allpages) pages.push({ id: p.pageid, title: p.title });
    process.stderr.write(`\r  allpages: ${pages.length}`);
    if (!r.continue) break;
    cont = r.continue;
  }
  process.stderr.write('\n');
  writeJson(file, pages);
  return pages;
}

// Each batch file: { pages: [{id,title,text,categories?}] }
export async function fetchAllWikitext(pages) {
  const dir = path.join(RAW, 'pages');
  fs.mkdirSync(dir, { recursive: true });
  const BATCH = 50;
  const nb = Math.ceil(pages.length / BATCH);
  for (let b = 0; b < nb; b++) {
    const file = path.join(dir, `batch-${String(b).padStart(4, '0')}.json`);
    const slice = pages.slice(b * BATCH, (b + 1) * BATCH);
    const cached = readJson(file);
    if (cached && cached.ids && cached.ids.join() === slice.map((p) => p.id).join()) continue;
    const got = new Map();
    let pending = slice.map((p) => p.id);
    let guard = 0;
    while (pending.length && guard++ < 60) {
      const r = await api({ action: 'query', prop: 'revisions', rvprop: 'content|timestamp', rvslots: 'main', pageids: pending.join('|') }, { post: true });
      for (const p of r.query.pages || []) {
        if (p.missing) { got.set(p.pageid, { id: p.pageid, title: p.title, text: null }); continue; }
        const rev = p.revisions && p.revisions[0];
        if (rev && rev.slots && rev.slots.main && typeof rev.slots.main.content === 'string') {
          got.set(p.pageid, { id: p.pageid, title: p.title, ts: rev.timestamp, text: rev.slots.main.content });
        }
      }
      const before = pending.length;
      pending = pending.filter((id) => !got.has(id));
      if (pending.length === before) pending = pending.slice(0, Math.max(1, Math.floor(pending.length / 2))).concat([]), guard += 5;
    }
    writeJson(file, { ids: slice.map((p) => p.id), pages: slice.map((p) => got.get(p.id) || { id: p.id, title: p.title, text: null }) });
    process.stderr.write(`\r  wikitext batches: ${b + 1}/${nb}`);
  }
  process.stderr.write('\n');
}

export function* iterCachedPages() {
  const dir = path.join(RAW, 'pages');
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const j = readJson(path.join(dir, f));
    if (j) for (const p of j.pages) if (p.text != null) yield p;
  }
}

if (process.argv[1] && process.argv[1].endsWith('fetch-pages.mjs')) {
  const pages = await listAllPages(process.argv.includes('--refresh'));
  console.error(`pages: ${pages.length}`);
  await fetchAllWikitext(pages);
}
