// Enlaces que abren la app en iPhone (Universal Links). Apple lo descarga al instalar la app.
// APPLE_TEAM_ID: el identificador del equipo de la cuenta de Apple Developer (10 letras y números).
// Solo se abren en la app las pantallas de la app (/m) y los tratos; el resto de la web sigue en el navegador.
export const dynamic = 'force-dynamic';

export function GET() {
  const team = (process.env.APPLE_TEAM_ID ?? '').trim();
  const details = /^[A-Z0-9]{10}$/.test(team)
    ? [{ appIDs: [`${team}.${process.env.APP_ID || 'com.minicarcollection.app'}`], components: [{ '/': '/m/*' }, { '/': '/m' }, { '/': '/tratos/*' }] }]
    : [];
  return Response.json({ applinks: { details } }, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
