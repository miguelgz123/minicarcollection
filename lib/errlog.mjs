// Registro de errores del servidor, sin datos personales (B15).
// Fichero: DATA_DIR/registro/errores.log (carpeta 0700, fichero 0600). Rota al pasar de 1 MB y guarda
// el actual y 4 anteriores (errores.1.log … errores.4.log): como mucho unos 5 MB.
// Antes de escribir se limpia el texto: correos, IP (solo queda la red), contraseñas, claves, fichas y
// credenciales en direcciones. También se escribe, ya limpio, en la salida de errores (el diario de systemd).
// Nunca lanza: si no puede escribir, se queda en la salida de errores.
import fs from 'node:fs';
import path from 'node:path';
import { dataPath } from './paths.mjs';

export const LOG_MAX = 1024 * 1024;
export const LOG_FILES = 5;
const MAX_TEXT = 2000;

const SECRET_WORDS = 'password|passwd|pass|pwd|contraseña|clave|token|secret|secreto|key|api_?key|authorization|cookie|session|sesion|sesión';

/** Limpia un texto de datos personales y secretos. */
export function scrub(input) {
  let s = String(input ?? '');
  // Credenciales dentro de una dirección: smtps://usuario:clave@servidor → smtps://[oculto]@servidor
  s = s.replace(/:\/\/[^\s/@]+@/g, '://[oculto]@');
  s = s.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[correo]');
  s = s.replace(/\b(Bearer|Basic)\s+[\w.+/=-]+/g, '$1 [oculto]');
  s = s.replace(new RegExp(`\\b(${SECRET_WORDS})(["']?\\s*[:=]\\s*["']?)(?!\\[oculto\\])[^\\s"',;&}]+`, 'gi'), '$1$2[oculto]');
  // IPv4: se queda la red /16.
  s = s.replace(/\b(\d{1,3})\.(\d{1,3})\.\d{1,3}\.\d{1,3}\b/g, '$1.$2.x.x');
  // IPv6: se queda el principio (dos grupos). Una hora (12:34:56) no se toca.
  s = s.replace(/(?<![\w:])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?![\w:])/gi, (m) => {
    if (!m.includes('::') && m.split(':').length < 7) return m;
    return `${m.split(':').slice(0, 2).join(':')}:…`;
  });
  // Fichas largas (sesiones, enlaces de recuperación, claves): letras y cifras mezcladas, 24 o más.
  s = s.replace(/[A-Za-z0-9_+-]{24,}={0,2}/g, (m) => (/\d/.test(m) && /[A-Za-z]/.test(m) ? '[ficha]' : m));
  // Carpetas personales en rutas de este equipo.
  s = s.replace(/([A-Za-z]:\\Users\\|\/home\/|\/Users\/)[^\\/\s]+/g, '$1~');
  return s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}…` : s;
}

function rotate(file) {
  try {
    if (fs.statSync(file).size < LOG_MAX) return;
  } catch {
    return;
  }
  const at = (i) => file.replace(/\.log$/, `.${i}.log`);
  fs.rmSync(at(LOG_FILES - 1), { force: true });
  for (let i = LOG_FILES - 2; i >= 1; i--) if (fs.existsSync(at(i))) fs.renameSync(at(i), at(i + 1));
  fs.renameSync(file, at(1));
}

/** Ruta del registro (para la guía y las pruebas). */
export const errorLogPath = () => dataPath('registro', 'errores.log');

/**
 * Apunta un error. `extra` son datos sin nada personal (la ruta como patrón, el método…).
 * @param {string} tag
 * @param {unknown} err
 * @param {Record<string, string | number | undefined>} [extra]
 */
export function logError(tag, err, extra = {}) {
  let line = '';
  try {
    const e = /** @type {any} */ (err);
    const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    const where = e instanceof Error && e.stack ? e.stack.split('\n').slice(1, 6).map((l) => l.trim()).join(' | ') : '';
    const bits = Object.entries(extra).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${k}=${v}`).join(' ');
    line = scrub(`${new Date().toISOString()} [${tag}] ${msg}${bits ? ` · ${bits}` : ''}${where ? ` · ${where}` : ''}`).replace(/[\r\n]+/g, ' ');
    console.error(line);
    const file = errorLogPath();
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    rotate(file);
    fs.appendFileSync(file, `${line}\n`, { mode: 0o600 });
  } catch (e) {
    try {
      console.error(`[registro] no se pudo apuntar el error: ${scrub(/** @type {Error} */ (e)?.message)}`);
    } catch {}
  }
}
