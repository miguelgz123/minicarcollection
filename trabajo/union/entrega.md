# Unión en la interfaz: precios, marcas y comunidad (10 de diciembre de 2026)

**Qué se entrega.** Lo que entregaron los productores de imagen, precios, marcas y comunidad, ya conectado en las páginas, con el estilo del productor de imagen y sin rediseñar nada. La portada solo cambia en textos.

**Cómo se comprueba.** Con `npm test`, `tsc`, `i18n-check`, `next build` y capturas a 375 y 1440 px, de día y de noche (detalle en §5).

## 1. Precios en las páginas

El componente nuevo es `components/PrecioRef.tsx`. Se apoya en `etiquetaPrecio`, `detallePrecio` y `hayRango` de `lib/precios.ts`.

Cómo se muestra la cifra:
- Con rango (`hayRango`) salen el mínimo, la mediana y el máximo.
- Con 5 a 9 muestras propias sale solo la mediana.
- Siempre se indican las muestras, la fecha y el origen (`detallePrecio`).
- Sin datos sale «Sin datos suficientes».
- Si alguna muestra viene de un usuario del seed, la etiqueta es «En Mini Car Collection · datos de ejemplo».

El bloque de eBay va aparte del propio:
- Solo sale con el interruptor `PRECIOS_EBAY_AGREGADOS` encendido (`ebayVisible`).
- Lleva la etiqueta «eBay · precio pedido en anuncios activos», la etiqueta larga «Precio pedido en anuncios activos de eBay (no es precio de venta)» y el enlace «Ver en eBay».
- Con el interruptor apagado no aparece nada de eBay.

| Página | Qué muestra | Fuente |
|---|---|---|
| Ficha web `app/coche/[id]/page.tsx` | `PrecioRef`: el bloque propio y, aparte, el de eBay. Debajo, «Última venta» y «Ventas». Se quitó «Venta media», que era una media sin mínimo de muestras. | `preciosDe(car, {packaging})`. Puede consultar eBay si el interruptor está encendido y hay claves. |
| Ficha app `app/m/coche/[id]/page.tsx` | `PrecioRef` bajo el precio. La columna derecha muestra «Ventas en la web». La línea de cabecera lleva la marca, y el código usa `maker_ref` cuando no hay `toy_number`. | `preciosDe(car)` |
| Garaje web `app/garaje/page.tsx` | Cifra nueva «Valor de referencia»: la suma de las medianas propias. Lleva «{n} de {total} coches con datos» y su etiqueta. Hay una línea de precio en cada coche del detalle, y la de eBay solo desde la caché. El orden «valor» va por la mediana propia. | `preciosEnCache` (nuevo): la caché de eBay y la fuente propia. Nunca llama a eBay. |
| Garaje app `app/m/garaje/page.tsx` | «Valor de referencia» y «No usamos precios estimados ni de eBay.», más una línea de precio en cada tarjeta. | `precioPropioDe` (nuevo): solo la fuente propia. |
| Mercado web y app (`ShopCard` con la prop `referencia`) | La línea «Mediana X · n muestras · fecha · origen», o «Referencia: sin datos suficientes». La línea de eBay va fuera del enlace de la tarjeta. | `preciosEnCache`, solo caché |
| Vender web `app/vender/page.tsx` | La línea de precio propio dentro de la guía, y la marca en la línea gris. | `precioPropioDe`, **nunca eBay (§9.5)** |
| Vender app `app/m/vender/page.tsx` | Enlace nuevo «¿No está en el catálogo? Añádelo a mano» que lleva a `/garaje/nuevo?desde=vender`. El precio sugerido (`lib/movil.ts`) ya usaba solo ventas y anuncios propios. | Sin eBay |

Decisiones de lectura:
- El valor del garaje solo suma datos propios. Sumar eBay sería un dato derivado (§8.1.4 del contrato de precios).
- En el garaje, cada coche se valora en su formato (suelto o blíster), para no mezclar precios.
- La portada también usa `ShopCard`, así que allí no se activa el precio de referencia (la prop es opcional).

Las demás marcas se ven así:
- `lib/precios.ts` usa `coche.maker` como marca (confirmado).
- Las marcas que no son Hot Wheels no tienen estimación. La ficha muestra «Sin datos suficientes» y nunca «0 €»; la prueba web lo comprueba.

## 2. Dónde queda el modelo de demostración (`lib/pricing.mjs`)

**No aparece en ninguna página como precio.** Queda en estos sitios:

| Dónde | Para qué | Cómo se presenta |
|---|---|---|
| `scripts/import-catalog.mjs:11` (`estimate`) | Rellena `cars.est_price`, `cars.trend_30d` y `tier` al importar | No se muestra |
| `scripts/seed-demo.mjs:160,245,252` | Pone precio a los anuncios del seed y elige las «gangas» | Esos anuncios son de usuarios de ejemplo. `precio-core` los marca con `datosDeEjemplo` y la página dice «datos de ejemplo». |
| `lib/precios-core.mjs:527-528` y `lib/precios.ts` (`demo: true`) | Origen `demo` | Solo si se pide a propósito, con la etiqueta «Precio de demostración, no es un precio real». Hoy no lo pide ninguna página. |
| `lib/queries.ts:12,240,243`, `lib/social.ts:47` | Selecciona `est_price` en las consultas | No llega a ninguna página. Se podría quitar de los SELECT en otra tarea. |
| `app/marca-actions.ts:55` | Las fichas de usuario se guardan con `est_price = 0` | No se muestra |
| `lib/dbcore.mjs:20-28` | Columnas e índices | — |

## 3. Marcas en el chrome

- **Buscador:**
  - `app/buscar/route.ts` devuelve `maker` y `fab`.
  - `components/estilos/Buscador.tsx` agrupa por (marca, casting) y muestra la marca en cada resultado.
  - El enlace del modelo lleva `&fab=` y el texto de ayuda menciona marcas.
- **`/marcas`:**
  - Descubrir ya lo enlazaba en su columna de filtros (`app/descubrir/page.tsx:165`, «Ver todos los fabricantes»).
  - El menú de usuario no lo enlaza (`cuenta-links.ts`), como se pedía.
- **Textos:**
  - Donde decía «{n} Hot Wheels catalogados desde {year}» ahora dice «{n} coches en miniatura catalogados desde {year}». El cambio está en `components/estilos/chrome.tsx`, `homes.tsx`, `temas-a.tsx` y `temas-b.tsx`, con su inglés en `lib/i18n/en/catalog.ts` y `estilos.ts`.
  - La atribución de la wiki y el aviso de Mattel no se han tocado.
- **App:** `app/m/vender` tiene el enlace para añadir a mano.

## 4. Novedades

- El menú sigue apuntando a `/novedades` (el feed).
- Las pestañas Todo, Siguiendo y Lanzamientos (`components/Comunidad.tsx:21`) usan la clase común `.tabs`, la misma de Ventas o del perfil. Por eso siguen el estilo nuevo, incluidos los temas. Se ven en las capturas `novedades-*`.

## 5. Pruebas y comprobación

- **Prueba nueva en `pruebas/auto/web.test.mjs`:** de punta a punta contra `next start`, añade a mano un coche de Kaido House, una marca sin catálogo. Comprueba lo siguiente:
  - el envío de `/garaje/nuevo` crea la ficha en `cars` con su marca, nombre, referencia, escala y `added_by`;
  - el coche entra en el garaje;
  - si se repite la referencia desde «vender», vuelve a `/vender?garaje=` y no duplica la ficha;
  - la ficha web y la de la app dicen «Sin datos suficientes», nunca «0 €», y no muestran eBay;
  - el garaje muestra «Valor de referencia»;
  - `/marcas` y `/descubrir?fab=tomica|kaido-house` responden 200.
- **Prueba nueva en `pruebas/auto/precios.test.mjs`:** vender (web y app) y `lib/movil.ts` no importan nada que lea eBay. Además, el cuerpo de `precioPropioDe` no toca eBay ni la caché.
- **Resultados:**
  - `npx tsc --noEmit`: sin errores.
  - `node tools/i18n-check.mjs`: 0 frases sin traducir.
  - `npx next build`: correcto.
  - `npm test`: 118 de 118 correctas. En la primera pasada falló la parte `/m` de la prueba nueva, porque en producción `/m/*` solo responde a la app; se arregló enviando el `user-agent` de la app (`APP_UA`).
- **Capturas** en `trabajo/union/capturas/`, de día y de noche, a 375 y 1440 px, reducidas. Salen de `node trabajo/_pruebas/imagen/capturas.mjs --union`, que copia `data/app.db` y añade una publicación de prueba solo en la copia. Resultado: 44 imágenes, unos 2,2 MB, de 11 páginas: descubrir, marcas, ficha Hot Wheels (Skyline BNR34), ficha Matchbox (Shelby Cobra 1965), marca sin coches (`/descubrir?fab=kaido-house`), novedades con una publicación, mercado, garaje, vender, y la ficha y el garaje de la app. El script mide el ancho de cada página: todas quedan en 375/375 y 1440/1440.
- **Desbordes encontrados y corregidos** en `app/estilos/paginas.css`:
  - En vender a 375 px la página medía 388 px. La línea de precio (`.pr-line-d`) no se partía y ensanchaba la guía. Ahora se parte en líneas, y así tampoco se corta el origen «datos de ejemplo».
  - En el mercado, esa misma línea cortaba con puntos suspensivos el origen «datos de ejemplo». Se arregló con el mismo cambio.
  - En la cabecera del garaje a 375 px se cortaba la línea «2 de 49 coches con datos · …». La causa era la rejilla `.va` a una columna con `1fr`: la fila de botones la ensanchaba por encima de la pantalla. Ahora es `minmax(0, 1fr)`, la fila de botones salta de línea en móvil y `.va-ref` ocupa todo el ancho. El arreglo vale también para la cabecera del perfil, que usa la misma clase.
- **Observaciones de las capturas (no tocadas):**
  - La atribución del pie dice solo «Hot Wheels Wiki, CC BY-SA», aunque el catálogo ya trae fichas de otras wikis. El encargo pedía no tocarla; los textos legales ya citan las wikis de cada marca.
  - El estado vacío de una marca sin coches (Kaido House) propone búsquedas de Hot Wheels (Skyline, Bone Shaker…).
  - La barra de pestañas fija sale a media imagen en las capturas de página entera. Es cosa de la captura, no de la página.
  - La ficha da una mediana de 12 € con todos los formatos, y el garaje 13 € solo para «Suelto». Es lo esperado, porque el garaje valora cada coche en su formato.

### Archivos que he tocado (sin commit)

- **Nuevo:** `components/PrecioRef.tsx`.
- **Añadido a archivos de otro productor:**
  - `lib/precios.ts`: `preciosEnCache`, `precioPropioDe` y `ebayVisible`;
  - `lib/precios-core.mjs`: `sinDatos`;
  - `lib/i18n/en/precios.ts`: sus traducciones al inglés.
- **Páginas:**
  - `app/coche/[id]` y `app/m/coche/[id]`;
  - `app/garaje/page.tsx` y `app/m/garaje`;
  - `app/vender` y `app/m/vender`;
  - `app/mercado` y `app/m/mercado`.
- **Componentes y búsqueda:**
  - `components/ShopCard.tsx`;
  - `app/buscar/route.ts` y `components/estilos/Buscador.tsx`;
  - los textos de recuento en `components/estilos/chrome.tsx`, `homes.tsx`, `temas-a.tsx` y `temas-b.tsx`, con su inglés en `lib/i18n/en/catalog.ts` y `estilos.ts`.
- **Estilos:** `app/estilos/paginas.css`.
- **Pruebas:** `pruebas/auto/web.test.mjs` y `pruebas/auto/precios.test.mjs` (en ambos, solo pruebas añadidas).
- **Capturas:** `trabajo/_pruebas/imagen/capturas.mjs`, con el modo `--union`.

## 6. Textos legales (no editados por mí)

El productor de marcas cambió en `lib/legal.ts` (diff contra HEAD):
- línea 17: `updated` pasa de 2026-12-06 a 2026-12-10;
- líneas 48 y 49 (EN): «Trademarks and independence» (Hot Wheels y Matchbox son de Mattel; las demás marcas, de sus titulares) y «Catalog content» (las wikis de Fandom de cada marca, CC BY-SA);
- línea 70 (EN): «Who sees it», donde las fotos del catálogo ahora vienen de los servidores de las wikis;
- líneas 86 y 87 (ES): «Marcas e independencia» y «Contenido del catálogo», con el mismo contenido;
- línea 108 (ES): «Quién los ve», igual que la 70.

Miguel debería leerlos.

## 7. Qué queda sin verificar

- El bloque de eBay con el interruptor encendido y datos reales: no hay claves, y no se llama a eBay. Solo se ha comprobado que con el interruptor apagado no sale. El aspecto con datos depende de la caché, que hoy está vacía.
- El rango completo (mín. · mediana · máx.) con 10 o más vendedores reales: en la copia de trabajo ningún coche llega a esa cifra con datos propios.
- La ficha de un coche de otra marca con anuncios propios: no hay ninguno en los datos.
- La app nativa (Capacitor): las páginas `/m/*` se han visto en el navegador, no en un móvil.
- `trabajo/_pruebas/` está en `.gitignore`, así que git no guarda el modo `--union` de `capturas.mjs` ni la copia de la base de datos de las capturas. Si conviene guardar el script, hay que sacarlo de ahí o cambiar el `.gitignore`; no lo he hecho porque es configuración.
- El revisor de marcas devolvió `cambios` a las 00:50 (`trabajo/marcas/revision.md`). Si el productor de marcas cambia algo, puede que haya que volver a pasar las capturas y las pruebas de esta unión.

## Cierre (10 de diciembre de 2026, 12:09–12:15)

El productor anterior se colgó durante el cierre, cuando ya había escrito el código y las pruebas pero sin anotar nada. Un productor nuevo ha comprobado los ocho puntos del encargo uno a uno contra el código. Como todos estaban hechos, no ha cambiado código: solo ha ejecutado las comprobaciones, hecho las capturas y escrito esta sección.

| # | Punto | Estado | Dónde |
|---|---|---|---|
| 1 | Texto «Ficha añadida por un coleccionista, sin foto de catálogo.» y enlace «Denunciar esta ficha» (`fichaDenunciaHref`), solo en fichas de usuario (`added_by != null && !source_url`) | Hecho en la web y en la app. El autor no ve el enlace en su propia ficha. | `app/coche/[id]/page.tsx:79,305-306`, `app/m/coche/[id]/page.tsx:34,85-86` |
| 2 | ShopCard no escribe «Referencia: sin datos suficientes» | Hecho: la línea solo sale si hay mediana. La frase queda en la ficha. | `components/ShopCard.tsx:38-39`. Prueba: `web.test.mjs:360` |
| 3 | Filtro por fabricante de la miniatura (`cars.maker`) además del de marca del coche real | Hecho. En Mercado, con los grupos «Fabricante» y «Marca del coche» y `?fab=<slug>`. En Descubrir, con un selector «Fabricante» y la sección «Marca del coche y año». Los textos en inglés están en `lib/i18n`. | `app/mercado/page.tsx:40,51,61-62`, `lib/market.ts:51-54`, `app/descubrir/page.tsx:157-180` |
| 4 | Pie: wikis de coleccionistas en Fandom (CC BY-SA), con el detalle en cada ficha, y Mattel «ni los demás fabricantes» | Hecho en los tres pies (`chrome.tsx:22`, `temas-a.tsx:76`, `temas-b.tsx:8`), con su inglés en `lib/i18n/en/base.ts:26`. Cada ficha enlaza su wiki y su licencia (`app/coche/[id]/page.tsx:304`). | — |
| 5 | Pruebas por HTTP: denuncia de una ficha de usuario, «Retirar la ficha», tope de 10 por hora y aviso de duplicado | Hecho. Está en la prueba `fichas de coleccionista: aviso de duplicado, denuncia, «Retirar la ficha» y tope de 10 por hora` (`pruebas/auto/web.test.mjs:363-411`). Pasa sin cambiar código. | — |
| 6 | eBay solo en la ficha. Con `PRECIOS_EBAY_AGREGADOS=1`, nada de origen `ebay` en ShopCard (mercado web y app) ni en el garaje (web y app). Vender, sin eBay. | Hecho. ShopCard, `app/garaje` y `app/m/garaje` usan `precioPropioDe`. La prueba `eBay solo en la ficha: con el interruptor encendido…` (`web.test.mjs:413-457`) levanta un segundo servidor con el interruptor encendido, claves ficticias y tope diario 0, y llena la caché con datos ficticios (66,66 / 77,77 / 88,88 €). Comprueba que la ficha web y la de la app muestran `pr-ebay` y 77,77, y que `/mercado`, `/m/mercado`, `/garaje` y `/m/garaje` no muestran ninguna de esas cifras ni «precio pedido». `precios.test.mjs` comprueba, leyendo el código, que vender (web y app) no importa nada de eBay. | — |
| 7 | `lib/legal.ts` dice la verdad sobre eBay | Hecho en la línea 50 (inglés, «Links to eBay») y la 88 (español, «Enlaces a eBay»). Dicen que la ficha puede mostrar, en un bloque aparte, mínimo, mediana y máximo de los precios pedidos en anuncios activos de eBay, obtenido de la API de eBay, con enlace a eBay; que no son precios de venta ni una tasación, y que el sitio no está afiliado a eBay. No hablan de permiso ni de acuerdo con eBay. La fecha (`updated`, línea 17) es 2026-12-10. | Diff contra HEAD: 9 líneas cambiadas (17, 48-50, 70, 86-88, 108). Este cierre es responsable de la 50 y la 88; las demás son del productor de marcas (§6). |
| 8 | Comprobación final | Ver abajo | — |

**Comprobaciones del cierre** (salida filtrada):

| Qué | Resultado |
|---|---|
| `npx tsc --noEmit` | código 0, sin errores |
| `node tools/i18n-check.mjs` | 1465 frases traducidas, 0 sin traducir |
| `npx next build` | «Compiled successfully», código 0 |
| `npm test` | 121 pruebas: 121 correctas, 0 fallos, 0 canceladas (30 s) |
| Base de producción de prueba: `node scripts/base-produccion.mjs trabajo/_pruebas/base-prod-union-cierre2` (registro en `base-prod-union-cierre2.log`) | código 0. Esquema v7, 91.994 coches de 9 marcas: Hot Wheels 56.404, Matchbox 22.570, Tomica 9.655, Mini GT 1.535, Maisto 1.244, Tarmac Works 327, M2 Machines 109, Inno Models 108 y Majorette 42. 0 usuarios, integridad correcta. `data/app.db` no se ha tocado: su fecha y su WAL siguen siendo de las 00:34. |
| Capturas: `node trabajo/_pruebas/imagen/capturas.mjs --union mercado,descubrir,coche-usuario,pie` | código 0. 16 imágenes reducidas en `trabajo/union/capturas/`: 4 páginas, a 375 y 1440 px, de día y de noche (12:12-12:13). Las 16 miden su ancho exacto (375/375 y 1440/1440), sin desbordes. Las capturas usan una copia de la base, en la que el script crea la ficha de prueba de otro usuario «Coche de prueba» (Kaido House). |

Capturas revisadas a ojo:
- `coche-usuario-375-dia.jpg`: la ficha técnica muestra «Ficha añadida por un coleccionista, sin foto de catálogo.» y «Denunciar esta ficha». El bloque propio dice «Sin datos suficientes» y no hay bloque de eBay (el interruptor está apagado).
- `pie-1440-dia.jpg`: el aviso dice «…ni por los demás fabricantes. Datos e imágenes de catálogo de wikis de coleccionistas en Fandom (CC BY-SA); el detalle de la fuente está en cada ficha.»

Las otras 14 no las he abierto.

**Lo que queda sin verificar tras el cierre:**
- El bloque de eBay con datos reales: no hay claves (T-5014) y no se ha llamado a eBay. Solo se ha probado con la caché llena de datos ficticios.
- Si `lib/legal.ts` es correcto en lo jurídico: no lo ha revisado un abogado (decisión de Miguel del 10 de diciembre). Según D-5002, mostrar estos datos sin permiso escrito incumple el contrato de la API de eBay (§8.1.4); es un riesgo que Miguel ha aceptado. El texto no afirma que haya permiso.
- La app nativa: las páginas `/m/*` solo se han probado por HTTP, no en un móvil.
- Quedan en disco, ignoradas por git, dos bases de prueba: `trabajo/_pruebas/base-prod-union-cierre/` (la del productor anterior) y `base-prod-union-cierre2/`. Se pueden mover a `_archivo/` o quitar a mano.

## Fuentes

Solo código y datos de esta carpeta (consultados el 2026-12-10). No se ha consultado ninguna web.
