/**
 * Ruta interna segura para redirigir. Se resuelve como lo haría el navegador («/.//otra.web» y «/a/..//otra.web»
 * acaban en «//otra.web», que es otra página) y se devuelve ya resuelta.
 * @param {unknown} n @param {string} [fallback]
 */
export function safePath(n, fallback = '/') {
  if (typeof n !== 'string' || !/^\/[^\\\u0000-\u001f]*$/.test(n)) return fallback;
  try {
    const u = new URL(n, 'http://interno.invalid');
    return u.origin === 'http://interno.invalid' && !u.pathname.startsWith('//') ? u.pathname + u.search + u.hash : fallback;
  } catch { return fallback; }
}
