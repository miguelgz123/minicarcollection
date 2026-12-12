import * as si from '../../node_modules/simple-icons/index.mjs';
import { DatabaseSync } from 'node:sqlite';
const db = new DatabaseSync(process.argv[2], { readOnly: true });
const rows = db.prepare("SELECT brand, COUNT(*) n FROM cars WHERE kind='car' AND brand IS NOT NULL GROUP BY brand ORDER BY n DESC").all();
const icons = Object.entries(si).filter(([k, v]) => k.startsWith('si') && v && v.title);
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const byTitle = new Map(icons.map(([k, v]) => [norm(v.title), [k, v]]));
const yes = [], no = [];
for (const r of rows) {
  const m = byTitle.get(norm(r.brand));
  if (m) yes.push(`${r.brand}=${m[0]}(${m[1].title},#${m[1].hex})`); else {
    const near = icons.filter(([k, v]) => norm(v.title).includes(norm(r.brand))).map(([k, v]) => v.title).slice(0, 4);
    no.push(`${r.brand}${near.length ? ' ~[' + near.join('|') + ']' : ''}`);
  }
}
console.log('CON', yes.length, '\n' + yes.join('\n'));
console.log('SIN', no.length, '\n' + no.join('\n'));
