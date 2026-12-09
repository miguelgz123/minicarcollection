// Enlaces que abren la app en Android (App Links). Google comprueba aquí que la web y la app son del mismo dueño.
// ANDROID_CERT_SHA256: huella SHA-256 del certificado con que se firma la app (la de Google Play si firma Google),
// o varias separadas por comas. Sin ella, la lista va vacía y los enlaces se abren en el navegador.
export const dynamic = 'force-dynamic';

export function GET() {
  const prints = (process.env.ANDROID_CERT_SHA256 ?? '').split(',').map((s) => s.trim().toUpperCase()).filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
  const body = prints.length
    ? [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: process.env.APP_ID || 'com.minicarcollection.app', sha256_cert_fingerprints: prints } }]
    : [];
  return Response.json(body, { headers: { 'Cache-Control': 'public, max-age=3600' } });
}
