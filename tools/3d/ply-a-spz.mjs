// Convierte un splat .ply (formato INRIA, como el que entrega Idol) en .spz (formato de Niantic, MIT),
// que es el que lee @mkkellogg/gaussian-splats-3d con su SpzLoader (versión 2 del formato).
//
// Uso: node tools/3d/ply-a-spz.mjs <entrada.ply> <salida.spz> [umbral_alfa=5]
//
// - Descarta las gaussianas con alfa < umbral (0-255). El expositor ya las descartaba al cargar
//   (splatAlphaRemovalThreshold: 5), así que con el umbral por defecto lo que se ve es lo mismo.
// - Cuantiza como el formato SPZ: posición en coma fija de 24 bits, alfa/color/escala/rotación en 8 bits.
// - Ordena las gaussianas en curva de Morton (Z-order) para que gzip comprima mejor; el orden no
//   cambia el dibujo (el visor las reordena por profundidad en cada fotograma).
// - Solo armónicos esféricos de grado 0 (el .ply de Idol no trae más).
// No borra ni sobrescribe la entrada. Sin dependencias: Node 18+ (node:zlib).
import fs from 'node:fs';
import zlib from 'node:zlib';

const [, , src, dst, thr = '5'] = process.argv;
if (!src || !dst) { console.error('Uso: node tools/3d/ply-a-spz.mjs <entrada.ply> <salida.spz> [umbral_alfa=5]'); process.exit(1); }
if (fs.existsSync(dst)) { console.error(`Ya existe ${dst}: no se sobrescribe. Elige otro nombre.`); process.exit(1); }
const minAlpha = Number(thr);

const SPZ_MAGIC = 0x5053474e; // «NGSP»
const COLOR_SCALE = 0.15; // el mismo que usa el lector

// --- leer el .ply ---
const buf = fs.readFileSync(src);
const headTxt = buf.subarray(0, Math.min(buf.length, 16384)).toString('latin1');
const endAt = headTxt.indexOf('end_header\n');
if (!headTxt.startsWith('ply') || endAt < 0) throw new Error('No es un .ply');
if (!headTxt.includes('format binary_little_endian')) throw new Error('Solo .ply binario little-endian');
const n = Number(headTxt.match(/element vertex (\d+)/)?.[1]);
const props = [...headTxt.slice(0, endAt).matchAll(/property (\w+) (\w+)/g)].map((m) => ({ type: m[1], name: m[2] }));
if (props.some((p) => p.type !== 'float')) throw new Error('Se esperaban todas las propiedades en float');
const P = props.length;
const at = (name) => { const i = props.findIndex((p) => p.name === name); if (i < 0) throw new Error(`Falta ${name}`); return i; };
const I = { x: at('x'), y: at('y'), z: at('z'), dc0: at('f_dc_0'), dc1: at('f_dc_1'), dc2: at('f_dc_2'), op: at('opacity'),
  s0: at('scale_0'), s1: at('scale_1'), s2: at('scale_2'), r0: at('rot_0'), r1: at('rot_1'), r2: at('rot_2'), r3: at('rot_3') };
const dv = new DataView(buf.buffer, buf.byteOffset + endAt + 'end_header\n'.length, n * P * 4);
const f = (i, k) => dv.getFloat32((i * P + k) * 4, true);

const sigmoid = (x) => 1 / (1 + Math.exp(-x));
const u8 = (v) => Math.max(0, Math.min(255, Math.round(v)));

// --- filtrar por alfa ---
const keep = [];
for (let i = 0; i < n; i++) if (sigmoid(f(i, I.op)) * 255 >= minAlpha) keep.push(i);
const m = keep.length;

// --- elegir los bits fraccionarios de la posición (24 bits con signo) ---
let maxAbs = 0;
for (const i of keep) maxAbs = Math.max(maxAbs, Math.abs(f(i, I.x)), Math.abs(f(i, I.y)), Math.abs(f(i, I.z)));
// 12 bits, como el SPZ de referencia: 1/4096 de unidad (el coche mide ~1 unidad). Menos si no cabe.
let fb = 12;
while (fb > 0 && maxAbs * (1 << fb) >= 0x7fffff) fb--;

// --- ordenar en curva de Morton ---
let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
for (const i of keep) for (const [a, k] of [[0, I.x], [1, I.y], [2, I.z]]) { const v = f(i, k); lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); }
const spread = (v) => { // 10 bits → 30 bits intercalados
  v &= 0x3ff; v = (v | (v << 16)) & 0x030000ff; v = (v | (v << 8)) & 0x0300f00f; v = (v | (v << 4)) & 0x030c30c3; v = (v | (v << 2)) & 0x09249249; return v;
};
const q10 = (v, a) => Math.min(1023, Math.floor(((v - lo[a]) / ((hi[a] - lo[a]) || 1)) * 1024));
const code = new Map(keep.map((i) => [i, (spread(q10(f(i, I.x), 0)) | (spread(q10(f(i, I.y), 1)) << 1) | (spread(q10(f(i, I.z), 2)) << 2)) >>> 0]));
keep.sort((a, b) => code.get(a) - code.get(b));

// --- empaquetar (orden del lector: posiciones, alfas, colores, escalas, rotaciones, armónicos) ---
const positions = new Uint8Array(m * 9), alphas = new Uint8Array(m), colors = new Uint8Array(m * 3),
  scales = new Uint8Array(m * 3), rotations = new Uint8Array(m * 3);
const scaleFix = 1 << fb;
keep.forEach((i, j) => {
  [I.x, I.y, I.z].forEach((k, a) => {
    const fixed = Math.round(f(i, k) * scaleFix) & 0xffffff;
    positions[j * 9 + a * 3] = fixed & 0xff; positions[j * 9 + a * 3 + 1] = (fixed >> 8) & 0xff; positions[j * 9 + a * 3 + 2] = (fixed >> 16) & 0xff;
  });
  alphas[j] = u8(sigmoid(f(i, I.op)) * 255);
  [I.dc0, I.dc1, I.dc2].forEach((k, a) => { colors[j * 3 + a] = u8((f(i, k) * COLOR_SCALE + 0.5) * 255); });
  [I.s0, I.s1, I.s2].forEach((k, a) => { scales[j * 3 + a] = u8((f(i, k) + 10) * 16); });
  // rot_0 es w; el lector guarda x, y, z y reconstruye w ≥ 0.
  let w = f(i, I.r0), x = f(i, I.r1), y = f(i, I.r2), z = f(i, I.r3);
  const len = Math.hypot(w, x, y, z) || 1; w /= len; x /= len; y /= len; z /= len;
  if (w < 0) { x = -x; y = -y; z = -z; }
  rotations[j * 3] = u8((x + 1) * 127.5); rotations[j * 3 + 1] = u8((y + 1) * 127.5); rotations[j * 3 + 2] = u8((z + 1) * 127.5);
});

const header = Buffer.alloc(16);
header.writeUInt32LE(SPZ_MAGIC, 0);
header.writeUInt32LE(2, 4); // versión 2: posiciones de 24 bits
header.writeUInt32LE(m, 8);
header.writeUInt8(0, 12); // grado de armónicos
header.writeUInt8(fb, 13);
header.writeUInt8(0, 14); // flags
header.writeUInt8(0, 15);
const raw = Buffer.concat([header, positions, alphas, colors, scales, rotations]);
const out = zlib.gzipSync(raw, { level: 9 });
fs.writeFileSync(dst, out, { flag: 'wx' });
const mb = (b) => (b / 1e6).toFixed(2) + ' MB';
console.log(`${src}: ${n} gaussianas → ${m} con alfa ≥ ${minAlpha}; bits fraccionarios ${fb} (máx |x| ${maxAbs.toFixed(3)})`);
console.log(`${dst}: ${mb(out.length)} (sin gzip ${mb(raw.length)}; .ply original ${mb(buf.length)})`);
