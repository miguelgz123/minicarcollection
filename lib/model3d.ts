import fs from 'node:fs';
import path from 'node:path';
import { get, run } from './db';
import { dataPath } from './paths.mjs';

// Modelos 3D de los coches del garaje. La app solo deja el trabajo en una carpeta; el generador
// (tools/3d/worker.py, en la GPU local) lo recoge y deja el .glb. Estado en garage.model:
//   NULL = sin modelo · 'pending' = en cola o generándose · 'failed' · cualquier otro valor = versión lista.
/** El 3D está aparcado: solo se muestra si se arranca la app con FEATURE_3D=1. */
export const MODEL3D_ENABLED = process.env.FEATURE_3D === '1';

const DIR = dataPath('3d');
export const jobFile = (gid: number) => path.join(DIR, 'jobs', `${gid}.webp`);
export const modelFile = (gid: number) => path.join(DIR, 'models', `${gid}.glb`);
const errorFile = (gid: number) => path.join(DIR, 'models', `${gid}.error`);

export type ModelState = { state: 'none' | 'pending' | 'failed' | 'ready'; version?: string; waited?: number };

/** Encola la generación del modelo a partir de una foto recortada (WebP con transparencia). */
export async function enqueueModel(gid: number, photo: Buffer) {
  await fs.promises.mkdir(path.dirname(jobFile(gid)), { recursive: true });
  await fs.promises.mkdir(path.dirname(modelFile(gid)), { recursive: true });
  await fs.promises.rm(modelFile(gid), { force: true });
  await fs.promises.rm(errorFile(gid), { force: true });
  await fs.promises.writeFile(jobFile(gid), photo);
  run(`UPDATE garage SET model = 'pending' WHERE id = ?`, gid);
}

/** Estado actual; si el generador ya terminó, lo deja anotado en la base de datos. */
export function modelState(gid: number): ModelState {
  const row = get<{ model: string | null }>('SELECT model FROM garage WHERE id = ?', gid);
  if (!row?.model) return { state: 'none' };
  if (row.model === 'failed') return { state: 'failed' };
  if (row.model !== 'pending') {
    // La versión sale de la fecha del archivo: si el modelo se regenera fuera de la app, el visor lo recarga.
    if (!fs.existsSync(modelFile(gid))) return { state: 'ready', version: row.model };
    const version = Math.round(fs.statSync(modelFile(gid)).mtimeMs).toString(36);
    if (version !== row.model) run('UPDATE garage SET model = ? WHERE id = ?', version, gid);
    return { state: 'ready', version };
  }
  if (fs.existsSync(modelFile(gid))) {
    const version = Math.round(fs.statSync(modelFile(gid)).mtimeMs).toString(36);
    run('UPDATE garage SET model = ? WHERE id = ?', version, gid);
    return { state: 'ready', version };
  }
  if (fs.existsSync(errorFile(gid))) {
    run(`UPDATE garage SET model = 'failed' WHERE id = ?`, gid);
    return { state: 'failed' };
  }
  // Si el trabajo sigue en la carpeta, nadie lo ha recogido todavía: se informa de cuánto lleva esperando.
  const job = jobFile(gid);
  return { state: 'pending', waited: fs.existsSync(job) ? Math.round((Date.now() - fs.statSync(job).mtimeMs) / 1000) : 0 };
}

export async function deleteModel(gid: number) {
  for (const f of [jobFile(gid), modelFile(gid), errorFile(gid), path.join(DIR, 'sources', `${gid}.webp`)]) await fs.promises.rm(f, { force: true });
  run('UPDATE garage SET model = NULL WHERE id = ?', gid);
}
