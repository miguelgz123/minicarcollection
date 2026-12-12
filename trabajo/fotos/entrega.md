# Entrega: fotos del catálogo, en su blíster primero (2026-12-12, productor)

**Qué se entrega.** Una tabla de fotos (migración 11) y un script por lotes que la llena desde las wikis de Fandom. El script trae un clasificador blíster/suelto/otro que explica su decisión y un filtro de calidad. Las fichas tienen pestañas «En su blíster» / «Fuera» y un crédito en cada foto. Se ha pasado un lote real de 2.230 modelos.

**Cómo se ha comprobado.** Con `tsc`, `i18n-check`, 15 pruebas con `node --test` y capturas en Chrome sin ventana contra el servidor de 3210. Detalle al final.

**Esfuerzo:** ha subido. Hizo falta un parser de tablas y galerías de la wiki, y las capturas necesitaron interceptar el CDN de Fandom.

## 1. Diagnóstico

**Antes del cambio:**
- 91.994 modelos en la base. 81.168 tenían imagen y ninguno tenía más de una (`cars.image_url`, enlazada a Fandom).
- El importador antiguo elegía la foto suelta cuando la tabla traía las dos.

**Muestra de 300 modelos** de todas las marcas y épocas, pedida a la API de MediaWiki (`trabajo/fotos/diagnostico/muestra*.json`).

| Qué se encontró | Modelos |
|---|---|
| Sin foto | 42 |
| Con una foto | 184 |
| Con varias fotos | 74 |
| Blíster válido | 31 |
| Suelta válida | 133 |
| Las dos | 8 |
| Solo «otro» | 88 |
| Descartados | 29 |

**Cómo se reconoció cada foto en la muestra:**
- Por la proporción de la imagen: apaisada 151, vertical 13.
- Por texto del nombre o del pie: 18 blíster y 3 suelto.
- Por la columna de la tabla («Carded» / «Loose»): 7.
- Clasificadas como «otro»: 182.
- Cajas cerradas de Tomica: 17.

**Las reglas del clasificador** (`lib/fotos.mjs`, función `clasificar`, que devuelve el motivo), por orden:
1. Columna de la tabla.
2. Palabras en el nombre o el pie: carded, card, blister, package, box, MOC frente a loose, out of package…
3. Sufijo pegado al código (`GHC78-Card.JPG`).
4. Proporción en las marcas sin columna: una foto vertical se toma como blíster.

## 2. Datos (migración 11 de `lib/dbcore.mjs`, ya aplicada a `data/app.db`)

**`car_photos`**: una fila por foto. Campos:
- `kind` (blister/suelto/otro), `url`, `file`, `source`, `page_url` (página de atribución), `author` y `licence`;
- `width`, `height`, `ord` (0 es la principal), `ok`, `why` (motivo del descarte), `origin` (cómo se reconoció) y `fetched_at`.

**Otras tablas y columnas:**
- `photo_pages` controla qué páginas están hechas, para poder reanudar.
- `cars.image_wiki` guarda la imagen original y `cars.image_kind` el tipo de la principal.

**Cómo se elige lo que se ve:**
- La principal es el blíster si pasa el filtro y, si no, la suelta.
- `cars.image_url` sigue siendo lo que se pinta. Sin filas nuevas, el modelo conserva su imagen de siempre.
- Para volver atrás: `UPDATE cars SET image_url = image_wiki`.
- `scripts/import-catalog.mjs` ya no pisa la principal al reimportar.

**Licencia.** Fandom no declara licencia por archivo. Por eso `licence` queda vacía y la atribución es el usuario que subió el archivo más la página del archivo (todo el wiki está bajo CC BY-SA).

## 3. Script y filtro

**Uso:** `node scripts/fotos-catalogo.mjs [--marca=x] [--limite=n] [--desde=pagina] [--mezcla] [--rehacer] [--seco] [--contar]`
- Es reanudable gracias a `photo_pages`.
- Reutiliza el wikitexto ya guardado del catálogo. Solo pide `imageinfo`, de 50 en 50 archivos, con 400 ms de pausa, User-Agent genérico y caché en `data/catalog/<x>/raw/fotos-info.json`.

**El filtro (`calidad`) descarta:**
- imágenes de menos de 200 px;
- proporciones raras (tiras, montajes);
- imágenes genéricas: logotipos, «Image Not Available», placeholders;
- cajas cerradas de Tomica, que no enseñan el coche.

**Lo que NO detecta:**
- un blíster tapado por pegatinas o por una mano, roto, con reflejos o desenfocado;
- una foto de otro coche o de otra versión mal subida;
- marcas de agua;
- un fondo sucio.

**Errores conocidos en la muestra:**
- Daredevil Dexter (una figura) sale como blíster.
- Las cajas de Racing Rigs salen como suelto.
- Las hojas «Overview» de M2 cuentan como «otro».

## 4. Lote real

Se ejecutó `--mezcla --rehacer` sobre 2.230 modelos y 597 páginas. Resultado: 3.136 filas de foto, de las que 274 se descartaron. Hicieron falta 70 peticiones a la API (el segundo pase, 1, por la caché). Informes en `trabajo/fotos/lote/*.json` y `*.log`.

| Marca | Modelos | Principal blíster | Principal suelta | Con las dos | Se quedan como estaban |
|---|---|---|---|---|---|
| Hot Wheels | 1.000 | 173 | 570 | 112 | 257 |
| Matchbox | 451 | 11 | 343 | 5 | 97 |
| Tomica | 200 | 0 | 1 | – | 199 |
| Tarmac | 100 | 95 | 0 | – | 5 |
| M2 | 50 | 2 | 0 | – | 48 |
| Maisto | 306 | 2 | 40 | – | 264 |
| Mini GT | 40 | 0 | 0 | – | 40 |
| Majorette | 42 | 0 | 33 | – | 9 |
| Inno64 | 41 | 0 | 0 | – | 41 |
| **Total** | **2.230** | **283 (12,7 %)** | **987** | **117** | **960** |

**Qué cambia para el usuario:** 254 modelos enseñan ahora una imagen distinta de la de antes.

**Por qué el blíster queda bajo:**
- La wiki de Hot Wheels sube sobre todo fotos sueltas; los blísteres están en galerías de pocas páginas.
- Tomica solo tiene cajas cerradas.
- En Mini GT e Inno64 las fotos no se pueden clasificar con seguridad, así que se dejan como estaban.

**Catálogo completo** (`--contar`, no ejecutado): unas 2.243 peticiones, unos 47 min a 400 ms.

| Marca | Peticiones | Tiempo |
|---|---|---|
| Hot Wheels | 1.380 | 26 min |
| Matchbox | 403 | 8 min |
| Tomica | 365 | 7 min |
| Cada una de las demás | – | 1 min aprox. |

Comando: `node scripts/fotos-catalogo.mjs --marca=<x>` por cada marca, sin `--limite`. Se puede cortar y seguir.

## 5. Web
- `components/FotosFicha.tsx` (nuevo):
  - pestañas con `role=tablist/tab/tabpanel`, `aria-selected` y tabIndex itinerante;
  - las flechas, Inicio y Fin cambian de pestaña y mueven el foco;
  - el crédito «Foto: autor · wiki» enlaza a la página del archivo.
- Ficha de escritorio y ficha móvil: la móvil no tenía atribución y ahora la tiene.
- `components/CarImage.tsx`: una foto vertical lleva la clase `vert`, se muestra con `object-fit: contain` y no pasa por el recorte de fondo.
- Las tarjetas usan `cars.image_url`, que ya es la principal.
- Textos nuevos traducidos en `lib/i18n/en/fotos.ts`.

## 6. Comprobaciones
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 1.646 frases traducidas, 0 sin traducir.
- `node --test pruebas/auto/fotos.test.mjs`: 15 de 15. Cubren:
  - el clasificador y el filtro;
  - el parser de tablas y galerías;
  - la migración y su CHECK;
  - `fotosFicha`;
  - que reimportar no pisa la principal.
- Capturas en `trabajo/fotos/capturas/`, reducidas, a 1280 de noche y a 390 de día:
  - ficha con las dos fotos (`ambas-*`, y `*-fuera` tras pulsar →);
  - ficha móvil (`ambas-movil-*`);
  - ficha solo con suelta (`suelta-*`);
  - Descubrir (`descubrir-*` y `descubrir-tarmac-*`).
- En las capturas se comprobó:
  - las pestañas cambian con el teclado y el foco va a «Fuera»;
  - el crédito es el correcto (Jezza91 en las dos fotos del Chevelle, MazdaL10B en el Impala);
  - el blíster vertical de 3456×4608 se ve entero, con `contain`.
- **Ojo con las capturas:** el CDN de Fandom (`static.wikia.nocookie.net`) devuelve 403 a Chrome sin ventana y a Node. Por eso `capturar.mjs` sustituye cada foto por un rectángulo con su medida real y su tipo. Las capturas prueban la maqueta, no el aspecto de las fotos reales.
- No se han ejecutado `next build` ni `npm test`, como se pidió.

## 7. Sin verificar
- Cómo se ven las fotos reales en un navegador normal: la maqueta sí está comprobada.
- La calidad visual de cada blíster: no se ha revisado a ojo uno por uno.
- El catálogo completo: no se ha ejecutado.
- La licencia exacta de cada archivo: Fandom no la declara por archivo.

**Archivo sobrante:** `trabajo/fotos/capturas/_prueba-img.mjs` es una prueba que la guardia no deja borrar. Se puede mover a `_archivo/`.

## 8. Archivos tocados
- **Nuevos:**
  - `lib/fotos.mjs`
  - `scripts/fotos-catalogo.mjs`
  - `scripts/catalog/lib-fotos.mjs`
  - `components/FotosFicha.tsx`
  - `lib/i18n/en/fotos.ts`
  - `pruebas/auto/fotos.test.mjs`
  - `trabajo/fotos/**`
- **Modificados:**
  - `lib/dbcore.mjs` (migración 11)
  - `scripts/import-catalog.mjs`
  - `components/CarImage.tsx`
  - `app/coche/[id]/page.tsx`
  - `app/m/coche/[id]/page.tsx`
  - `app/estilos/paginas.css` (al final)
  - `lib/i18n/en.ts`
  - `docs/arquitectura.md` (§4.16)
- **Datos:** `data/app.db` (migración y lote).
- **No se han tocado:** `fonts.ts`, `mercado.css` y `.env*`.

## 9. Fuentes (consultadas el 2026-12-12)
- API de MediaWiki de Hot Wheels Wiki: https://hotwheels.fandom.com/api.php (`imageinfo`, `parse`).
- APIs de las wikis de Fandom de las demás marcas, las mismas de las que ya sale el catálogo (`scripts/catalog/`).
- Licencia de Fandom (CC BY-SA): https://www.fandom.com/licensing
- Wikimedia Commons: permitido como fuente, no usado en este lote.
