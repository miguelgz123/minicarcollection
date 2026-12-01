'use client';

// Recortes sin fondo, hechos en el navegador y guardados en el propio dispositivo (IndexedDB).
// La foto original la carga el navegador como siempre; aquí solo se le quita el fondo y se recuerda
// el resultado para no repetir el trabajo. Nada de esto pasa por nuestro servidor.

type Result = { id: number; blob?: Blob; w?: number; h?: number; error?: string };
type Stored = { blob?: Blob; fail?: true; at: number };

const DB = 'g164-cutouts';
const STORE = 'v1';
let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, (r: Result) => void>();
const memory = new Map<string, Promise<string | null>>();

function db(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
let dbp: Promise<IDBDatabase | null> | null = null;
const store = async (mode: IDBTransactionMode) => {
  const d = await (dbp ??= db());
  return d ? d.transaction(STORE, mode).objectStore(STORE) : null;
};
async function read(key: string): Promise<Stored | undefined> {
  const s = await store('readonly');
  if (!s) return undefined;
  return new Promise((resolve) => {
    const r = s.get(key);
    r.onsuccess = () => resolve(r.result as Stored | undefined);
    r.onerror = () => resolve(undefined);
  });
}
async function write(key: string, value: Stored) {
  const s = await store('readwrite');
  try { s?.put(value, key); } catch { /* sin espacio: se recalculará la próxima vez */ }
}

function run(job: { url?: string; blob?: Blob; model?: string }): Promise<Result> {
  if (!worker) {
    worker = new Worker('/cutout-worker.js', { type: 'module' });
    worker.onmessage = (e: MessageEvent<Result>) => {
      waiting.get(e.data.id)?.(e.data);
      waiting.delete(e.data.id);
    };
    worker.onerror = () => {
      // Si el worker no arranca (navegador antiguo), se queda la foto original.
      for (const [id, done] of waiting) done({ id, error: 'worker' });
      waiting.clear();
    };
  }
  const id = ++seq;
  return new Promise((resolve) => {
    waiting.set(id, resolve);
    worker!.postMessage({ id, ...job });
  });
}

/** URL (blob:) del recorte de una foto del catálogo, o null si no se pudo recortar con garantías. */
export function cutoutOf(key: string, fetchUrl: string): Promise<string | null> {
  let p = memory.get(key);
  if (!p) {
    p = (async () => {
      const saved = await read(key);
      if (saved?.blob) return URL.createObjectURL(saved.blob);
      if (saved?.fail) return null;
      const r = await run({ url: fetchUrl, model: 'u2netp' });
      if (r.blob) {
        void write(key, { blob: r.blob, at: Date.now() });
        return URL.createObjectURL(r.blob);
      }
      // Solo se recuerda el fallo si es del recorte, no de la red o del worker.
      if (r.error?.startsWith('recorte')) void write(key, { fail: true, at: Date.now() });
      return null;
    })();
    memory.set(key, p);
  }
  return p;
}

/** Recorta una foto propia (archivo elegido por el usuario) con el modelo de más calidad. */
export async function cutoutFile(file: Blob): Promise<{ blob: Blob; w: number; h: number } | { error: string }> {
  const r = await run({ blob: file, model: 'silueta' });
  return r.blob ? { blob: r.blob, w: r.w!, h: r.h! } : { error: r.error ?? 'No se pudo procesar la foto' };
}
