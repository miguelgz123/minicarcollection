# M2 Machines · fuente del catálogo

| | |
|---|---|
| Fuente | M2 Machines Wiki · https://m2machines.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 1572 artículos, 8558 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape-fichas.mjs --marca=m2` (una petición cada vez, con pausa y User-Agent genérico); vuelta a extraer sin red el 2026-12-10 desde la copia de la descarga |
| Filas descargadas | 109 (`versions.ndjson`) |
| Fichas importadas | 109 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=m2`) |
| Clase | 106 coches · 3 otros productos · 0 monster trucks |
| Con foto enlazada | 109 |
| Con referencia del fabricante | 109 |
| Años | 2009–2022 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

El extractor solo saca 109 fichas de las 1.572 páginas: la mayoría de páginas no tiene ni ficha ni tabla que se pueda leer de forma fiable. Queda para mejorar. Revisión del 2026-12-10: el extractor leía la línea «Related:» de la página, así que 31 fichas salían con la referencia de otra ficha como nombre o como serie. 24 se corrigen con la cabecera de la página; 7 no tienen la serie enlazada y se excluyen (31500-S14, 31500-S15, 32500-S05, 32500-S55, 32500-S56, 63800-S01, 63800-S02). Antes eran 116.

Atribución en la web: cada ficha enlaza a su página de origen y dice «M2 Machines Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
