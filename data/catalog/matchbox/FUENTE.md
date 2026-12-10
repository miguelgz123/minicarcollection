# Matchbox · fuente del catálogo

| | |
|---|---|
| Fuente | Matchbox Cars Wiki · https://matchbox.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 2917 artículos, 46172 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape.mjs --marca=matchbox` (una petición cada vez, con pausa y User-Agent genérico); vuelta a extraer sin red el 2026-12-10 desde la copia de la descarga |
| Filas descargadas | 22570 (`versions.ndjson`) |
| Fichas importadas | 22570 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=matchbox`) |
| Clase | 20188 coches · 2382 otros productos · 0 monster trucks |
| Con foto enlazada | 20755 |
| Con referencia del fabricante | 2243 |
| Años | 1953–2027 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

Tablas «Versions» de las páginas de cada casting, como en Hot Wheels. 2.386 fichas son de otras escalas o productos y van a «otros». Revisión del 2026-12-10: las variables de plantilla sin expandir ({{PAGENAME}}) se resuelven con el título de la página (2 nombres, 2 modelos y 4 series) y las 77 series «List of …» (índices de la wiki, no series) quedan vacías.

Atribución en la web: cada ficha enlaza a su página de origen y dice «Matchbox Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
