# Revisión del borrador de correo a eBay (`correo-ebay-borrador.md`)

## Ronda 1 · 2026-12-10 · revisor (revisión final de una salida al exterior)

**Veredicto: cambios.** Todas las citas son literales y la atribución a cada cláusula es correcta. Pero el correo describe menos de lo que hace el código: con el interruptor encendido, la mediana de eBay sale también en las tarjetas de nuestro mercado y en el garaje, no solo en la ficha del modelo. Ese uso es justo el que más toca el §9.3 y el §8.1.2, y el correo no lo cuenta. Además hay una promesa de refresco que el código no cumple tal cual. Son tres cambios de contenido. El resto está bien.

Cuenta de rondas: el H8 de `revision.md` fue la primera ronda de cambios sobre este correo, así que esta es la segunda. Si en la próxima sigue sin estar, no se aprueba y pasa a `estado/para_miguel.csv`.

`cumplimiento: aviso — revisión central` (detalle al final). No entra en `bandeja_salida/` mientras el veredicto sea `cambios`.

### Cómo lo he comprobado

- **Contrato:** descargué el HTML de https://www.edp.ebay.com/join/api-license-agreement el 2026-12-10, con la fecha visible «Sept 3, 2025». Cotejé cada cita contra el texto y saqué la numeración de la estructura de listas `<ol>/<li>` de la página. developer.ebay.com da 403, pero el espejo www.edp.ebay.com sí carga.
- **Código, solo lectura:** `components/PrecioRef.tsx`, `components/ShopCard.tsx`, `lib/precios.ts`, `lib/precios-core.mjs` (caché, `leerCache`), `lib/ebay.ts`, `app/coche/[id]/page.tsx`, `app/garaje/page.tsx`, `app/mercado/page.tsx`, `app/m/mercado/page.tsx` y `app/vender/page.tsx`. Con `grep` sobre `comisi|stripe|paypal`.
- **Canal:** páginas de soporte de www.edp.ebay.com y una búsqueda web.

### Citas: todas literales y bien atribuidas

| Correo | Texto en el HTML | Número según la estructura | Estado |
|---|---|---|---|
| §8.1.3 «Age of Displayed eBay Content» | título del apartado | 8 › 1 › 3 | ok |
| §8.1.2 «Public Display»: «eBay Content in a Public Display may not be co-mingled or combined with non-eBay Content» | idéntico; es la restricción (2) del apartado | 8 › 1 › 2 | ok |
| §8.1.4 «Prohibited Use and Derivation of Information»: «You must have eBay's express prior written permission … any of the following:» | idéntico | la frase es el primer punto dentro del 8.1.4, es decir, el 8.1.4.1 | ok: está dentro del 8.1.4, bajo su título |
| §8.1.4.1: «Average selling price or gross merchandise sold for any eBay category.» | idéntico | punto D (lista `upperalpha`) dentro del 8.1.4.1 | ok |
| §9.5: «Use eBay Content, either alone or in combination with third-party information, to suggest or model prices for items listed on eBay Site.» | idéntico y entero | 9 › 5 (sección «RESTRICTED ACTIVITIES») | ok |
| §9.3: «Use eBay Content or Developer Tools to compete with eBay Services or to design, build, promote or augment any site or service competitive to eBay Services» | idéntico | 9 › 3 | ok |

**Numeración:** los números no están escritos en el texto. Salen de las listas anidadas, y el orden que da la estructura coincide con 8.1.2, 8.1.3, 8.1.4, 8.1.4.1, 9.3 y 9.5. En las hojas de estilo de la página no hay contadores que pinten «8.1.2». Lo normal es que el navegador muestre «2.» dentro de «1.» dentro de «8.», y las letras A–D en la sublista. Citar 8.1.2 es la forma habitual de nombrar esa posición, y junto al número va el título del apartado, así que no hay ambigüedad. **Pendiente, sin bloquear:** que Miguel eche un vistazo en el navegador antes de enviarlo.

Otros apartados mirados: el 8.1.5 («Displaying Aggregated Content») trata de enmarcar páginas de eBay y no aplica. El 8.1.4.2 (datos agregados de vendedores o compradores) tampoco aplica, porque no se muestran vendedores.

### Cambios que tiene que hacer el productor (frase a frase)

**C1 · Alta · párrafo 2, «to show, on each model page, a simple summary…».** No es todo lo que hace el código. Con `PRECIOS_EBAY_AGREGADOS=1`:
- `components/ShopCard.tsx:41` pinta `PrecioEbayLinea` (mediana de eBay, nº de muestras y enlace «Ver en eBay») en cada tarjeta del mercado. Lo usan `app/mercado/page.tsx:124` y `app/m/mercado/page.tsx:37`, y la línea queda dentro de la misma tarjeta que el precio más bajo de nuestros vendedores.
- `app/garaje/page.tsx:243` pinta la misma línea en cada coche del garaje (solo lee la caché y nunca la suma al valor de la colección; eso está bien).

Hay que resolverlo de una de estas dos formas:
- **(a)** El correo lo declara. Por ejemplo, añadir tras la lista: «In addition, the median alone (with the number of listings and the same link to eBay) would appear as a separate line on each model's card in our marketplace grid and on each car in a user's collection. It is never summed into a collection value and never shown inside a user's listing price.»
- **(b)** El gestor decide quitar esas dos líneas del código antes de pedir permiso, y el correo se queda como está.

Lo que no puede quedar es pedir permiso para la ficha y usarlo también en el mercado. Es exactamente el uso que el §9.3 («augment any site or service competitive to eBay Services») y el aislamiento del §8.1.2 harían discutible.

**C2 · Media · párrafo 3, «We would refresh each summary at least every 6 hours, so that…».** El código no refresca cada 6 h. Cada resumen caduca a las 6 h (`leerCache`, `lib/precios-core.mjs:308`) y solo se vuelve a pedir cuando una ficha lo necesita. Lo caducado no se enseña y lo de más de 24 h se borra. Cambiar por algo como: «Each summary expires after 6 hours and is fetched again only when a page needs it; expired summaries are never shown, and anything older than 24 hours is deleted, so what we display is never more than six hours older than eBay (section 8.1.3, …).»

**C3 · Baja · párrafo 1, «…and a small peer-to-peer marketplace between our users».** Falta lo que más pesa para el §9.3: el mercado no tiene pasarela de pago ni comisiones. Lo dicen CLAUDE.md («compras sin pago») y la propia web («Sin comisiones», `app/page.tsx:96`, `components/estilos/Mercado.tsx:184`). Añadir, por ejemplo: «(no payment processing and no fees: buyers and sellers arrange the deal directly)». Es cierto, y es la descripción completa que pedía el encargo. Hoy el correo se queda corto, aunque no dice nada falso.

### Comprobado y correcto

- **Ficha:** `components/PrecioRef.tsx` enseña mínimo, mediana y máximo, el nº de muestras, la fecha, la etiqueta «Precio pedido en anuncios activos de eBay (no es precio de venta)» y el enlace a eBay, en una caja aparte de la propia. Coincide con la lista del correo.
- **Vender no usa eBay:** `app/vender/page.tsx` solo importa `precioPropioDe`. El correo dice la verdad: «not use eBay data to suggest or set prices … nor for our users' listings».
- **Solo el resumen:** `price_cache` guarda cifras, nº, fecha y URL, nunca los anuncios.
- **Fixed-price, emparejado y descartes** (subastas, lotes, piezas, custom, TH/STH/Chase/Error, atípicos): coinciden con `precios-core.mjs`.
- **«as we do today»:** hoy la ficha solo enlaza a la búsqueda (`lib/ebay.ts`). Nota: si se activa EPN (`EBAY_CAMPAIGN_ID`), ese enlace pasa a ser de afiliado y «plain link» dejaría de ser exacto. Hoy es cierto.
- **«well below the default daily call limit»:** no da cifra. El tope propio es 500 por defecto (máximo 4500). Es cierto mientras no se suba el tope.
- **§9.3 no se oculta:** se declara y se pregunta directamente.
- **Sin datos inventados:** `[titular]` y `[correo]` siguen como huecos. No hay nombres, cifras ni promesas sin fuente. Mattel solo aparece para decir que no hay relación.
- **Tono y longitud:** claro, educado y de unas 450 palabras. Es razonable para una petición de licencia.

### A dónde se envía (no está confirmado)

- **El contrato no da** dirección para pedir el permiso escrito del §8. Solo da `ebaydevelopersprogram@ebay.com` para **avisos de baja** (§16.2) y, para los demás avisos, la dirección postal de la sede según el User Agreement (§20).
- **Lo más probable:** un ticket a **Developer Technical Support** desde la cuenta de desarrollador (https://www.edp.ebay.com/support/developer-technical-support).
  - Exige activar el soporte en «Profile & Contacts» con nombre, correo, teléfono y país. Es un alta con datos de Miguel (N2), así que la hace él.
  - Los tickets se abren desde la pestaña «AI-Assisted Support».
  - La página lo presenta como soporte técnico; no confirma que atienda consultas de licencia.
- **Alternativa no documentada para esto:** `ebaydevelopersprogram@ebay.com`.
- **Aviso para Miguel (expectativa):** la página de soporte de cuentas dice: «eBay APIs are intended for eBay members … to grow their buying and/or selling business on eBay… We typically do not permit other uses of eBay data.» Es probable que respondan que no, o que no respondan. El plan B del correo (seguir solo con el enlace) ya lo cubre.

### Cumplimiento previo (skill `cumplimiento-previo`)

`cumplimiento: aviso — revisión central`

1. **Va a la Cumplimiento central:** es lo primero de su tipo que se envía (petición de licencia a una plataforma) y trata de propiedad intelectual y contenido de terceros (licencia de datos de eBay).
2. **Comunicaciones comerciales (LSSI art. 21):** no es comunicación comercial. Es una consulta al licenciante por el canal de su programa. Ok.
3. **Datos personales (RGPD):** el correo no lleva datos de terceros. Los del remitente van como huecos que rellena Miguel. Ok.
4. **Promesas y datos inventados (puntos 6 y 7):** ninguno. C1 y C2 son de exactitud frente al código, no de cifras sin fuente.
5. **Plataformas (punto 11):** el fin del correo es justamente cumplir el contrato de eBay. Mientras no haya permiso, el interruptor sigue apagado.
6. **Fuera del correo, para el gestor:** `lib/legal.ts:50` y `:88` dicen «we do not show eBay listings or prices» / «no mostramos anuncios ni precios de eBay». Si algún día se enciende el interruptor, ese texto legal deja de ser cierto y hay que cambiarlo antes.

Fuentes consultadas el 2026-12-10: [eBay API License Agreement](https://www.edp.ebay.com/join/api-license-agreement) · [Developer Technical Support](https://www.edp.ebay.com/support/developer-technical-support) · [Developer Account Support](https://www.edp.ebay.com/support/developer-account-support) · [Application Growth Check](https://www.edp.ebay.com/grow/application-growth-check).
