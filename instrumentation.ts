// Se ejecuta una vez al arrancar el servidor (no al compilar).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return;
  const { startServer } = await import('./lib/startup');
  startServer();
}
