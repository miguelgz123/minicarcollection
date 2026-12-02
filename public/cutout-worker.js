// Quita el fondo de la foto de un coche dentro del navegador (no se sube nada a ningún servidor).
// Worker de módulo: recibe { id, url | blob, model } y devuelve { id, blob, w, h } o { id, error }.
// Modelos U²-Net (Apache-2.0) ejecutados con onnxruntime-web: WebGPU si hay, WebAssembly si no.
import * as ort from '/ort/ort.webgpu.min.mjs';

ort.env.wasm.wasmPaths = '/ort/';
ort.env.wasm.numThreads = 1; // sin aislamiento de origen cruzado no hay hilos
ort.env.logLevel = 'error';

const SIZE = 320; // entrada del modelo
const OUT = 640; // lado mayor del recorte que se guarda
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const sessions = new Map();

async function session(model) {
  if (!sessions.has(model)) {
    sessions.set(model, (async () => {
      const path = `/models/${model}.onnx`;
      try {
        if (!('gpu' in navigator)) throw new Error('sin WebGPU');
        return await ort.InferenceSession.create(path, { executionProviders: ['webgpu'], logSeverityLevel: 3 });
      } catch {
        return await ort.InferenceSession.create(path, { executionProviders: ['wasm'], logSeverityLevel: 3 });
      }
    })());
  }
  return sessions.get(model);
}

async function cutout({ url, blob, model = 'silueta', side = OUT }) {
  const src = blob ?? (await (await fetch(url, { mode: 'cors', referrerPolicy: 'no-referrer' })).blob());
  const bmp = await createImageBitmap(src);

  // 1. La foto, reducida a la entrada del modelo y normalizada.
  const small = new OffscreenCanvas(SIZE, SIZE);
  const sctx = small.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(bmp, 0, 0, SIZE, SIZE);
  const px = sctx.getImageData(0, 0, SIZE, SIZE).data;
  let max = 1;
  for (let i = 0; i < px.length; i += 4) max = Math.max(max, px[i], px[i + 1], px[i + 2]);
  const input = new Float32Array(3 * SIZE * SIZE);
  for (let i = 0, p = 0; i < px.length; i += 4, p++) {
    for (let c = 0; c < 3; c++) input[c * SIZE * SIZE + p] = (px[i + c] / max - MEAN[c]) / STD[c];
  }

  // 2. Máscara de primer plano.
  const s = await session(model);
  const out = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, SIZE, SIZE]) });
  const m = out[s.outputNames[0]].data;
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < SIZE * SIZE; i++) { if (m[i] < lo) lo = m[i]; if (m[i] > hi) hi = m[i]; }
  const mask = new ImageData(SIZE, SIZE);
  let x0 = SIZE, y0 = SIZE, x1 = -1, y1 = -1, area = 0;
  for (let i = 0; i < SIZE * SIZE; i++) {
    let a = (m[i] - lo) / (hi - lo || 1);
    a = a < 0.12 ? 0 : a > 0.88 ? 1 : (a - 0.12) / 0.76; // limpia el halo del borde
    mask.data[i * 4 + 3] = a * 255;
    if (a > 0.5) {
      const x = i % SIZE, y = (i / SIZE) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      area++;
    }
  }
  const cover = area / (SIZE * SIZE);
  // Si casi no encuentra nada, o se lo queda casi todo (blísteres, fondos recargados), no sirve.
  if (x1 < 0 || cover < 0.04 || cover > 0.8) throw new Error(`recorte no fiable (${Math.round(cover * 100)} % de la foto)`);

  // 3. Se aplica la máscara a la foto y se recorta al coche, con un pequeño margen.
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(SIZE - 1, x1 + pad); y1 = Math.min(SIZE - 1, y1 + pad);
  const fx = bmp.width / SIZE, fy = bmp.height / SIZE;
  const cw = (x1 - x0 + 1) * fx, ch = (y1 - y0 + 1) * fy;
  const k = Math.min(1, side / Math.max(cw, ch));
  const w = Math.max(1, Math.round(cw * k)), h = Math.max(1, Math.round(ch * k));
  const mc = new OffscreenCanvas(SIZE, SIZE);
  mc.getContext('2d').putImageData(mask, 0, 0);
  const canvas = new OffscreenCanvas(w, h);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, x0 * fx, y0 * fy, cw, ch, 0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(mc, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, w, h);
  bmp.close();
  return { blob: await canvas.convertToBlob({ type: 'image/webp', quality: 0.9 }), w, h, cover };
}

// De una en una: el modelo no admite ejecuciones simultáneas en la misma sesión.
let chain = Promise.resolve();
self.onmessage = (e) => {
  const job = e.data;
  chain = chain.then(async () => {
    try {
      self.postMessage({ id: job.id, ...(await cutout(job)) });
    } catch (err) {
      self.postMessage({ id: job.id, error: String(err?.message ?? err) });
    }
  });
};
