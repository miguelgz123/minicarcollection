import type { MetadataRoute } from 'next';

/** Las zonas privadas no se rastrean. El resto, sí. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', disallow: ['/admin/', '/cuenta', '/tratos', '/ventas', '/recuperar', '/avisos/', '/denunciar', '/buscar'] } };
}
