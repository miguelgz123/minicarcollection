# Inno Models · fuente del catálogo

| | |
|---|---|
| Fuente | Inno64 Wiki · https://inno64.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 24 artículos, 561 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape.mjs --marca=inno64` (una petición cada vez, con pausa y User-Agent genérico) |
| Filas descargadas | 108 (`versions.ndjson`) |
| Fichas importadas | 108 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=inno64`) |
| Clase | 108 coches · 0 otros productos · 0 monster trucks |
| Con foto enlazada | 96 |
| Con referencia del fabricante | 101 |
| Años | 2018–2025 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

Wiki pequeña (24 artículos): tablas de lanzamientos. Toda la línea es 1:64 (escala del perfil).

Atribución en la web: cada ficha enlaza a su página de origen y dice «Inno Models Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
