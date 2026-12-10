# Majorette · fuente del catálogo

| | |
|---|---|
| Fuente | Majorette Cars Wiki · https://majorette-cars.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 44 artículos, 396 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape.mjs --marca=majorette` (una petición cada vez, con pausa y User-Agent genérico); vuelta a extraer sin red el 2026-12-10 desde la copia de la descarga |
| Filas descargadas | 42 (`versions.ndjson`) |
| Fichas importadas | 42 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=majorette`) |
| Clase | 42 coches · 0 otros productos · 0 monster trucks |
| Con foto enlazada | 40 |
| Con referencia del fabricante | 31 |
| Años | 1964–1992 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

Wiki pequeña (44 artículos). Revisión del 2026-12-10: 23 fichas tenían como serie el título de la página («List of 1976 …»), que es un índice de la wiki y no una serie: la serie queda vacía. Pendiente: en algunas fichas el año puede ser el de la página índice y no el del modelo (hallazgo 7 de la revisión, sin corregir).

Atribución en la web: cada ficha enlaza a su página de origen y dice «Majorette Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
