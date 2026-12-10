# Mini GT · fuente del catálogo

| | |
|---|---|
| Fuente | MINI GT Wiki · https://minigt.fandom.com (API pública de MediaWiki, `/api.php`) |
| Licencia | CC BY-SA 3.0 (texto). Comprobada el 2026-12-09 en `meta=siteinfo&siprop=rightsinfo` de la wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing |
| Fotos | No se guardan: solo el enlace a la imagen de la wiki (cada foto tiene su propia licencia en su página de archivo) |
| Tamaño de la wiki (2026-12-09) | 867 artículos, 4973 páginas |
| Descarga | 2026-12-09 · `node scripts/catalog/scrape.mjs --marca=minigt` (una petición cada vez, con pausa y User-Agent genérico) |
| Filas descargadas | 1535 (`versions.ndjson`) |
| Fichas importadas | 1535 (importación del 2026-12-10, `node scripts/import-catalog.mjs --marca=minigt`) |
| Clase | 1535 coches · 0 otros productos · 0 monster trucks |
| Con foto enlazada | 1507 |
| Con referencia del fabricante | 909 |
| Años | 2018–2025 |
| Precio | Sin estimación (0): el modelo de demostración de `lib/pricing.mjs` y los tipos (Treasure Hunt, Redline…) son solo de Hot Wheels |

Una página por modelo con su decoración: el casting incluye la decoración, así que cada ficha es su propio modelo en /descubrir.

Atribución en la web: cada ficha enlaza a su página de origen y dice «Mini GT Wiki · CC BY-SA 3.0» (`app/coche/[id]/page.tsx`).
