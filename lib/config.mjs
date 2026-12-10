// Configuración de producción en un solo sitio. La lista completa, con explicación, está en .env.example.
// Al arrancar en producción se comprueba todo esto (instrumentation.ts): si falta algo, la web no arranca.
//
// PRUEBA_LOCAL=1 se salta la comprobación para probar la versión de producción en este equipo. Nunca en el servidor.
export const isTrial = () => process.env.PRUEBA_LOCAL === '1';

/**
 * Problemas que impiden abrir la web al público. Lista vacía = lista para arrancar.
 * @param {Record<string, string | undefined>} env
 * @param {{ demoUsers: number, cars: number }} data
 * @returns {string[]}
 */
export function problems(env, data) {
  /** @type {string[]} */
  const out = [];
  if (!/^https:\/\/[^/\s]+\/?$/.test(env.SITE_URL ?? '')) out.push('SITE_URL: la dirección pública, con https y sin ruta (https://tudominio.com).');
  if (!/^smtps?:\/\/.+/.test(env.SMTP_URL ?? '')) out.push('SMTP_URL: el servidor de correo (smtps://usuario:clave@servidor:465).');
  if (!/@[^\s@]+\.[^\s@]+/.test(env.MAIL_FROM ?? '')) out.push('MAIL_FROM: el remitente de los correos (Nombre <avisos@tudominio.com>).');
  if (!env.DATA_DIR) out.push('DATA_DIR: la carpeta del disco persistente donde viven la base y las fotos.');
  for (const k of ['LEGAL_OWNER', 'LEGAL_TAX_ID', 'LEGAL_ADDRESS', 'LEGAL_EMAIL', 'LEGAL_HOSTING']) {
    if (!env[k]?.trim()) out.push(`${k}: dato obligatorio de los textos legales.`);
  }
  if (data.cars < 1000) out.push('El catálogo está vacío: ejecuta «npm run db:import» con el mismo DATA_DIR.');
  if (data.demoUsers > 0) out.push('La base tiene las cuentas de ejemplo, con contraseña conocida: usa una base nueva, sin «npm run db:seed».');
  return out;
}

/**
 * Avisos que no impiden arrancar, pero que hay que resolver en el servidor. Lista vacía = nada que avisar.
 * @param {Record<string, string | undefined>} env
 * @returns {string[]}
 */
export function warnings(env) {
  /** @type {string[]} */
  const out = [];
  const key = env.BACKUP_KEY ?? '';
  if (!key) out.push('BACKUP_KEY: sin clave, las copias se guardan sin cifrar. Genera una (openssl rand -base64 32) y guárdala también fuera del servidor.');
  else if (key.length < 20) out.push('BACKUP_KEY: la clave es demasiado corta (mínimo 20 caracteres).');
  // Precios de eBay (lib/precios-core.mjs). Solo se nombran las variables; sus valores no se escriben nunca.
  const hayEbay = !!(env.EBAY_CLIENT_ID?.trim() && env.EBAY_CLIENT_SECRET?.trim());
  if (env.PRECIOS_EBAY_AGREGADOS === '1' && !hayEbay) out.push('PRECIOS_EBAY_AGREGADOS=1 sin EBAY_CLIENT_ID y EBAY_CLIENT_SECRET: los precios de eBay quedan sin fuente.');
  const tope = Number.parseInt(env.PRECIOS_EBAY_TOPE_DIA ?? '', 10);
  if (Number.isFinite(tope) && tope > 4500) out.push('PRECIOS_EBAY_TOPE_DIA: más de 4500 llamadas al día; se limita a 4500 (el cupo gratuito de eBay es 5000).');
  return out;
}
