/**
 * Dirección fiable dentro de `x-forwarded-for`, contando desde la derecha. En IPv6 se queda con la red /64,
 * que es lo que recibe cada cliente: si no, tendría millones de direcciones para saltarse los límites.
 * @param {string | null} header @param {string} [proxies]
 */
export function ipFrom(header, proxies) {
  const list = (header ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const hops = Math.max(1, Number.parseInt(proxies ?? '1', 10) || 1);
  const ip = (list[Math.max(0, list.length - hops)] ?? 'local').toLowerCase().slice(0, 60);
  const v4 = ip.match(/^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) return v4[1];
  if (!ip.includes(':')) return ip;
  const [head, tail] = ip.split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const full = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':') + '::/64';
}
