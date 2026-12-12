// Diagnóstico (solo lectura): pistas de blíster/suelto en las referencias a archivos de las páginas en caché.
// Uso: node trabajo/fotos/diagnostico/frecuencias.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../data/catalog');
const dirs = { hotwheels: path.join(ROOT, 'raw/pages') };
for (const k of ['matchbox', 'maisto', 'inno64', 'majorette', 'minigt', 'tarmac', 'm2', 'tomica']) dirs[k] = path.join(ROOT, k, 'raw/pages');
const KW = {
  blister: /\b(card(ed)?|blister|pack(age[ds]?|aging)?|box(ed)?|moc|mip|nib|sealed|on card|in pack)\b/i,
  suelto: /\b(loose|unboxed|out of (the )?(box|pack(age)?|blister))\b/i,
};
for (const [k, d] of Object.entries(dirs)) {
  if (!fs.existsSync(d)) { console.log(k, 'sin caché'); continue; }
  const c = { pages: 0, files: 0, nameB: 0, nameS: 0, galleries: 0, galleryFiles: 0, capB: 0, capS: 0 };
  const capWords = new Map();
  const headers = new Map();
  for (const f of fs.readdirSync(d)) {
    const j = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
    for (const p of j.pages) {
      if (!p.text) continue;
      c.pages++;
      for (const m of p.text.matchAll(/\[\[\s*(?:File|Image)\s*:\s*([^\]|\n]+)/gi)) {
        c.files++;
        const fn = m[1].replace(/[_.-]/g, ' ');
        if (KW.blister.test(fn)) c.nameB++;
        if (KW.suelto.test(fn)) c.nameS++;
      }
      for (const h of p.text.matchAll(/^!.*$/gm)) for (const cell of h[0].split('!!')) {
        const t = cell.replace(/^!/, '').replace(/.*\|/, '').replace(/'''|<[^>]+>/g, '').trim().toLowerCase();
        if (/photo|image|pic|loose|card|box|pack/.test(t) && t.length < 30) headers.set(t, (headers.get(t) || 0) + 1);
      }
      for (const g of p.text.matchAll(/<gallery[^>]*>([\s\S]*?)<\/gallery>/gi)) {
        c.galleries++;
        for (const line of g[1].split('\n')) {
          const t = line.trim();
          if (!t) continue;
          c.galleryFiles++;
          const [file, ...rest] = t.split('|');
          const cap = rest.join('|');
          const fn = file.replace(/[_.-]/g, ' ');
          if (KW.blister.test(fn)) c.nameB++;
          if (KW.suelto.test(fn)) c.nameS++;
          if (KW.blister.test(cap)) c.capB++;
          if (KW.suelto.test(cap)) c.capS++;
          for (const w of cap.toLowerCase().match(/[a-z]{3,}/g) || []) capWords.set(w, (capWords.get(w) || 0) + 1);
        }
      }
    }
  }
  console.log(k, JSON.stringify(c));
  console.log('  pies:', [...capWords].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([w, n]) => w + ':' + n).join(' '));
  console.log('  cabeceras:', [...headers].sort((a, b) => b[1] - a[1]).slice(0, 12).map(([w, n]) => w + ':' + n).join(' | '));
}
