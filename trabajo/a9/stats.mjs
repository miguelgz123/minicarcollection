// Estadística de opacidad de las gaussianas de un .ply (solo lectura). Uso: node trabajo/a9/stats.mjs <archivo.ply>
import fs from 'node:fs';

const f = process.argv[2];
const b = fs.readFileSync(f);
const h = b.subarray(0, 4000).toString('latin1');
const end = h.indexOf('end_header\n') + 'end_header\n'.length;
const n = +h.match(/element vertex (\d+)/)[1];
const props = [...h.matchAll(/property float (\w+)/g)].map((m) => m[1]);
const P = props.length;
const io = props.indexOf('opacity');
const dv = new DataView(b.buffer, b.byteOffset + end);
const sig = (x) => 1 / (1 + Math.exp(-x));
const alphas = new Float64Array(n);
for (let i = 0; i < n; i++) alphas[i] = sig(dv.getFloat32(i * P * 4 + io * 4, true)) * 255;
console.log('splats', n, 'props', P);
for (const t of [1, 5, 10, 20, 30, 40, 50, 60, 80, 100, 128]) console.log('alpha>=' + t, alphas.filter((a) => a >= t).length);
const s = [...alphas].sort((x, y) => x - y);
console.log('alpha p10/p25/p50/p75', [0.1, 0.25, 0.5, 0.75].map((q) => s[Math.floor(q * n)].toFixed(1)).join(' '));
