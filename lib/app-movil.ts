// Qué partes son solo de la app del móvil. La app abre la web con su propia marca en el agente de usuario
// (capacitor.config.ts > appendUserAgent); la web normal no ofrece el escáner.
import { headers } from 'next/headers';
import { isAppUA } from './codigo.mjs';

/** Es la app (o el entorno de desarrollo, o la copia local de pruebas). */
export async function inApp() {
  if (process.env.NODE_ENV !== 'production' || process.env.PRUEBA_LOCAL) return true;
  return isAppUA((await headers()).get('user-agent'));
}

/** La petición viene de nuestra propia web (cabecera Origin igual al host), para las rutas que cambian algo. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'));
  } catch {
    return false;
  }
}
