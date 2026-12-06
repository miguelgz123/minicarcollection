/**
 * Guarda en memoria el resultado de una consulta del catálogo durante unos minutos. Solo para datos iguales para
 * todo el mundo (nunca por usuario) y que quien los recibe no modifica.
 */
export function memo<A extends (string | number | string[] | undefined)[], R>(fn: (...args: A) => R, seconds = 300): (...args: A) => R {
  const seen = new Map<string, { at: number; value: R }>();
  return (...args: A) => {
    const key = JSON.stringify(args);
    const hit = seen.get(key);
    if (hit && Date.now() - hit.at < seconds * 1000) return hit.value;
    const value = fn(...args);
    // Los argumentos pueden venir de la dirección: se limita cuántos se recuerdan.
    if (seen.size >= 100) seen.clear();
    seen.set(key, { at: Date.now(), value });
    return value;
  };
}
