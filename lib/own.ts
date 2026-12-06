/** Valor de una tabla por una clave que viene de fuera. Ignora los nombres internos de JavaScript («constructor», «toString»…). */
export const own = <T>(map: Record<string, T>, key: string | null | undefined): T | undefined => (key && Object.hasOwn(map, key) ? map[key] : undefined);
