// Lista las frases t('...') del código que no tienen traducción en lib/i18n/en/.
// Uso: node tools/i18n-check.mjs   (sale con código 1 si falta alguna)
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SKIP = new Set(['node_modules', '.next', 'i18n', 'dev']);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (SKIP.has(e.name) ? [] : walk(path.join(d, e.name)))
    : /\.(tsx?|mjs)$/.test(e.name) ? [path.join(d, e.name)] : []);
const unq = (s) => s.replace(/\\(['"`\\])/g, '$1');
const STR = String.raw`'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"`;

const enDir = path.join(root, 'lib/i18n/en');
const en = fs.readdirSync(enDir).map((f) => fs.readFileSync(path.join(enDir, f), 'utf8')).join('\n');
const keys = new Set();
for (const m of en.matchAll(new RegExp(`(?:${STR})\\s*:`, 'g'))) keys.add(unq(m[1] ?? m[2]));

const miss = new Map();
for (const dir of ['app', 'components', 'lib']) {
  for (const f of walk(path.join(root, dir))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(new RegExp(`\\bt\\(\\s*(?:${STR})`, 'g'))) {
      const k = unq(m[1] ?? m[2]);
      if (!keys.has(k)) miss.set(k, (miss.get(k) ?? new Set()).add(path.relative(root, f).replaceAll('\\', '/')));
    }
  }
}
console.log(`Frases traducidas: ${keys.size} · sin traducir: ${miss.size}`);
for (const [k, files] of miss) console.log(`  ${JSON.stringify(k)}  ←  ${[...files].slice(0, 2).join(', ')}`);
process.exit(miss.size ? 1 : 0);
