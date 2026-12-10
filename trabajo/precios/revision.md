# Revisión: precios mínimo, mediana y máximo (solo servidor)

## Ronda 1 · 2026-12-10 · revisor

**Veredicto: cambios.** La base es sólida (interruptor, claves, tope y caché están bien resueltos y las 18 pruebas pasan), pero hay tres cosas que hay que corregir antes de aprobar: dos fallos de cálculo que dejan datos reales fuera o dejan pasar uno que no es (H1, H2), la privacidad de los tratos con pocas muestras (H3) y errores en el borrador del correo (H8).

Comprobado por mí: `node --test pruebas/auto/precios.test.mjs` da 18 de 18. `npx tsc --noEmit` da un solo error, en `app/marca-actions.ts` (falta `lib/ficha-usuario.mjs`), que es del otro productor y no de precios. Probé casos sueltos con un script. No ejecuté `next build` ni `npm test`. Contrasté el contrato de eBay en la web (la fuente limita las citas a 125 caracteres, así que no pude leer los apartados enteros).

### Hallazgos

**H1 · Alta · `lib/precios-core.mjs:52-63` (`EXCLUIR`, `descarte`).** La palabra «custom» descarta cualquier anuncio de un modelo que se llama así. Hot Wheels tiene muchos modelos «Custom '53 Cadillac», «Custom Volkswagen Beetle», etc. Comprobado: `descarte({titulo:"Hot Wheels Custom '53 Cadillac 2020"})` da `excluido`, así que esos modelos nunca tendrán eBay. Arreglo: `descarte` recibe el nombre del modelo y no aplica el patrón de custom (ni otros) cuando la palabra ya está en `m.name`. Añadir una prueba.

**H2 · Alta · `lib/precios-core.mjs:72`.** Un anuncio con `buyingOptions: ['AUCTION','FIXED_PRICE']` (puja con «Cómpralo ya») pasa el filtro porque incluye `FIXED_PRICE`, pero su `price` es la puja actual, no un precio pedido. Comprobado: pasa como válido. Arreglo: descartar si incluye `AUCTION`. Prueba con ese caso.

**H2b · Media · `lib/precios-core.mjs:135-136` (`sinAtipicos`).** Con IQR = 0 se elimina todo lo que no sea igual al resto. Comprobado: `resumen([3,3,3,3,5])` da sin cifra (4 muestras), porque 5 queda fuera. Es habitual en eBay que varios vendedores pidan el mismo precio (2,99 o 3,99). Arreglo: si `iqr === 0`, no recortar, o usar un margen mínimo (por ejemplo ±50 % de la mediana). Prueba de «5 muestras exactas, todos iguales» (hoy funciona, da 3/3/3) y de «cuatro iguales y uno distinto».

**H2c · Media · `lib/precios-core.mjs:101-118` (`empareja`).** El emparejado por nombre + año + color no excluye variantes que valen mucho más: «Super Treasure Hunt», «Chase», «Error», «Zamac», «Mystery». Comprobado: «Super Treasure Hunt '67 Camaro 2020 blue» empareja con el modelo normal. Un STH entra como muestra válida y sube el máximo. El IQR no siempre lo quita con 5-8 muestras. Arreglo: añadir esas palabras a `EXCLUIR`, salvo que estén en el nombre del modelo (misma solución que H1).

**H3 · Alta (privacidad) · `lib/precios-core.mjs:211-221` (`precioPropio`).** Con exactamente 5 muestras, mínimo y máximo son precios reales de personas concretas.
- Los anuncios activos ya son públicos, así que ahí no se revela nada.
- Lo que sí es privado es el precio del trato recibido (`deals.price`, que puede ser negociado y distinto del anuncio). Si ese precio es el mínimo o el máximo, se publica el precio de un trato concreto.
- Un vendedor puede además ver cómo se mueve la mediana tras cada venta.

Arreglo propuesto:
1. Para los tratos cerrados usar el precio del anuncio (público) y no `deals.price`; o bien
2. exigir al menos 10 muestras para publicar mínimo y máximo de la fuente propia. Entre 5 y 9, dar solo la mediana (o el rango p10-p90).
3. Anotar el umbral como constante, `MIN_MUESTRAS_PROPIO`, distinta de la de eBay.

Esto es una decisión de diseño. Si prefieres mantener 5, dilo en `entrega.md` y que lo decida Miguel.

**H3b · Media · `lib/precios-core.mjs:211-221`.** Contra la manipulación: el «uno por vendedor» solo se aplica a los activos. Un vendedor con 5 ventas cerradas (o 4 ventas y un activo) cuenta 5 veces. Con dos cuentas se fabrica una mediana de 5. Arreglo: aplicar «un solo vendedor, una muestra» también a `vendidos` (por ejemplo su venta más reciente) y a la unión de ambos. Opcional: excluir tratos entre la misma pareja de cuentas repetidos.

**H4 · Media · `lib/precios-core.mjs:223`.** La marca de «datos de ejemplo» depende de que exista un usuario llamado `demo`. Hay que revisar dos puntos.
- `seed-demo.mjs` crea `demo`, `rafa`, `sth`, `lola`, `iker` y `paco`; todos son de ejemplo. Si se borra o renombra `demo` y quedan los demás, esas cifras salen como reales.
- En una base real que tuvo el seed, **todo** (también lo de usuarios reales) sale como «ejemplo». Esto es conservador y aceptable, pero hay que decirlo.

Arreglo: marcar con una columna o con una lista de nombres reservados del seed (ya existe «demo» como nombre reservado, según el comentario). Como mínimo, documentarlo. La demostración de `lib/pricing.mjs` sí está bien aislada: solo con `{ demo: true }`, con origen `demo` y sin min/max (`elegir`, línea 380).

**H5 · Media · `lib/precios-core.mjs:269` y `:247`.** El borrado a las 24 h solo se ejecuta dentro de `guardarCache`. Si se apaga el interruptor o no vuelve a haber consultas, las filas de eBay quedan en la base indefinidamente (los resúmenes con más de 24 h), contra lo que dice la entrega («se borra a las 24 h») y lo que cita el contrato (§8.1.3). Arreglo: borrar también cuando `precioEbay` ve el interruptor apagado (un `DELETE ... WHERE source='ebay'` barato), o al abrir la base.

**H6 · Media · `lib/precios-core.mjs:350-368` (caché y tope).**
- Los errores (`error`, `tope`, caída de eBay) **no se guardan en caché**. Con eBay caído, cada visita repite `tasas()` (descarga del BCE sin tope, y sin guardar el fallo) y, si pasa, `buscar`, y cada intento gasta una unidad del tope. El tope sí se respeta, así que no se puede saltar, pero el cupo se agota en minutos y el BCE recibe una petición por visita. Arreglo: guardar el fallo unos 10-15 minutos (fila `status='error'` o un mapa en memoria) y no repetir `tasas()` fallidas en ese rato.
- Clave de `enCurso` (`lib/precios.ts:46`): incluye `packaging`, así que dos fichas con distinto `packaging` del mismo coche pueden lanzar dos búsquedas de eBay a la vez. Arreglo: para la parte de eBay, clave solo `car_id|marca`. La caché de BD no la protege porque la comprobación y la escritura están separadas por un `await`. El tope sí lo acota.
- Caducidad: `leerCache` acepta exactamente 6 h (`>`). Mejor `>=`, sin margen contra el contrato.
- Si en un mercado en euros falla el BCE, el cálculo se hace solo con anuncios en EUR y se guarda en caché durante 6 h como si fuera completo (línea 358). Es un sesgo menor. Si queda como `pocas`, se cachea 6 h una causa que no es «pocas muestras». Arreglo: en ese caso no cachear, o cachear menos tiempo.
- Tope: `reservarLlamada` está bien hecha (`BEGIN IMMEDIATE`, sin `await` en medio, 0 funciona, negativo da el valor por defecto, el máximo es 4500). No he encontrado forma de saltarlo. Dos reservas: el token no cuenta (otra API), correcto. El día es UTC; el reinicio de cupo de eBay puede ser otro, así que 4500 de 5000 es un margen razonable.

**H7 · Media · pruebas, `pruebas/auto/precios.test.mjs`.**
- **Claves, línea 147:** solo se vigila `console.*`. No comprueba que el secreto o el token no estén en el `Precio` devuelto, ni en las filas de `price_cache`/`price_calls`/`fx_rates`, ni en el resultado de `buscarActivos` con errores. Añadir `JSON.stringify` de los resultados y un volcado de las tablas, y repetir con una respuesta 401/500.
- **Apagado (línea 100):** el `tasas` del fuente falso no pasa por `fetchFalso`, así que `llamadas.length === 0` no demuestra que el BCE tampoco se pida. Más fuerte: sustituir `globalThis.fetch` por una función que lance error durante la prueba. `fuenteEbay` de `lib/precios.ts` (la real) no se prueba.
- **Los tratos cerrados, sin probar:** la rama `deals.status='received'` no está probada. Tampoco `packaging`.
- **«Nunca se mezclan» (línea 244):** pasa de forma trivial porque `elegir` devuelve uno u otro. Sirve, pero no prueba nada sobre `precios`. Mejor comprobar que `precioEbay` no lee nada de `listings` (por ejemplo, con la tabla de anuncios llena y eBay con cifra distinta, ya lo hace; basta renombrar la prueba).
- **Casos límite que faltan:** precio 0 o negativo en eBay (`descarte` ya da `sin_precio`, comprobado a mano), 5 muestras exactas con todos iguales, IQR = 0 (H2b), custom en el nombre (H1), AUCTION+FIXED_PRICE (H2), el umbral de H3.

**H8 · Media · `correo-ebay-borrador.md`.**
- **Frase mal atribuida:** el borrador dice que «la sección 8.1.4.1 (Prohibited Use and Derivation)» contiene «You must have eBay's express prior written permission to use or display eBay Content». La frase es del §8.1.4; el §8.1.4.1 es la lista de usos derivados, donde está «Average selling price or gross merchandise sold for any eBay category». La cita de «Average selling price…» sí es exacta. Corregir: citar la frase como §8.1.4 y la lista como §8.1.4.1.
- **«Refresh at most every 6 hours»:** significa lo contrario de lo que se quiere (refrescar como mucho cada 6 h = no más a menudo). El contrato exige que lo mostrado no tenga más de 6 h. Corregir: «refresh each summary at least every 6 hours».
- **Cita de §9.5 cortada:** «to suggest or model prices» omite el final real, «for items listed on eBay Site». La cláusula habla de precios de artículos listados en eBay. Esto no cambia lo que hacemos (no usar eBay para sugerir precios de vender), pero el correo debe citar la frase entera y `entrega.md` no debe presentar la regla como «nunca eBay en vender» como si fuera una prohibición literal; es una decisión prudente, no una obligación de §9.5.
- **§8.1.2 «no combinar»:** no pude verificarlo. La web que consulté da como título de §8.1.2 «Public Display» («To the extent eBay Content is publicly available within an eBay Service, you may display such eBay Content…») y la fuente corta la cita. No vi la parte de combinar con otras fuentes. El productor debe pegar el texto exacto o quitar la cita. El §8.1.3 (6 h y 24 h) sí coincide con el borrador. La fecha «Sept 3, 2025» coincide.
- **Tono y contenido:** correcto, claro y transparente. No inventa nada: «as we do today» (enlace simple a eBay) es cierto según la entrega. El §9.3 se declara con honestidad. Los datos del titular y del correo van como marcadores. El canal de envío sigue sin comprobar y la entrega lo dice.

**H9 · Baja · `lib/precios-core.mjs:366`.** `catch {}` traga todos los errores sin dejar rastro. Si algo falla (token, formato), `motivo: 'error'` no dice por qué y Miguel no podrá diagnosticarlo con la primera consulta real. Arreglo: registrar solo el estado HTTP o el nombre del error (nunca cabeceras ni URL con claves), por ejemplo en `buscarActivos`, líneas 60, 62, 103 y 108.

**H10 · Baja · `entrega.md`.** Dice que `tsc`, `i18n-check` y `next build` pasaron sin errores. Hoy `tsc` falla y `i18n-check` lista frases pendientes de `app/marcas/page.tsx`, pero nada de eso es de precios, así que no es motivo de cambios. Conviene repasarlo cuando acabe el otro productor.

### Lo que está bien (comprobado)

- **Interruptor:** solo `'1'` exacto lo enciende. Apagado, `precioEbay` devuelve antes de leer la caché o de tocar la red. Sin claves o sin `ebay`, igual. No hay ruta que llame a eBay sin pasar por ahí.
- **Mezcla:** eBay y propio salen separados en `precios()`. `elegir` devuelve una de las dos fuentes y nunca combina cifras.
- **Claves:** solo se leen en `ebayConfigurado`/`tokenApp` y en `Authorization`; no hay `console.*`, ni se devuelven en respuestas, ni se guardan en caché. Los avisos de `config.mjs` nombran variables, no valores.
- **Cálculo:** la mediana por interpolación, el IQR, el mínimo de 5 muestras (aplicado después de quitar atípicos) y la conversión con la tasa del BCE son correctos. Moneda sin tasa: el anuncio se descarta. Precios 0, negativos o NaN: se descartan en `descarte` y en `resumen`. Todos iguales: da cifra con min = mediana = max. La URL del token, el scope, el filtro y la cabecera de mercado coinciden con lo que conozco de la Browse API, aunque no he podido abrir su documentación.
- **Demo:** `datosDeEjemplo` y el origen `demo` van marcados, con etiquetas honestas en `lib/i18n/en/precios.ts`.

### Qué tiene que hacer el productor (lista corta)

1. H1 y H2c: no excluir por palabra cuando está en el nombre del modelo; excluir STH, Chase, Error y Zamac.
2. H2: descartar los anuncios con `AUCTION`.
3. H2b: no recortar con IQR = 0 (o dar margen).
4. H3 y H3b: decidir el umbral o usar el precio del anuncio en las ventas cerradas; una muestra por vendedor también en las ventas.
5. H4: documentar o arreglar la marca de ejemplo.
6. H5 y H6: borrado de caché sin depender de una escritura, caché breve de fallos, clave de `enCurso` sin `packaging`, `>=`.
7. H7: pruebas de claves en resultados y tablas, del `fetch` global en apagado, de los tratos cerrados y de los casos límite.
8. H8: arreglar las tres citas del correo y la de §8.1.2.
9. H9: registrar el estado HTTP o el nombre del error, sin secretos.
