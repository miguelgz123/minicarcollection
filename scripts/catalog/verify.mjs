#!/usr/bin/env node
// Independent spot-check: compares versions.ndjson against the wiki's *rendered HTML*
// (action=parse), i.e. a different code path from the wikitext parser used by scrape.mjs.
//   node scripts/catalog/verify.mjs ["Page title" ...]
import fs from 'node:fs';
import path from 'node:path';
import { api, OUT, pageUrl } from './lib-fetch.mjs';

const DEFAULT = ['Custom Camaro', 'Bone Shaker', 'Twin Mill', "'67 Camaro", 'Nissan Skyline GT-R (BNR34)', 'Deora II', 'Rodger Dodger', 'Volkswagen Drag Bus', 'Red Baron', 'Purple Passion'];
const titles = process.argv.slice(2).length ? process.argv.slice(2) : DEFAULT;
const rows = fs.readFileSync(path.join(OUT, 'versions.ndjson'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const bySource = new Map();
for (const r of rows) (bySource.get(r.sourceUrl) || bySource.set(r.sourceUrl, []).get(r.sourceUrl)).push(r);
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

let bad = 0;
for (const title of titles) {
  const r = await api({ action: 'parse', page: title, prop: 'text', redirects: '1', disabletoc: '1' });
  const html = r.parse.text;
  let htmlRows = 0, code3 = 0;
  const toys = new Set(), years = new Set();
  // walk sections so "Code 3" (unofficial customs) tables can be excluded like the scraper does
  const parts = html.split(/(<h[2-4][\s\S]*?<\/h[2-4]>)/);
  let heading = '';
  for (const part of parts) {
    if (/^<h[2-4]/.test(part)) { heading = text(part); continue; }
    for (const m of part.matchAll(/<table[\s\S]*?<\/table>/g)) {
      const trs = [...m[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map((x) => x[0]);
      if (!trs.length) continue;
      const head = [...trs[0].matchAll(/<th[\s\S]*?<\/th>/g)].map((x) => text(x[0]).toLowerCase());
      if (!head.includes('year') || !(head.includes('color') || head.includes('toy #'))) continue;
      const body = trs.slice(1).filter((tr) => /<td/.test(tr));
      if (/code ?3/i.test(heading)) { code3 += body.length; continue; }
      htmlRows += body.length;
      const yi = head.indexOf('year');
      for (const tr of body) {
        const y = /\b(19[6-9]\d|20[0-2]\d)\b/.exec(text(tr));
        if (y) years.add(+y[1]);
      }
    }
  }
  const mine = bySource.get(pageUrl(r.parse.title)) || [];
  const myYears = new Set(mine.map((x) => x.year).filter(Boolean));
  const missingYears = [...years].filter((y) => !myYears.has(y) && y >= 1968);
  const ok = mine.length === htmlRows;
  if (!ok) bad++;
  console.log(`${ok ? 'OK  ' : 'DIFF'} ${r.parse.title}: wiki HTML rows=${htmlRows}${code3 ? ` (+${code3} Code 3 skipped)` : ''}, catalog rows=${mine.length}, years ${Math.min(...myYears)}-${Math.max(...myYears)}${missingYears.length ? ', years only seen in HTML text: ' + missingYears.sort().join(',') : ''}`);
}
console.log(bad ? `${bad} page(s) differ` : 'all pages match');
