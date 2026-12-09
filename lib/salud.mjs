// Comprobaciones de /salud que no son la base: disco, copias y envío fuera.
// No devuelve rutas, nombres de usuario ni nada personal: solo estados y cifras redondas.
import fs from 'node:fs';
import { backupRoot, lastSent, latestCopy } from './copias.mjs';
import { dataDir } from './paths.mjs';

export const DISK_LIMIT = 0.8;
export const COPY_MAX_HOURS = 26;

/** Proporción usada del disco donde está la carpeta, como la cuenta `df` (0 a 1), o null si no se puede saber. */
export function diskUse(dir) {
  try {
    const s = fs.statfsSync(dir);
    const used = s.blocks - s.bfree;
    const total = used + s.bavail;
    return total > 0 ? used / total : null;
  } catch {
    return null;
  }
}

/**
 * @param {{ dataDir?: string, backupRoot?: string, now?: Date, requireSent?: boolean, disk?: number | null }} [o]  (disk: solo para las pruebas)
 * @returns {{ status: 'ok' | 'aviso', checks: { name: string, ok: boolean, text: string }[] }}
 */
export function healthReport(o = {}) {
  const now = o.now ?? new Date();
  const root = o.backupRoot ?? backupRoot();
  const checks = [];
  const use = o.disk !== undefined ? o.disk : diskUse(o.dataDir ?? dataDir());
  checks.push(use === null
    ? { name: 'disco', ok: false, text: 'no se puede medir' }
    : { name: 'disco', ok: use <= DISK_LIMIT, text: `${Math.round(use * 100)} % usado (límite ${DISK_LIMIT * 100} %)` });

  const last = latestCopy(root);
  if (!last?.at) checks.push({ name: 'copia', ok: false, text: 'no hay ninguna copia' });
  else {
    const h = (now.getTime() - last.at.getTime()) / 3_600_000;
    checks.push({ name: 'copia', ok: h <= COPY_MAX_HOURS, text: `la última tiene ${Math.max(0, Math.round(h))} h${last.encrypted ? '' : ', sin cifrar'} (límite ${COPY_MAX_HOURS} h)` });
  }

  // El envío fuera solo se vigila si alguna vez se ha hecho (en local no hay) o si se pide.
  const sent = lastSent(root);
  if (sent || o.requireSent) {
    const h = sent ? (now.getTime() - sent.getTime()) / 3_600_000 : Infinity;
    checks.push({ name: 'envío', ok: h <= COPY_MAX_HOURS, text: sent ? `el último fue hace ${Math.max(0, Math.round(h))} h (límite ${COPY_MAX_HOURS} h)` : 'nunca se ha enviado una copia fuera' });
  }
  return { status: checks.every((c) => c.ok) ? 'ok' : 'aviso', checks };
}
