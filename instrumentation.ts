import type { Instrumentation } from 'next';

// Se ejecuta una vez al arrancar el servidor (no al compilar).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return;
  const { startServer } = await import('./lib/startup');
  startServer();
}

// Errores del servidor al atender una página o una acción: van al registro sin datos personales (lib/errlog.mjs).
// Se apunta el patrón de la ruta (/coche/[id]), no la dirección real, y nunca las cabeceras.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { logError } = await import('./lib/errlog.mjs');
  logError('servidor', err, {
    ruta: context.routePath,
    metodo: request.method,
    tipo: context.routeType,
    digest: (err as { digest?: string })?.digest,
  });
};
