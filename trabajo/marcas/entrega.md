# Varias marcas en el catálogo · entrega (2026-12-10)

**Qué entrego:** el catálogo acepta las 17 marcas de la lista (las 13 del competidor más Greenlight, Johnny Lightning, Auto World y M2 Machines). Hay 9 marcas importadas de wikis abiertas (92.001 fichas). Las otras 8 se pueden elegir con una ficha mínima que añade el coleccionista. Búsqueda, ficha, garaje, vender, sugerir, escáner y eBay distinguen la marca.
**Cómo se comprueba:** 8 pruebas nuevas en `pruebas/auto/marcas.test.mjs`. `npm test` pasa entero (112 de 112). `tsc --noEmit` y `next build` terminan sin errores. `i18n-check` da 0 frases sin traducir. Se han abierto las páginas en el servidor de desarrollo y se ha medido la búsqueda: la más lenta tarda 32 ms de mediana.

## 1. Marcas

Fuente consultada el 2026-12-09: la API pública de MediaWiki de cada wiki de Fandom (`/api.php`). Se hizo una petición cada vez, con pausa y un User-Agent genérico. La licencia se comprobó en `meta=siteinfo&siprop=rightsinfo` de cada wiki («CC-BY-SA», https://www.fandom.com/licensing) y en https://community.fandom.com/wiki/Help:Licensing: el texto es CC BY-SA 3.0. Las fotos no se guardan, solo el enlace. El sondeo completo está en `sondeo-2026-12-09.ndjson`, y cada marca importada tiene su ficha en `data/catalog/<clave>/FUENTE.md` (fecha, fuente, licencia y recuentos).

| Marca | Fuente | Licencia comprobada | Fichas importadas | Estado |
|---|---|---|---|---|
| Hot Wheels | hotwheels.fandom.com | CC BY-SA 3.0 | 56.404 | Ya estaba. Las filas antiguas reciben `maker = 'Hot Wheels'` y su licencia |
| Matchbox | matchbox.fandom.com (2.917 art.) | CC BY-SA 3.0 | 22.570 | Importada. 2.386 van a «otros» (otras escalas) |
| Tomica | tomica.fandom.com (11.318 art.) | CC BY-SA 3.0 | 9.655 | Importada. Pocas fichas con referencia (1.264) o con escala |
| Mini GT | minigt.fandom.com (867 art.) | CC BY-SA 3.0 | 1.535 | Importada. El casting incluye la decoración, así que cada ficha cuenta como un modelo |
| Maisto | maisto.fandom.com (838 art.) | CC BY-SA 3.0 | 1.244 | Importada. La wiki no da la escala |
| Tarmac Works | tarmacworks.fandom.com (809 art.) | CC BY-SA 3.0 | 327 | Importada. La escala sale de la referencia (T64, T43, T18) |
| M2 Machines | m2machines.fandom.com (1.572 art.) | CC BY-SA 3.0 | 109 | Importada a medias: el extractor solo saca 109 fichas de 1.572 páginas (eran 116; ronda 2: 7 excluidas) |
| Inno Models | inno64.fandom.com (24 art.) | CC BY-SA 3.0 | 108 | Importada (wiki pequeña) |
| Majorette | majorette-cars.fandom.com (44 art.) | CC BY-SA 3.0 | 42 | Importada (wiki pequeña). Ronda 2: las 23 series «List of …» quedan vacías |
| Kaido House | sin wiki (404) | — | 0 | Ficha de usuario; «catálogo en construcción» |
| BBR | sin wiki (404) | — | 0 | Ídem |
| Pop Race | sin wiki (404) | — | 0 | Ídem |
| Bburago | sin wiki (404) | — | 0 | Ídem |
| Jada | sin wiki (404) | — | 0 | Ídem |
| Greenlight | greenlight-collectibles.fandom.com (2 artículos, vacía) | CC BY-SA, pero sin contenido | 0 | No se importa. Ficha de usuario |
| Johnny Lightning | sin wiki (404) | — | 0 | Ficha de usuario |
| Auto World | sin wiki (404) | — | 0 | Ficha de usuario |

Además se miró diecast.fandom.com: tiene 6 artículos genéricos y no se usa. Ninguna fuente bloqueó las peticiones. No se ha copiado nada de tiendas ni de Diecarz, y no hay ninguna ficha escrita de memoria.

## 2. Decisiones de diseño

- **`maker` frente a `brand`.** `cars.brand` ya era la marca del coche real (Porsche, Ford…; `lib/brand.mjs`), así que la marca del juguete va en una columna nueva, `cars.maker`. Es obligatoria y vale «Hot Wheels» por defecto. Un modelo pasa a ser el par (maker, casting): el «'67 Mustang» de Hot Wheels y el de Matchbox son modelos distintos.
- **Esquema v5** (`lib/dbcore.mjs`): columnas `maker`, `scale`, `maker_ref` (referencia del fabricante, única dentro de cada marca), `licence` por fila y `added_by` (quién creó una ficha de usuario).
- **Esquema v7, añadido hoy:** índices `(maker, casting, year)` y `(kind, maker, casting, year)`. Sin ellos, agrupar por (maker, casting) obligaba a ordenar las 92.000 filas: la portada de /descubrir tardaba 85–90 ms solo en esa consulta, más el recuento. La v6 es de otro productor (precios) y no la he tocado.
- **Ids.** Las otras marcas usan `<clave>--<id>` (por ejemplo `tarmac--…`) y las fichas de usuario `usr--<base36>`. El importador de una marca solo toca sus propias filas y nunca toca las de usuario. Si la referencia de una ficha importada choca con la de una ficha de usuario, gana la del usuario y la importada se queda sin referencia.
- **Tipo y precio.** Los tipos (Treasure Hunt, Redline…) y el precio de demostración de `lib/pricing.mjs` son de Hot Wheels. Las otras marcas van como `mainline`, con precio 0 (sin estimación) y tendencia 0. No se inventa ninguna etiqueta ni ningún precio.
- **Escala grande.** Una escala de 1:50 o mayor (1:43, 1:24, 1:18…) va a «otros productos», tanto al importar como en las fichas de usuario, porque la sección se llama «Coches 1:64».
- **Fichas de usuario** (`/garaje/nuevo`, `app/marca-actions.ts`, validación en `lib/ficha-usuario.mjs`): marca, nombre, referencia, año, escala y foto opcional. La ficha del catálogo es pública y no lleva foto. La foto se queda en el garaje de quien la sube y respeta su privacidad. Si la referencia limpia ya existe en esa marca, se reutiliza la ficha y no se crea otra. Topes (ronda 2): 10 fichas por hora y 30 al día por usuario, además de los topes del garaje.

## 3. Cambios en la app

- **/descubrir** (`app/descubrir/page.tsx`): filtro `fab` en el mismo formulario de filtros, una sección «Fabricante» con el recuento por marca, el aviso «Catálogo en construcción: añade el tuyo» en las marcas sin fichas y enlaces de modelo que conservan la marca. Escribir la marca en el buscador («matchbox mustang») la convierte en filtro (`marcaEnTexto`). No he tocado `components/estilos/Filtros.tsx`.
- **/marcas** (nueva): lista de fabricantes con su recuento, su fuente y el estado del catálogo.
- **Ficha del coche:** fabricante, escala, «Marca del coche», referencia (o Toy #), migas con la marca y atribución con el nombre de la wiki y la licencia de la fila.
- **Garaje:** botón «Añadir a mano». **Vender:** enlace a `/garaje/nuevo?desde=vender`, que vuelve a la venta con el coche ya puesto. **Sugerir:** selector de marca cuando no hay coche y enlace para añadirlo a mano.
- **Escáner** (`lib/escaner.mjs`): Claude devuelve también `maker`. Si la marca es una de la lista y no es Hot Wheels, se busca primero por su referencia. Si no aparece, se busca por nombre dentro de la marca y, si tampoco, en todo el catálogo. Hot Wheels sigue con su código de cartón.
- **eBay** (`lib/ebay.ts`): solo se cambia la palabra fija «Hot Wheels» por `car.maker` en la búsqueda.
- **Textos:** la descripción del sitio, novedades, la bienvenida de la app, el placeholder del buscador y los textos legales (marcas de terceros de Mattel y de los demás titulares, contenido de las wikis de Fandom y fichas de coleccionistas, servidores de imágenes; fecha 2026-12-10), con sus traducciones al inglés (`lib/i18n/en/marcas.ts` y otros).
- **Importador** (`scripts/import-catalog.mjs --marca=<clave>`) y extracción (`scripts/catalog/*`, perfiles en `scripts/catalog/marcas.mjs`).

## 4. Comprobaciones

| Qué | Resultado |
|---|---|
| `node --test pruebas/auto/marcas.test.mjs` | 8/8. Cubre: esquema v5; unicidad de (maker, maker_ref); marcaEnTexto, marcaValida, slugs, wikiDeUrl y escalas; ficha de usuario con sus 5 errores. Importador en subproceso: prefijo, licencia, precio 0, 1:43 a «otros», choque con una ref de usuario, id repetido, línea rota, Hot Wheels y usuario intactos, FTS completo, retirada al reimportar (salvo lo que está en un garaje). Escáner: marca + referencia, toy_number sin distinguir mayúsculas, vuelta a todo el catálogo y Hot Wheels por código |
| `npm test` (después de `next build`) | 112/112 |
| `npx tsc --noEmit` | sin errores |
| `node tools/i18n-check.mjs` | 1429 frases, 0 sin traducir |
| `npx next build` | termina bien |
| Servidor de desarrollo (puerto 3210) | 200 en /descubrir, `?fab=kaido-house` (sale «Catálogo en construcción: añade el tuyo.»), `?fab=tomica`, `?q=matchbox+mustang` (35 modelos con enlaces `fab=matchbox`), /marcas y la ficha de un Tarmac (sale «Tarmac Works Wiki» y CC BY-SA 3.0). Con la sesión temporal de la cuenta `demo`, borrada después: 200 en `/garaje/nuevo?marca=kaido-house` (Kaido House preseleccionada), `?desde=vender` («Añadir y seguir con la venta»), /garaje, /vender y /sugerir (con selector de marca) |
| Velocidad (`medir-busqueda/mide.mjs`, base real de 92.001 fichas, 5 pasadas) | La más lenta es searchModels en la portada de /descubrir (kind=car): **32 ms de mediana**, 34 ms de máximo. Siguen «q=a» (31 ms de mediana, una pasada de 83 ms) y la búsqueda sin filtros (25 ms). Antes de la v7, la búsqueda sin filtros tardaba 92 ms de mediana (138 ms de máximo). searchCars no pasa de 20 ms de mediana |

## 5. Lo que no está comprobado o queda pendiente

- **Envío del formulario de `/garaje/nuevo` por HTTP.** No lo he probado de punta a punta (la acción de servidor necesita la sesión y el id de acción de Next). Sí están probadas la validación (`fichaUsuario`), el esquema y la unicidad de la referencia. Conviene que lo pruebe una persona en el navegador o que se añada al `web.test.mjs`.
- **`components/estilos/` no se ha tocado** (era una condición del encargo):
  - `Buscador.tsx` enlaza los modelos sin `fab` y usa `key={m.casting}`, así que dos modelos con el mismo casting y distinta marca pueden chocar en el desplegable;
  - varios textos de los temas siguen diciendo «Hot Wheels»;
  - /marcas no está en el menú: se llega desde /descubrir.
- **`app/m/vender` (la app móvil)** no tiene enlace para añadir a mano.
- **`lib/precios.ts`** es de otro productor. Puede usar `car.maker` para buscar precios de otras marcas, pero no lo he tocado.
- **Textos legales.** Cambiados sin revisión de abogado, que es la decisión vigente (commit 678cb75). Miguel debería leer el párrafo de marcas y el de contenido.
- **Calidad de los datos de cada marca.** M2 está incompleta (116 de 1.572 páginas). Majorette tiene series con nombre de página. Maisto no trae escala. Tomica trae poca referencia. Mini GT tiene un modelo por decoración. Están detalladas en cada `FUENTE.md`.
- **Precio y tipos de las otras marcas.** No hay modelo ni datos reales: se muestran sin estimación.
- **Fotos.** Solo se enlazan las de las wikis, y cada foto tiene su propia licencia en su página de archivo, igual que en Hot Wheels.
- **Pruebas.** `pruebas/auto/web.test.mjs` y otras pruebas tienen cambios de otros productores: las he pasado, no las he revisado.

## 6. Archivos

- **Nuevos:**
  - `lib/marcas.mjs`, `lib/ficha-usuario.mjs`, `app/marca-actions.ts`, `app/garaje/nuevo/page.tsx`, `app/marcas/page.tsx`, `lib/i18n/en/marcas.ts`;
  - `scripts/catalog/marcas.mjs`, `scripts/catalog/probe-wikis.mjs`, `scripts/catalog/scrape-fichas.mjs`;
  - `pruebas/auto/marcas.test.mjs`;
  - `data/catalog/<clave>/` (versions.ndjson y FUENTE.md; `raw/` va fuera de git);
  - `trabajo/marcas/` (esta entrega, registros, sondeo y `medir-busqueda/`).
- **Modificados:**
  - `lib/dbcore.mjs` (v5 y v7), `lib/queries.ts`, `lib/escaner.mjs`, `lib/ebay.ts` (una línea y el tipo), `lib/site.ts`, `lib/legal.ts`;
  - `lib/i18n/en.ts`, `lib/i18n/en/{base,catalog,movil,social}.ts`;
  - `scripts/import-catalog.mjs`, `scripts/catalog/{lib-fetch,scrape}.mjs`;
  - `app/descubrir/page.tsx`, `app/coche/[id]/page.tsx`, `app/garaje/page.tsx`, `app/vender/page.tsx`, `app/sugerir/page.tsx`, `app/social-actions.ts`, `app/novedades/page.tsx`, `app/m/bienvenida/page.tsx`;
  - `.gitignore` (`data/catalog/*/raw/`).
- **Base local** `data/app.db`: en la v7, con las 9 marcas importadas. No está en git.

## 7. Ronda 2 (2026-12-10): correcciones de la revisión

Aplica los hallazgos 1 a 6 de `revision.md`. El del Buscador no se toca aquí porque lo lleva otro productor.

| # | Hallazgo | Qué se ha hecho |
|---|---|---|
| 1 | La base de producción solo traía Hot Wheels | `scripts/base-produccion.mjs` importa Hot Wheels y todas las marcas de `scripts/catalog/marcas.mjs`, y no arranca si falta el `versions.ndjson` de alguna. Al final se para con error si falta una marca o sobra alguna inesperada, o si hay usuarios, sesiones, anuncios, tratos, publicaciones, garajes o fichas de usuario (los datos de demostración); también comprueba el esquema, el buscador y la integridad. Los restos de plantilla y las series «List of …» se comprueban en la prueba (todas las fuentes) y en el importador (que los filtra) |
| 2 | Maisto: 291 fichas con el nombre `PAGENAME` (y 2 en Matchbox) | El extractor (`lib-wikitext.mjs`: `setPageTitle`, `MAGIC_TITLE`; lo usan `scrape.mjs` y `scrape-fichas.mjs`) cambia `{{PAGENAME}}` y sus variantes por el título de la página. Se volvió a extraer sin red desde la copia de la descarga. Además, el importador descarta cualquier fila que aún traiga `{{…}}` o una palabra mágica sin expandir, en todas las marcas, Hot Wheels incluida. Resultado: Maisto, 341 nombres y 69 modelos corregidos, ninguna excluida. Matchbox, 2 nombres, 2 modelos y 4 series |
| 3 | M2: una referencia como nombre o la referencia de otra ficha como serie. Majorette: series «List of …» | M2: el extractor ya no lee la línea «Related:» ni los enlaces a referencias. 24 fichas se corrigen y 7 se excluyen porque su serie no está enlazada en la página (31500-S14, 31500-S15, 32500-S05, 32500-S55, 32500-S56, 63800-S01 y 63800-S02): M2 baja de 116 a 109. El importador descarta además cualquier fila cuyo nombre o modelo sea una referencia, y vacía la serie cuando es una referencia, una plantilla o un «List of …». Majorette: 23 series vaciadas. Matchbox: 77. Los recuentos están en cada `FUENTE.md`, que ahora se genera con `trabajo/marcas/fuentes.mjs` |
| 4 | Las fichas de usuario no se podían denunciar | `lib/moderation.ts` añade el tipo `car` («Ficha de catálogo») a `REPORT_KINDS`. `reportTarget` solo admite fichas de usuario cuyo autor siga existiendo, y nunca para el propio autor; `fichaDenunciaHref(id)` da el enlace `/denunciar?tipo=car&id=…`. En `/admin/denuncias` se ven la ficha y el enlace, y el botón «Retirar la ficha» (`removecar` en `app/account-actions.ts`) solo actúa si la ficha sigue siendo del autor denunciado (`retirarFicha` en `lib/ficha-usuario.mjs`). Si la ficha no está en anuncios, tratos ni garajes ajenos, se borra con sus filas del garaje del autor, sus fotos, deseos, listas y caché de precio. Si lo está, se vacía («Ficha retirada», sin referencia, serie ni foto) y sale del buscador. Las demás denuncias abiertas de esa ficha se cierran con ella. El nombre y la referencia pasan por `cleanText`, el mismo filtro que el resto de textos de usuario (quita caracteres de control, invisibles y bidi), y `linea()` hace lo mismo en `lib/ficha-usuario.mjs` |
| 5 | Sin tope real ni control de duplicados | Como mucho 10 fichas por hora y 30 al día por usuario (`allow`/`used` de `lib/safe.ts`), con el error «tope» en `/garaje/nuevo`. Si no se da referencia y ya existe una ficha de la misma marca, con el mismo nombre (o modelo) y año, no se crea otra: la página la ofrece con un enlace y dice cómo añadirla al garaje |
| 6 | El texto de la ficha de usuario hablaba de una foto que no lleva | Texto nuevo: «Ficha añadida por un coleccionista, sin foto de catálogo.», con su traducción. `lib/legal.ts` no se ha tocado. **Falta aplicarlo en `app/coche/[id]/page.tsx`**, que no podía tocar porque otro productor está con esa página; se indica abajo |

**Lo que tiene que aplicar quien lleve `app/coche/[id]/page.tsx`:**
1. Cambiar `t('Ficha añadida por un coleccionista; la foto es suya.')` por `t('Ficha añadida por un coleccionista, sin foto de catálogo.')`.
2. Junto a ese texto, poner el enlace para denunciar, importando `fichaDenunciaHref` de `@/lib/moderation`:
   `{car.added_by != null && !car.source_url && fichaDenunciaHref(car.id) && <Link href={fichaDenunciaHref(car.id)!}>{t('Denunciar esta ficha')}</Link>}`

Mientras esto no se aplique, la ficha sigue mostrando el texto antiguo (su traducción se mantiene en `lib/i18n/en/marcas.ts`) y solo se llega a la denuncia con la URL directa.

**Comprobaciones de la ronda 2.** No he ejecutado `next build` ni `npm test` (los usa otro productor).

| Qué | Resultado |
|---|---|
| `node --test pruebas/auto/marcas.test.mjs` | 12/12 (eran 8). Pruebas nuevas: `PAGENAME` resuelto con la URL de origen o excluido, y series «List of …» o de referencia vaciadas («3 filas importadas, 3 descartadas»); ninguna fuente de `data/catalog/` con restos de plantilla ni con «List of» fuera de Hot Wheels; `linea()` quita caracteres de control y bidi; `retirarFicha` en sus dos casos, borrar y vaciar |
| `npx tsc --noEmit` | sin errores |
| `node tools/i18n-check.mjs` | 1464 frases, 0 sin traducir |
| `node scripts/base-produccion.mjs` en `trabajo/_pruebas/base-prod-marcas-r2` (registro en `base-prod-marcas-r2.log`) | Termina bien: esquema v7, 91.994 coches de 9 marcas, 0 usuarios, integridad correcta, 0 «List of» y 0 `PAGENAME`. Por marca: Hot Wheels 56.404, Matchbox 22.570, Tomica 9.655, Mini GT 1.535, Maisto 1.244, Tarmac 327, M2 109, Inno 108 y Majorette 42 |
| Base local reimportada (`data/app.db`) | Mismos recuentos, 0 `PAGENAME` en todas las marcas |

**Sin verificar o pendiente:**
- El enlace de denuncia y el texto nuevo de la ficha dependen de las dos líneas de arriba.
- La denuncia, «Retirar la ficha», el tope y el aviso de duplicado no se han probado en el navegador ni por HTTP, porque necesitan servidor compilado. Están probados `retirarFicha` y la compilación de tipos. Conviene que lo pase quien haga `npm test` o una persona.
- La base local conserva 8 series «List of 1973 …» en Hot Wheels: no he reimportado Hot Wheels. La base de producción ya sale sin ellas, y la próxima importación de Hot Wheels las vacía.
- Majorette: en algunas fichas el año puede ser el de la página índice y no el del modelo (hallazgo 7). Anotado en su `FUENTE.md`, sin corregir.
- `trabajo/_pruebas/base-prod-marcas-r2/` se queda en disco (git la ignora): la guardia no deja borrar. Se puede mover a `_archivo/` o quitar a mano.

**Archivos de la ronda 2:**
- `scripts/base-produccion.mjs`, `scripts/import-catalog.mjs`, `scripts/catalog/{lib-wikitext,scrape,scrape-fichas}.mjs`;
- `lib/moderation.ts`, `lib/ficha-usuario.mjs`, `app/marca-actions.ts`, `app/account-actions.ts`, `app/admin/denuncias/page.tsx`, `app/garaje/nuevo/page.tsx`;
- `lib/i18n/en/{marcas,comunidad}.ts`, `pruebas/auto/marcas.test.mjs`;
- `data/catalog/{matchbox,maisto,majorette,m2}/versions.ndjson`, `data/catalog/*/FUENTE.md`;
- `trabajo/marcas/fuentes.mjs` (nuevo).
