# Tarmac Works · fuente del catálogo

| | |
|---|---|
| Fuente | Tarmac Works Wiki · https://tarmacworks.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 809 artículos, 3575 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape-fichas.mjs --marca=tarmac` (una petición cada vez, con pausa y User-Agent genérico) |
| Filas descargadas | 327 (`versions.ndjson`) |
| Fichas importadas | 327 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=tarmac`) |
| Clase | 298 coches · 29 otros productos · 0 monster trucks |
| Con foto enlazada | 327 |
| Con referencia del fabricante | 325 |
| Años | 2016–2024 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

Una página por modelo. La referencia (T64-…, T43-…, T18-…) da la escala; las de 1:43 y 1:18 van a «otros».

Atribución en la web: cada ficha enlaza a su página de origen y dice «Tarmac Works Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
