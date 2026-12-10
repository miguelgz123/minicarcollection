# Tomica · fuente del catálogo

| | |
|---|---|
| Fuente | Tomica Wiki · https://tomica.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 11318 artículos, 38240 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape-fichas.mjs --marca=tomica` (una petición cada vez, con pausa y User-Agent genérico) |
| Filas descargadas | 9655 (`versions.ndjson`) |
| Fichas importadas | 9655 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=tomica`) |
| Clase | 9369 coches · 286 otros productos · 0 monster trucks |
| Con foto enlazada | 9415 |
| Con referencia del fabricante | 1264 |
| Años | 1970–2027 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

Una página por modelo. Pocas fichas traen referencia (1.264) y escala; las escalas de bolsillo (1:55, 1:60…) se quedan como coches.

Atribución en la web: cada ficha enlaza a su página de origen y dice «Tomica Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
