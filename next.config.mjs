const dev = process.env.NODE_ENV !== 'production';

// Qué puede cargar la página. Las fotos del catálogo vienen de la wiki; el recorte de fondo y el 3D usan
// WebAssembly, workers y datos en memoria (blob:, data:). Next necesita guiones en línea para arrancar.
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://static.wikia.nocookie.net",
  `connect-src 'self' data: blob: https://static.wikia.nocookie.net${dev ? ' ws: http://127.0.0.1:*' : ''}`,
  "font-src 'self' data:",
  "worker-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/** @type {import('next').NextConfig} */
const nextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // La web no usa el conversor de imágenes de Next: cerrado para que nadie lo haga trabajar.
  images: { localPatterns: [], remotePatterns: [] },
  // Cabeceras de seguridad para todas las respuestas.
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: CSP },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ],
    }];
  },
};
export default nextConfig;
