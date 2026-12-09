# Qué busca Mini Car Collection en la web

- **Para qué decisiones:**
  - Catálogo: datos de versiones, series y años de los coches (ampliar o corregir `data/catalog/`).
  - Precios de mercado: qué se paga y qué se pide por un coche, para el modelo de precios y la guía al vender. Hoy los precios de la web son de demostración (`lib/pricing.mjs`); la decisión es no inventar precios medios hasta tener tratos propios (`docs/hoja-de-ruta.md` §2 y §7).
  - Competencia y producto: apps y mercados de coleccionismo (ver `docs/estudio-de-mercado.md` §4).
  - Técnica: generadores 3D, reconocimiento por foto, alojamiento, correo y tiendas de apps (fases B, C y E del plan), con su licencia y su coste.
  - Normativa: marca, datos personales, plataformas de venta entre particulares (DAC7), fotos de terceros.
- **Fuentes preferidas:**
  - **Hot Wheels Wiki** (https://hotwheels.fandom.com), por su API pública de MediaWiki (`/api.php`), como en `scripts/catalog/` (`data/catalog/REPORT.md`). Licencia: los textos de Fandom son CC BY-SA (se cita la fuente y lo derivado se comparte igual); cada foto tiene la licencia que le dio quien la subió. Las fotos se enlazan y no se almacenan (`docs/hoja-de-ruta.md` §9).
  - Documentación oficial de eBay Developers y eBay Partner Network, Mattel y Mattel Creations, las tiendas de apps y los proveedores técnicos.
  - Fuentes de `docs/estudio-de-mercado.md` §7 para mercado y competencia, siempre con fecha de consulta.
- **Fuentes vetadas:**
  - Scraping de eBay, hobbyDB o Wallapop: lo prohíben sus condiciones (y el derecho de bases de datos de la UE). Ver `docs/estudio-de-mercado.md` §5.
  - Precios medios calculados con datos de eBay: su licencia lo prohíbe sin permiso escrito (`docs/hoja-de-ruta.md` §7).
  - Descargar en lote las fotos de la wiki: están tras un muro anti-bots (Cloudflare) y no se intenta saltarlo (`docs/auditoria-diseno.md` §5).
  - Modelos 3D de terceros (por ejemplo Sketchfab) sin revisar su licencia uno por uno.
- **Lo que no se hace:** registrarse, rellenar formularios, descargar archivos, contactar a nadie, saltar muros anti-bots o límites de uso.
