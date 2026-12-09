import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

/** Permite instalar la web en el móvil como una app (icono propio, pantalla completa, sin barra del navegador). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE.name} — ${SITE.tagline}`,
    short_name: SITE.shortName,
    description: SITE.description,
    id: '/',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0f0f0f',
    theme_color: '#181818',
    categories: ['shopping', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Mercado', url: '/mercado' },
      { name: 'Mi garaje', url: '/garaje' },
      { name: 'Chat', url: '/tratos' },
    ],
  };
}
