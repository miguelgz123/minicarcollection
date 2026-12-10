# Borrador de correo al programa de desarrolladores de eBay

> **BORRADOR. NO SE ENVÍA.** Lo envía Miguel, si quiere, desde su cuenta de desarrollador y con sus datos (`[titular]`, `[correo]`). No va a `bandeja_salida/` porque así lo pide el encargo; si se decide enviarlo, pasa antes por el revisor y por Cumplimiento.
>
> - **Para qué es:** pedir permiso escrito para enseñar, por modelo, el mínimo, la mediana y el máximo de los precios pedidos en anuncios activos de la Browse API, siempre con un enlace a la búsqueda en eBay. Hasta tenerlo, `PRECIOS_EBAY_AGREGADOS` sigue apagado.
> - **Cláusulas citadas:** del eBay API License Agreement (https://www.edp.ebay.com/join/api-license-agreement), con fecha visible «Sept 3, 2025». Leído el 2026-12-09 y otra vez el 2026-12-10. El 10 se descargó el HTML de la página y cada cita del correo se ha cotejado palabra por palabra con él.
> - **Numeración:** los números (8.1.2, 8.1.3, 8.1.4, 8.1.4.1, 9.3 y 9.5) no están en el texto de la página. Los pone la lista numerada al mostrarla. Son los que dan la lectura de la página y la revisión, pero no se han podido cotejar en el texto. Por eso el correo pone, junto al número, el título del apartado cuando lo tiene. Antes de enviarlo conviene mirarlos en el navegador.
> - **Ronda 3 (2026-12-10):** el correo declara que los datos de eBay salen solo en la ficha del modelo (nunca en el mercado ni en el garaje); el refresco se describe como caducidad a las 6 h con nueva petición solo cuando una ficha lo necesita (lo caducado no se enseña, se borra pasadas 24 h); y se dice que el mercado no tiene pago ni comisiones.
> - **Ronda 2 (2026-12-10):**
>   - «at most» pasa a «at least every 6 hours».
>   - La frase del permiso escrito se atribuye al §8.1.4 y «Average selling price…» al §8.1.4.1.
>   - El §9.5 se cita entero.
>   - El §8.1.2 se mantiene porque su texto está verificado: «eBay Content in a Public Display may not be co-mingled or combined with non-eBay Content». Ahora se cita literalmente.
> - **Por dónde se envía:** no está comprobado. Lo más probable es el formulario de soporte o de contacto del eBay Developers Program, dentro de la cuenta de desarrollador. No se ha podido abrir developer.ebay.com (403).
> - **Por qué se dice que tenemos mercado propio:** el §9.3 prohíbe usar el contenido de eBay para servicios que compitan con eBay. Mejor decirlo de entrada que dejar que lo descubran.

---

**Subject:** Request for written permission – displaying min/median/max of active-listing asking prices (Browse API)

Hello eBay Developers Program team,

I write on behalf of Mini Car Collection, an independent website and app for die-cast car collectors (catalogue, collection tracker and a small peer-to-peer marketplace with no payment processing and no fees; buyers and sellers deal directly). We are not affiliated with Mattel.

We would like to use the Buy > Browse API (fixed-price listings only) to show a summary of **asking prices in active eBay listings**, only on each model's own page, never on our marketplace cards and never in a user's collection:

- minimum, median and maximum asking price for that exact model, excluding auctions, lots, parts, customs, special variants and outliers;
- the number of listings and the query time;
- the label "asking price in active eBay listings – not a sale price";
- a prominent link to the same eBay search.

Each summary would expire after 6 hours and be fetched again only when a page needs it; expired summaries are never shown, and anything older than 24 hours is deleted, so nothing we display is more than six hours older than eBay (section 8.1.3, "Age of Displayed eBay Content"). We would store only the summary and keep it separate from our users' listings and prices (section 8.1.2, "Public Display": "eBay Content in a Public Display may not be co-mingled or combined with non-eBay Content").

Before building this, we want to stay within the API License Agreement (https://www.edp.ebay.com/join/api-license-agreement). Section 8.1.4 ("Prohibited Use and Derivation of Information") says "You must have eBay's express prior written permission to use or display eBay Content in any way that enables derivation of, including without limitation, any of the following:". The list in section 8.1.4.1 includes "Average selling price or gross merchandise sold for any eBay category." An active-listing median is not a selling price, but it is derived from eBay Content, so we prefer to ask.

We also note section 9.5, which says that you may not "Use eBay Content, either alone or in combination with third-party information, to suggest or model prices for items listed on eBay Site." We would **not** use eBay data to suggest or set prices, on eBay or for our users' listings. Regarding section 9.3 (not to "Use eBay Content or Developer Tools to compete with eBay Services or to design, build, promote or augment any site or service competitive to eBay Services"), we are transparent that our site includes a small marketplace between collectors. Please tell us if that makes this use unacceptable.

Could you confirm in writing whether this use is permitted, and on what conditions (wording, attribution, logo, refresh rate)? If not, we will keep showing only a plain eBay search link, as today.

Thank you,

[titular]
Mini Car Collection
[correo]

---

## Antes de enviar (nota interna, no va en el correo)

- **Canal de envío sin confirmar.** El contrato no da dirección para pedir el permiso escrito del §8. Lo más probable es un ticket a Developer Technical Support desde la cuenta de desarrollador (exige activar el soporte con datos de Miguel); la alternativa no documentada para esto es `ebaydevelopersprogram@ebay.com`. Ver `revision-correo.md`.
- **Numeración de cláusulas pendiente.** Los números (8.1.2, 8.1.3, 8.1.4, 8.1.4.1, 9.3, 9.5) salen de las listas anidadas de la página, no del texto. Mirarlos en el navegador antes de enviar.
- **La respuesta probable es no** (o ninguna). eBay indica que sus APIs son para miembros que quieren crecer en eBay y que normalmente no permiten otros usos de sus datos. Si dicen no, se sigue solo con el enlace a la búsqueda de eBay.
- **`lib/legal.ts` (líneas 50 y 88)** dice que no se muestran anuncios ni precios de eBay. Habría que cambiarlo antes de encender `PRECIOS_EBAY_AGREGADOS`.
