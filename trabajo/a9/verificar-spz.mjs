// Comprueba un .spz generado con tools/3d/ply-a-spz.mjs contra su .ply de origen, leyendo el .spz con el
// mismo lector que usa el expositor (SpzLoader de @mkkellogg/gaussian-splats-3d).
// Uso: node trabajo/a9/verificar-spz.mjs <origen.ply> <generado.spz> [umbral_alfa=5]
import fs from 'node:fs';
import * as THREE from 'three';
// La librería usa window.setTimeout al cargar: en Node basta con apuntar window a globalThis.
globalThis.window ??= globalThis;
const GS = await import('@mkkellogg/gaussian-splats-3d');

const [, , plyPath, spzPath, thr = '5'] = process.argv;
const minAlpha = Number(thr);

// Origen: lectura directa del .ply, como en el convertidor.
const buf = fs.readFileSync(plyPath);
const head = buf.subarray(0, 16384).toString('latin1');
const endAt = head.indexOf('end_header\n');
const n = Number(head.match(/element vertex (\d+)/)[1]);
const props = [...head.slice(0, endAt).matchAll(/property float (\w+)/g)].map((m) => m[1]);
const P = props.length;
const k = (s) => props.indexOf(s);
const dv = new DataView(buf.buffer, buf.byteOffset + endAt + 11, n * P * 4);
const f = (i, s) => dv.getFloat32((i * P + k(s)) * 4, true);
const sig = (x) => 1 / (1 + Math.exp(-x));
const SH_C0 = 0.28209479177387814;

const byKey = new Map();
let kept = 0;
for (let i = 0; i < n; i++) {
  if (sig(f(i, 'opacity')) * 255 < minAlpha) continue;
  kept++;
  const key = `${Math.round(f(i, 'x') * 4096)},${Math.round(f(i, 'y') * 4096)},${Math.round(f(i, 'z') * 4096)}`;
  (byKey.get(key) ?? byKey.set(key, []).get(key)).push(i);
}

// Generado: lo lee la librería (sin optimizar, para conservar el orden y los valores de cada gaussiana).
const data = fs.readFileSync(spzPath);
const sb = await GS.SpzLoader.loadFromFileData(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), 1, 0, false, 0);
const m = sb.getSplatCount();
const c = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion(), col = new THREE.Vector4();

const angs = [];
let shared = 0, unmatched = 0, maxPos = 0, sumCol = 0, maxCol = 0, maxAlphaErr = 0, maxScaleRel = 0, sumAng = 0, maxAng = 0, over2 = 0;
for (let j = 0; j < m; j++) {
  sb.getSplatCenter(j, c);
  sb.getSplatScaleAndRotation(j, sc, q);
  sb.getSplatColor(j, col);
  const cands = byKey.get(`${Math.round(c.x * 4096)},${Math.round(c.y * 4096)},${Math.round(c.z * 4096)}`);
  if (!cands?.length) { unmatched++; continue; }
  if (cands.length > 1) shared++;
  // Entre gaussianas en la misma celda (1/4096), la más parecida en color, alfa y escala.
  let best = -1, bestD = Infinity, bestRgb;
  for (const i of cands) {
    const rgb = ['f_dc_0', 'f_dc_1', 'f_dc_2'].map((s) => Math.max(0, Math.min(255, (0.5 + SH_C0 * f(i, s)) * 255)));
    const d = Math.abs(rgb[0] - col.x) + Math.abs(rgb[1] - col.y) + Math.abs(rgb[2] - col.z) + Math.abs(sig(f(i, 'opacity')) * 255 - col.w)
      + 50 * (Math.abs(f(i, 'scale_0') - Math.log(sc.x)) + Math.abs(f(i, 'scale_1') - Math.log(sc.y)) + Math.abs(f(i, 'scale_2') - Math.log(sc.z)));
    if (d < bestD) { bestD = d; best = i; bestRgb = rgb; }
  }
  const i = best;
  maxPos = Math.max(maxPos, Math.abs(c.x - f(i, 'x')), Math.abs(c.y - f(i, 'y')), Math.abs(c.z - f(i, 'z')));
  const ce = Math.max(...bestRgb.map((v, a) => Math.abs(v - [col.x, col.y, col.z][a])));
  sumCol += ce; maxCol = Math.max(maxCol, ce); if (ce > 2) over2++;
  maxAlphaErr = Math.max(maxAlphaErr, Math.abs(sig(f(i, 'opacity')) * 255 - col.w));
  ['scale_0', 'scale_1', 'scale_2'].forEach((s, a) => {
    const o = Math.exp(f(i, s)); const v = [sc.x, sc.y, sc.z][a];
    if (o > 1e-4) maxScaleRel = Math.max(maxScaleRel, Math.abs(v - o) / o);
  });
  const o = new THREE.Quaternion(f(i, 'rot_1'), f(i, 'rot_2'), f(i, 'rot_3'), f(i, 'rot_0')).normalize();
  const ang = (o.angleTo(q) * 180) / Math.PI;
  sumAng += ang; angs.push(ang); maxAng = Math.max(maxAng, ang);
}
const done = m - unmatched;
console.log(`origen: ${n} gaussianas, ${kept} con alfa ≥ ${minAlpha} · .spz leído por SpzLoader: ${m} (${unmatched} sin pareja)`);
console.log(`posición: error máx ${maxPos.toExponential(2)} unidades (el coche mide ~1)`);
console.log(`color (0-255): error medio ${(sumCol / done).toFixed(2)}, máx ${maxCol.toFixed(1)}, > 2 niveles en ${over2} (${((100 * over2) / done).toFixed(2)} %)`);
console.log(`alfa (0-255): error máx ${maxAlphaErr.toFixed(1)}`);
console.log(`escala: error relativo máx ${(100 * maxScaleRel).toFixed(1)} % (escalas > 1e-4)`);
angs.sort((a, b) => a - b);
console.log(`rotación: error medio ${(sumAng / done).toFixed(2)}°, p99 ${angs[Math.floor(0.99 * angs.length)].toFixed(2)}°, p99.9 ${angs[Math.floor(0.999 * angs.length)].toFixed(2)}°, máx ${maxAng.toFixed(2)}°`);
console.log(`celdas compartidas por más de una gaussiana: ${shared} (ahí el emparejamiento puede fallar y exagerar el máximo)`);
