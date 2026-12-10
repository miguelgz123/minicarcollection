# Precios de mercado (eBay y datos propios): parte de servidor

Entrega del productor, 2026-12-09/10. Encargo del gestor: «los precios salen de eBay y de otras fuentes permitidas, con mínimo, mediana y máximo». Esta entrega es solo la parte de servidor: no se han tocado páginas, componentes ni estilos, y no se ha hecho commit.

## Qué hay

- **Una función para las páginas:** `precioDe(coche)` en `lib/precios.ts`.
  - Devuelve `{ origen, min, mediana, max, muestras, moneda: 'EUR', fecha, fuente, enlace, motivo?, datosDeEjemplo? }`.
  - `origen` es `ebay | propio | demo | sin_datos`.
  - También están `preciosDe(coche)`, que da las dos fuentes por separado para enseñarlas en dos bloques; `etiquetaPrecio(p, t)` y `detallePrecio(p, t, fecha)`, con las traducciones en `lib/i18n/en/precios.ts`.
- **Fuente eBay:** Browse API oficial, solo anuncios activos «Cómpralo ya». Nada de scraping.
  - OAuth de aplicación con `EBAY_CLIENT_ID` y `EBAY_CLIENT_SECRET`. Sin las dos claves no llama a nada y devuelve `sin_fuente`.
  - Las claves y el token no se imprimen ni se registran. Una prueba lo comprueba capturando la consola.
  - Etiqueta: «Precio pedido en anuncios activos de eBay (no es precio de venta)». Nunca «vendido».
- **Cálculo:**
  - **Emparejado:** por marca y referencia del fabricante. Si el título no trae la referencia, por nombre + año + color; «'67» vale como «1967» y «azul» como «blue». Si el título trae otra referencia, se descarta.
  - **Descartes:**
    - lotes y packs (también «x5», «10 pcs»);
    - piezas (también la condición 7000 de eBay);
    - réplicas, custom o restaurados, dañados, solo caja o blíster;
    - variantes especiales: Super Treasure Hunt, Treasure Hunt, STH, Chase, Error, Zamac y Mystery;
    - todo anuncio con subasta, aunque también tenga «Cómpralo ya»;
    - anuncios con variantes.
  - Una palabra de esas listas no descarta si forma parte del nombre del modelo, como «Custom '53 Cadillac» o «Zamac Edition».
  - Después se quitan los atípicos con IQR 1,5; si el IQR es 0, no se recorta. Se convierte a EUR con las tasas del BCE. Si una moneda no tiene tasa, ese anuncio no cuenta.
  - Hacen falta 5 muestras o más. Por debajo, `sin_datos` con el motivo `pocas_muestras`.
- **Fuente propia (Mini Car Collection):** el mismo cálculo y la misma muestra mínima.
  - **Qué cuenta:** las ventas cerradas del último año y los anuncios activos. Siempre se usa el precio público del anuncio. Nunca el del trato (`deals.price`), que es negociado y privado.
  - **Un vendedor, una muestra**, también en ventas: cuenta su venta más reciente y, si no tiene ventas, su anuncio activo más barato.
  - **Con 5 a 9 muestras** solo se publican la mediana y el número de muestras (`min` y `max` a `null`). Con 10 o más, también el mínimo y el máximo (`MIN_MUESTRAS_PROPIO_RANGO`). `hayRango(p)` en `lib/precios.ts` lo dice a las páginas.
  - Si alguna muestra elegida es de un usuario del seed (`USUARIOS_DE_EJEMPLO`: demo, redline_rafa, sth_hunter, garaje_lola, jdm_iker, vintage_paco), lleva `datosDeEjemplo: true` y la etiqueta «datos de ejemplo».
- **Nunca se mezclan:** eBay y los datos propios no van juntos en una misma cifra. El §8.1.2 («Public Display») dice: «eBay Content in a Public Display may not be co-mingled or combined with non-eBay Content». También pide que vaya «visually isolated from third-party listings or other non-eBay information». `precioDe` elige eBay si está permitido y tiene muestra; si no, los datos propios; si no, `sin_datos`.
- **Modelo de demostración:** el de `lib/pricing.mjs` (`est_price`) solo sale con `precioDe(coche, { demo: true })`. Va con origen `demo` y la etiqueta «Precio de demostración, no es un precio real». Ninguna página lo pide.
- **Caché:** migración **v6** de `lib/dbcore.mjs`, añadida después de la v5 (que ya estaba al editar).
  - `price_cache` guarda solo el resumen y el enlace, nunca los anuncios.
    - Vida: un resultado bueno o con pocas muestras vale 6 h (§8.1.3). Un fallo o un resultado sin tasas (`parcial`) vale 15 min. Caduca justo a las 6 h.
    - Las filas de eBay con más de 24 h se borran en cada consulta, también con el interruptor apagado, como mucho una vez cada 15 min.
    - Con el interruptor apagado se borran todas las filas de eBay.
  - `price_calls` lleva las llamadas del día (UTC) y aplica el tope.
  - `fx_rates` guarda las tasas del BCE del día.
  - El refresco es bajo demanda: al pedir un coche cuyo dato tiene más de 6 h.
  - Dos visitas a la vez a la misma ficha hacen una sola llamada, aunque pidan distinto `packaging`: la clave es coche, marca y mercado, y el packaging solo filtra la fuente propia. Esa deduplicación vive ahora en `lib/precios-core.mjs`.
  - Con el tope del día agotado no se piden ni las tasas. Si las tasas fallan, no se reintentan en 15 min.
- **Interruptor `PRECIOS_EBAY_AGREGADOS`:** apagado por defecto. Solo se enciende con `1` exacto.
  - Apagado, no se llama a eBay ni se calcula nada de eBay: solo datos propios o «sin datos suficientes».
  - El enlace a eBay de hoy (`lib/ebay.ts`, `ebayUrl`) no se ha tocado. Tampoco su línea 'Hot Wheels'.
- **La marca es un parámetro:** `precioDe(coche, { marca })`. Si no se pasa, se usa `coche.maker` (la columna de la v5) y, si falta, «Hot Wheels». Para emparejar se usa `maker_ref` si existe; si no, `toy_number`.
- **Configuración:**
  - `lib/config.mjs` avisa al arrancar si `PRECIOS_EBAY_AGREGADOS=1` va sin claves, o si el tope pasa de 4500. Solo nombra las variables, nunca sus valores.
  - `PRECIOS_EBAY_TOPE_DIA`: 500 por defecto, recortado a 4500 como máximo (el cupo gratuito es de 5.000 al día).
  - `PRECIOS_EBAY_MERCADO`: `EBAY_ES` por defecto.

## Archivos

| Archivo | Qué |
|---|---|
| `lib/precios-core.mjs` (nuevo) | Cálculo, emparejado, descartes, IQR, monedas, datos propios, caché, tope, configuración, `precios()` y `elegir()`. Sin Next. |
| `lib/ebay-api.mjs` (nuevo) | Cliente de la Browse API (token de aplicación, búsqueda, enlace a eBay) y descarga de tasas del BCE. `fetch` inyectable. |
| `lib/precios.ts` (nuevo) | `precioDe`, `preciosDe`, `etiquetaPrecio` y `detallePrecio` para las páginas. |
| `lib/i18n/en/precios.ts` (nuevo) y `lib/i18n/en.ts` | Traducciones de las etiquetas. |
| `lib/dbcore.mjs` | Solo el bloque v6. |
| `lib/config.mjs` | Dos avisos en `warnings()`. |
| `deploy/minicarcollection.conf.example`, `docs/arquitectura.md` §4.12 | Los cinco nombres nuevos, sin valores. |
| `pruebas/auto/precios.test.mjs` (nuevo) y `pruebas/auto/fixtures/ebay-browse-ficticio.json` (nuevo, marcado FICTICIO) | 18 pruebas con un fetch falso, sin ninguna llamada real. |
| `trabajo/precios/correo-ebay-borrador.md` (nuevo) | Borrador del correo a eBay pidiendo permiso. **No se envía** y no está en `bandeja_salida/`. |

**Sin tocar, por permisos:** `.env.example`. La lectura está denegada y no me lo he saltado. Hay que añadirle a mano, sin valores: `EBAY_CLIENT_ID=`, `EBAY_CLIENT_SECRET=`, `PRECIOS_EBAY_AGREGADOS=0`, `PRECIOS_EBAY_TOPE_DIA=500` y `PRECIOS_EBAY_MERCADO=EBAY_ES`.

## Cómo se enciende

> **Nota del 2026-12-10 (D-5002):** Miguel decidió no pedir permiso a eBay. Los pasos de abajo que hablan de enviar el correo y esperar el permiso escrito ya no aplican; el correo está en `_archivo/2026-12-10/`. Basta con las claves (T-5014) y el interruptor.

1. Miguel da de alta un keyset de producción en el eBay Developers Program. Es un alta en un servicio externo (N2/N3), así que la decide él.
2. Pone `EBAY_CLIENT_ID` y `EBAY_CLIENT_SECRET` en `.env.local` (y en el `.conf` del servidor). Con eso todavía no se consulta nada, porque el interruptor sigue apagado.
3. Envía el correo de `correo-ebay-borrador.md`, si lo aprueba, después del revisor y de Cumplimiento.
4. **Solo con el permiso escrito de eBay**, pone `PRECIOS_EBAY_AGREGADOS=1`. Opcionalmente ajusta `PRECIOS_EBAY_TOPE_DIA` y `PRECIOS_EBAY_MERCADO`.
5. Primera prueba real: abrir 2 o 3 fichas y mirar `price_calls` y `price_cache`. Es lo que confirma los puntos «sin verificar» de abajo.

## Sitios de la interfaz que deben enseñarlo (pendiente, otra tarea)

Cada sitio debe enseñar mínimo, mediana, máximo, nº de muestras, fecha y origen, con `etiquetaPrecio` y `detallePrecio`. **eBay y los datos propios van en bloques separados**, nunca sumados ni promediados. El bloque de eBay lleva siempre el enlace `p.enlace` a eBay.

- **`app/coche/[id]/page.tsx`:** ficha web. Es el sitio principal y el único que hoy llama a `ebayUrl`.
- **`app/m/coche/[id]/page.tsx`:** ficha móvil.
- **`app/garaje/page.tsx` y `app/m/garaje/page.tsx`:** valor de la colección.
  - Aquí solo los datos propios, o «sin datos», salvo que el permiso de eBay cubra expresamente una suma por colección. Una suma de precios de eBay es otro dato derivado (§8.1.4).
  - Cuidado con el tope: un garaje grande pediría un precio por coche. Para eBay conviene leer solo la caché (`leerCache`) y no lanzar búsquedas desde el garaje.
- **`components/ShopCard.tsx`:** tarjetas del mercado, si enseñan una referencia de precio.
- **`app/vender/page.tsx` y `app/m/vender/page.tsx`:** **nunca eBay.** Es una decisión prudente, no una prohibición literal. El §9.5 prohíbe «Use eBay Content, either alone or in combination with third-party information, to suggest or model prices for items listed on eBay Site», es decir, habla de artículos listados en eBay. Sugerir precios en nuestro mercado con datos de eBay quedaría muy cerca de eso, y además rompería el «no mezclar» del §8.1.2. El precio sugerido al vender sigue saliendo solo de los datos propios, como hoy.
- **En todos los sitios con datos propios:** si `hayRango(p)` es falso, solo la mediana y el número de muestras.

## Cómo lo he comprobado (ronda 1; la ronda 2 va abajo)

- `node --test pruebas/auto/precios.test.mjs`: 18 de 18. Cubrían:
  - lotes, piezas, custom, subastas y variantes, y títulos en inglés y en español;
  - IQR por arriba y por abajo, y menos de 5 muestras (también cuando un atípico deja la muestra por debajo de 5);
  - monedas: USD con la tasa, moneda sin tasa, y mercado en euros sin tasas;
  - emparejado por referencia y por nombre + año + color, «'67»/«1967», la marca como parámetro y sin marca;
  - interruptor apagado (ninguna llamada a fetch), sin claves (ninguna llamada) y encendido con claves ficticias;
  - caché dentro de las 6 h, nueva consulta pasadas las 6 h y borrado a las 24 h;
  - tope diario y reinicio al día siguiente (UTC);
  - errores de eBay, que nunca lanzan;
  - datos propios: un vendedor cuenta una vez, ventas de hace más de un año, `datosDeEjemplo`;
  - `elegir`: demo solo si se pide, y la cifra de eBay sin datos propios mezclados;
  - avisos de configuración que no contienen el valor de las claves.
- `node --test` de unidad, servidor y escáner: 39 de 39. No pasé `web.test.mjs` (el lento): no toqué páginas.
- `npx tsc --noEmit`: sin errores el 2026-12-09. `node tools/i18n-check.mjs`: 0 frases sin traducir. `npx next build`: correcto (exit 0).
  - Corrección (H10): cuando revisó el revisor, `tsc` fallaba en `app/marca-actions.ts` e i18n listaba frases de `app/marcas/page.tsx`. Ninguna de las dos cosas era de precios; venían del otro productor, a medio trabajo. El 2026-12-10 los dos pasan; ver la ronda 2.
- Nota: hoy ninguna página importa `lib/precios.ts`, así que `next build` no lo empaqueta. Sí lo comprueba `tsc`.
- Autorrevisión con la skill `autorrevision`: hace lo pedido, sin datos inventados (el fixture está marcado ficticio), sin copias y sin envíos.

## Fuentes (consultadas el 2026-12-09)

- **eBay API License Agreement:** https://www.edp.ebay.com/join/api-license-agreement, con fecha visible «Sept 3, 2025». Consultado el 2026-12-09 y el 2026-12-10; el día 10 se descargó el HTML y se cotejaron las citas.
  - §8.1.2 («Public Display»): no combinar y aislar a la vista.
  - §8.1.3: 6 h para anuncios y 24 h para el resto.
  - §8.1.4: permiso escrito para datos derivados.
  - §8.1.4.1: entre esos datos, el «Average selling price».
  - §9.3: competir con eBay.
  - §9.5: sugerir o modelar precios «for items listed on eBay Site».
- **Browse API, método search:** `developer.ebay.com/develop/api/buy/browse_api.md`. Usado para el scope, `limit` 200, el filtro `buyingOptions`, la cabecera `X-EBAY-C-MARKETPLACE-ID` y los campos de ItemSummary. developer.ebay.com en HTML devolvió 403.
- **Tipos de referencia del BCE:** https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml.

## Sin verificar

- **Dirección del token** (`https://api.ebay.com/identity/v1/oauth2/token`): no pude abrir la guía de OAuth (403).
- **Campos del precio:** que `price.value` y `price.currency` lleguen así, y si en EBAY_ES llegan ya convertidos a EUR (`convertedFromValue`). Si llegan en la moneda original, el BCE lo cubre.
- **Acceso real a la Browse API** con un keyset nuevo, y el cupo de 5.000 al día para este uso.
- **URL del BCE y su formato:** no se ha descargado. La prueba usa un XML de muestra.
- **Lo legal:** si una mediana de precios **pedidos** en anuncios activos cuenta como dato derivado prohibido sin permiso (§8.1.4), y si el §9.3 nos afecta por tener mercado propio. Por eso el interruptor sigue apagado y existe el correo.
- **El correo:** por qué canal se envía a eBay (formulario de soporte del Developers Program, sin comprobar).
- **Emparejado con títulos reales:** solo está probado con títulos ficticios. Con datos reales habrá que revisar los descartes `otro_modelo` en las primeras consultas.
- **Caché de eBay sin la marca en la clave:** va por coche (`car_id`) y mercado, sin la marca. Es correcto mientras cada `car_id` sea de una sola marca.
- `.env.example` sin actualizar (ver arriba).

## Ronda 2 (2026-12-10): correcciones de `revision.md`

Se han aplicado los diez hallazgos, con las decisiones del gestor donde había opción. No se han tocado páginas, componentes ni `lib/dbcore.mjs`; la v6 no cambia. No se ha hecho commit.

| H | Qué se ha hecho |
|---|---|
| H1, H2c | `excluido(título, nombre)`: una palabra de exclusión solo descarta si no está en el nombre del modelo. Lista nueva de variantes que nunca son muestra del modelo normal: Super Treasure Hunt, Treasure Hunt, STH, Chase, Error, error car, misprint, Zamac y Mystery. |
| H2 | Un anuncio con `AUCTION` en `buyingOptions` es `subasta`, aunque también tenga `FIXED_PRICE`. Precio 0, negativo o NaN: `sin_precio`. |
| H2b | Con IQR = 0 no se recorta. |
| H3 | Los datos propios usan siempre `listings.price` (público), nunca `deals.price`. Con 5 a 9 muestras, `min` y `max` son `null`; con 10 o más se publican. Nuevo `hayRango(p)` en `lib/precios.ts`. |
| H3b | Una muestra por vendedor también en ventas: su venta más reciente del último año y, si no tiene ventas, su activo más barato. |
| H4 | `datosDeEjemplo` ya no depende de que exista el usuario `demo`. Se marca si alguna muestra elegida es de un usuario de `USUARIOS_DE_EJEMPLO`: los seis de `scripts/seed-demo.mjs` (demo, redline_rafa, sth_hunter, garaje_lola, jdm_iker, vintage_paco). Va por muestra y no por base, para que una base con seed y usuarios reales no lo marque todo. |
| H5 | `limpiarCache` borra las filas de eBay con más de 24 h en cada consulta, como mucho una vez cada 15 min por base y modo. Con el interruptor apagado borra todas las filas de eBay. |
| H6 | Los fallos (`error`) y los resultados sin tasas (`parcial`) valen 15 min. Con el tope agotado no se piden tasas. Si las tasas fallan, no se reintentan en 15 min. La caducidad es `>=` 6 h. La deduplicación pasa al core con la clave `coche|marca|mercado`, sin `packaging`. |
| H7 | Pruebas nuevas; la lista está abajo. |
| H8 | Correo corregido: «at least every 6 hours»; la frase del permiso va como §8.1.4 y la lista como §8.1.4.1; el §9.5 está entero; el §9.3 se cita literal. **El §8.1.2 se queda** porque esta vez se ha leído el contrato: el HTML descargado contiene «eBay Content in a Public Display may not be co-mingled or combined with non-eBay Content». Ya no se presenta «nunca eBay al vender» como una prohibición literal del §9.5, sino como una decisión prudente. |
| H9 | Avisos `[precios] …` con solo el estado HTTP (`token de eBay: HTTP 500`, `búsqueda en eBay: HTTP 429`) o el nombre del error (`consulta a eBay: TypeError`). Nunca se registran mensajes, cabeceras ni URL. |
| H10 | Corregida la afirmación de la ronda 1; ver «Cómo lo he comprobado». |

**Contrapartidas conocidas:**
- **IQR = 0:** con [2,99 × 5, 40 €] el IQR es 0 y el 40 se queda como máximo. Con 5 a 9 muestras el máximo de eBay sí se publica: la regla de 10 es solo para los datos propios, por privacidad. Se acepta como decía la revisión; la mediana no se mueve.
- **Modelos del catálogo que son STH o Chase:** si el nombre del modelo no lleva la palabra, todas sus muestras de eBay se descartan y salen «sin datos». Es preferible a mezclar un STH con el modelo normal.
- **«Error» como palabra suelta:** un título como «error-free» o «no errors» también se descarta. Se pierde alguna muestra; no se mezcla nada.

**Cómo lo he comprobado (ronda 2):**
- `node --test pruebas/auto/precios.test.mjs`: **33 de 33**. Las nuevas cubren:
  - custom y zamac dentro del nombre;
  - STH, TH, chase, error, zamac y mystery excluidos;
  - AUCTION+FIXED_PRICE, y precio 0, negativo o NaN;
  - IQR 0 con [3,3,3,3,5] y con todos iguales;
  - interruptor apagado con un `globalThis.fetch` vigilado que lanza si se le llama;
  - limpieza en apagado y pasadas 24 h;
  - fuga de claves con respuestas 200, 401 y 500 y con un error cuyo mensaje lleva el secreto: se revisan resultados, tablas y consola;
  - fallo recordado 15 min, con reintento justo a los 15;
  - el tope gasta una llamada;
  - tasas fallidas no repetidas;
  - euro sin tasas → `parcial`;
  - caducidad justo a las 6 h;
  - deduplicación con dos `packaging`;
  - datos propios: 5 muestras sin rango, 10 con rango, tratos cerrados con otro precio (se usa el del anuncio), un vendedor con cuatro ventas y un activo = 1 muestra, filtro de `packaging` y marca de ejemplo con un usuario del seed que no es `demo`;
  - los avisos exactos de la consola.
- `npx tsc --noEmit`: sin errores. El error de `app/marca-actions.ts` que vio el revisor ya no aparece.
- `node tools/i18n-check.mjs`: 1432 frases, 0 sin traducir.
- No he ejecutado `next build` ni `npm test`, porque así lo pide el encargo (hay otro productor en el catálogo).
- Correo: las siete citas entre comillas se han cotejado por programa con el texto del HTML del contrato, descargado el 2026-12-10, y coinciden todas. Los apóstrofos curvos se normalizaron.
- Autorrevisión: lo pedido está hecho; no hay datos inventados ni copias; no se ha enviado nada.

**Sin verificar (se suma a la lista de arriba):**
- **Numeración de las cláusulas** (8.1.2, 8.1.4.1, 9.3, 9.5…): la pone la lista numerada al mostrar la página y no está en el texto. Coincide con lo que dieron la lectura de la página y el revisor, pero no la he visto renderizada. Conviene mirarla en el navegador antes de enviar el correo.
- **Diseño de las páginas:** el §8.1.2 pide aislar a la vista el bloque de eBay del contenido que no es de eBay. Lo tendrá que cumplir la tarea de las páginas, no esta.
