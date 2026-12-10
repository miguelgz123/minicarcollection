# Maisto · fuente del catálogo

| | |
|---|---|
| Fuente | Maisto Diecast Wiki · https://maisto.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 838 artículos, 3144 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape.mjs --marca=maisto` (una petición cada vez, con pausa y User-Agent genérico); vuelta a extraer sin red el 2026-12-10 desde la copia de la descarga |
| Filas descargadas | 1244 (`versions.ndjson`) |
| Fichas importadas | 1244 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=maisto`) |
| Clase | 1181 coches · 63 otros productos · 0 monster trucks |
| Con foto enlazada | 751 |
| Con referencia del fabricante | 3 |
| Años | 1988–2026 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

La wiki no da escala por ficha: la columna `scale` queda vacía. Solo 3 fichas tienen una referencia limpia. Revisión del 2026-12-10: 291 fichas salían con el nombre «PAGENAME» (variable de plantilla sin expandir); ahora el extractor la resuelve con el título de la página (341 nombres y 69 modelos corregidos). No se excluye ninguna.

Atribución en la web: cada ficha enlaza a su página de origen y dice «Maisto Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
