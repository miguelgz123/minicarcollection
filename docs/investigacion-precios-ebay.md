# Precios de eBay para Mini Car Collection: acceso, vendidos, histórico y cupo
fecha: 2026-12-11 · para: tarea de precios (`trabajo/precios/entrega.md`) y decisión D-5002 · método: skill `investigacion-web`

Alcance: solo API oficial (D-5002). No me he registrado, ni rellenado nada, ni descargado archivos. Las páginas de eBay se leyeron con un lector que resume el contenido; las citas son de una frase. Donde `developer.ebay.com` dio 403 (guía OAuth, tabla de mercados) se usó la búsqueda y se marca la confianza.

## Respuesta corta

1. **Anuncios activos: sí.** Browse API `item_summary/search`, token de aplicación, 5.000 llamadas/día de entrada, hasta 200 resultados por página y 10.000 por consulta. EBAY_ES está soportado. Para producción hay que suscribirse a las notificaciones de borrado de cuentas o pedir la exención (la exención solo es para quien no guarda datos de eBay).
2. **Vendidos: no, en la práctica.** Marketplace Insights (`item_sales/search`) es de acceso restringido y no se pide como un alta normal; la Finding API (`findCompletedItems`) está retirada desde el 5-feb-2025. Con nuestra situación solo tendremos **precios pedidos**, nunca vendidos.
3. **«Máx./mín. del último tiempo»:** la API no da histórico. Guardar nuestra foto diaria es posible técnicamente, pero choca con el contrato (frescura de 6 h, borrado cuando el anuncio deja de ser público, datos derivados con permiso). Es la opción más arriesgada. Alternativa limpia: rango de los anuncios activos ahora, y construir histórico con nuestras propias ventas.
4. **Cupo:** con búsqueda por modelo, 3 niveles de refresco y caché de 6 h, alcanzan unas 1.500-2.500 llamadas/día para decenas de miles de versiones (cálculo en §4; el número de modelos distintos es un supuesto).
5. **Otras fuentes:** ninguna de las que he mirado ofrece hoy un camino legal y barato. hobbyDB cobra (alta de 1.200 USD como mínimo), Wallapop prohíbe extraer datos, de PriceCharting y Catawiki no he podido confirmar nada utilizable.

## 1. Tabla de fuentes consultadas

| Dato | Valor | Fuente (URL) | Consultado | Confianza |
|---|---|---|---|---|
| Token de aplicación | POST `https://api.ebay.com/identity/v1/oauth2/token`, Basic (id:secreto en base64), `grant_type=client_credentials`, `scope=https://api.ebay.com/oauth/api_scope` | https://developer.ebay.com/api-docs/static/oauth-client-credentials-grant.html (403 al abrirla; dato por resultado de búsqueda) y https://developer.ebay.com/develop/api/buy/browse_api.md (scope) | 2026-12-11 | media (URL del token) / alta (scope) |
| Todos los métodos Browse requieren token de aplicación | «All methods in the Browse API require an Application access token» | https://developer.ebay.com/api-docs/buy/browse/resources/item_summary/methods/search.md | 2026-12-11 | alta |
| Cupo de entrada | Browse: 5.000 llamadas/día (todos los métodos, también getItems). Subir cupo = Application Growth Check | https://developer.ebay.com/develop/api/buy/api_call_limits | 2026-12-11 | alta |
| Growth Check | Comprueba que cumples el contrato y que usas las API con eficiencia; gratuito | misma página y https://www.edp.ebay.com/develop/get-started/get-started-on-a-buying-application | 2026-12-11 | media |
| Aviso en la misma tabla | «Buy APIs require an additional license» (asterisco junto a Browse); la página de arranque no dice cuál ni si Browse está entre las «restricted» | https://developer.ebay.com/develop/api/buy/api_call_limits | 2026-12-11 | media (ambiguo) |
| Notificaciones de borrado de cuentas | Obligatorio suscribirse u optar por salir (exención) antes de la primera llamada de producción; exención solo si «not persisting any eBay data» | https://developer.ebay.com/develop/guides/marketplace-user-account-deletion.md | 2026-12-11 | alta |
| Consecuencia de incumplir o declarar mal la exención | Fin de acceso a las herramientas, o cuenta desactivada | misma guía | 2026-12-11 | alta |
| Experiencias reales con la exención | Keysets «Non Compliant» tardan 20 días o más aun con exención concedida; el formulario puede no encajar con el caso | https://community.ebay.com/forum/ebay-developers-program-57950/topic/new-keyset-disabled-as-non-compliant-requesting-exemption-474102/ y .../charmchase-sync-production-keyset-still-non-compliant-after-20-days-open-ticket-unresolved-481215/ | 2026-12-11 | baja (foro) |
| Paginación | `limit` 1-200 (por defecto 50); `offset` 0-9.999, múltiplo de `limit`; máximo 10.000 resultados por consulta; `total` es orientativo, mejor seguir `next` | https://developer.ebay.com/develop/api/buy/browse_api.md | 2026-12-11 | alta |
| Filtros | `buyingOptions:{FIXED_PRICE\|AUCTION\|BEST_OFFER}`; `conditions:{NEW\|USED}`; `conditionIds:{1000\|…}`; `itemLocationCountry:XX` (un solo país); `deliveryCountry:XX`; `priceCurrency:EUR` (obligatorio con `price:[a..b]`); `itemEndDate:[..]` | https://developer.ebay.com/api-docs/buy/static/ref-buy-browse-filters.html | 2026-12-11 | alta |
| Por defecto solo `FIXED_PRICE` | «By default, only FIXED_PRICE listings are returned» | browse_api.md | 2026-12-11 | alta |
| `category_ids` | Solo uno por petición; con `epid`/`gtin` o `q`; una categoría de primer nivel exige `q`; `buyingOptions` solo funciona con categoría hoja | browse_api.md y ref-buy-browse-filters | 2026-12-11 | alta |
| `gtin` / `epid` | `gtin` (UPC/EAN/ISBN) y `epid` no se combinan con `q` (`gtin`+`epid` sí) | browse_api.md | 2026-12-11 | alta |
| `aspect_filter` | `categoryId:<id>,Color:{Red}`; el id debe coincidir con `category_ids` | browse_api.md | 2026-12-11 | alta |
| Campos del precio | `ConvertedAmount`: `value`, `currency`, `convertedFromValue`, `convertedFromCurrency` («The monetary amount before any conversion is performed»). El extracto leído no definía `value`/`currency` uno a uno | browse_api.md | 2026-12-11 | media |
| Mercados | Browse (`item_summary` e `item`) marcado ✔ para EBAY_ES, DE, GB, US, FR, IT; cabecera `X-EBAY-C-MARKETPLACE-ID` obligatoria fuera de EE. UU. | https://developer.ebay.com/api-docs/buy/ref-marketplace-supported.html | 2026-12-11 | alta |
| Categorías (árbol de EE. UU.) | 222 = Diecast & Toy Vehicles; 180273 = Diecast Cars, Trucks & Vans | https://www.ebay.com/b/Diecast-Cars-Trucks-Vans-Toys/180273/bn_1903656 | 2026-12-11 | media (el árbol de EBAY_ES puede tener otros ids) |
| Marketplace Insights | Restringida («Limited Release», solo desarrolladores aprobados); el cuestionario de eBay dice que el acceso a Order, Offer y Marketplace Insights «cannot be granted upon request»; vía Growth Check y caso de negocio | https://www.edp.ebay.com/develop/get-started/get-started-on-a-buying-application, https://partnernetwork.ebay.de/page/developer-questionnaire (ambas por resultado de búsqueda) | 2026-12-11 | media |
| Marketplace Insights, caso real | Un tienda japonesa preguntó cómo pedir acceso a vendidos; sin respuesta de eBay | https://community.ebay.com/forum/ebay-developers-program-57950/topic/how-can-i-request-official-access-to-historical-sold-data-and-marketplace-insights-api-487119/ | 2026-12-11 | baja |
| Finding API | Deprecada y retirada el 2025/02/05; sustituto: Browse | https://community.ebay.com/t5/Traditional-APIs-Search/Alert-Finding-API-and-Shopping-API-to-be-decommissioned-in-2025/m-p/34517184 | 2026-12-11 | media (post de eBay en foro) |
| `findCompletedItems` | Deprecada desde 2020-10-15 y con acceso restringido antes de la retirada | https://developer.ebay.com/DevZone/finding/CallRef/findCompletedItems.html | 2026-12-11 | media |
| Contrato 8.1.3 (frescura) | «Displayed item listing information may not be more than six (6) hours older than information displayed on the eBay Site»; el resto de contenido, 24 h | https://www.edp.ebay.com/join/api-license-agreement (versión 3-sep-2025) | 2026-12-11 | alta |
| Contrato 8.1(b)(1) | «When the eBay Content is no longer publicly available, you must delete it from your Application.» | mismo | 2026-12-11 | media (lector resumido; cotejar) |
| Contrato 3.1 | Solo «limited intermediate copies» necesarias, que se borran al dejar de hacer falta | mismo | 2026-12-11 | alta |
| Contrato 8.1.4 / 8.1.4.1 | Hace falta «express prior written permission» para usar o mostrar contenido de eBay de modo que permita derivar, entre otros, el «Average selling price» | mismo | 2026-12-11 | alta |
| Contrato 9.3 | Prohíbe «Use eBay Content or Developer Tools to compete with eBay Services» | mismo | 2026-12-11 | alta |
| Contrato 8.5 «Restricted APIs» | Acceso «specially granted to select Developers»; usar sus datos para herramientas de precios solo con consentimiento escrito (8.5.3) | mismo | 2026-12-11 | media |
| Contrato 16.2(c) | Destruir todo el contenido de eBay a los 10 días de terminar el contrato | mismo | 2026-12-11 | media |
| hobbyDB API | Cobra «a one-off set-up fee of at least $1,200» y cuotas mensuales salvo que el proyecto le genere tráfico significativo | https://help.hobbydb.com/support/solutions/articles/36000265069-access-to-the-hobbydb-api (solo el fragmento de la búsqueda; la página dio redirección y luego 402) | 2026-12-11 | media |
| Wallapop | Sus condiciones prohíben extraer datos con bots o minería, puntual o masiva, sin consentimiento escrito; no se ha encontrado API pública | https://about.wallapop.com/condiciones-de-uso/ | 2026-12-11 | media |
| PriceCharting API | Con token, 1 llamada/s, ligada a suscripción; no he visto que cubra coches a escala | https://www.pricecharting.com/price-guide?f=home (fragmento de búsqueda; la página dio 403) | 2026-12-11 | baja |
| Catawiki | Sin API pública encontrada; sus condiciones no se pudieron abrir (403) | https://www.catawiki.com/pages/p/terms-of-use | 2026-12-11 | baja |
| Todocolección | No se ha encontrado API ni condiciones de datos | búsqueda web | 2026-12-11 | baja |

## 2. Browse API hoy (pregunta 1)

- **Petición:** `GET https://api.ebay.com/buy/browse/v1/item_summary/search?q=…&limit=200` con `Authorization: Bearer <token>` y `X-EBAY-C-MARKETPLACE-ID: EBAY_ES`. La ruta base `/buy/browse/v1/` no está en un extracto que haya leído literalmente; coincide con el cliente actual de `lib/ebay-api.mjs`. Sin verificar contra el .md.
- **Token:** se pide con el scope básico, sirve solo para datos públicos y se reutiliza hasta que caduque. La duración no la he podido leer (sin verificar; el cliente debe leer `expires_in` de la respuesta).
- **Qué hace falta para que el keyset de producción funcione:**
  1. Cuenta de desarrollador y keyset de producción (lo hace el titular; T-5014).
  2. Notificaciones de borrado de cuentas: suscribirse (endpoint HTTPS propio que responda al desafío de eBay) **o** pedir la exención. La exención es solo para apps que no guardan datos de eBay. Nosotros guardamos un resumen en `price_cache` (min/mediana/máx., sin anuncios); no sé si eBay lo considera «persistir datos». Declarar mal la exención puede acarrear la baja de la cuenta. **Camino seguro: suscribirse** (hace falta un endpoint público; el servidor de Mini Car Collection ya lo puede alojar). Si se pide exención, hacerlo con una descripción veraz de lo que se guarda.
  3. Los foros cuentan keysets que tardan semanas en activarse tras la exención (confianza baja). Contar con ello antes del 17-dic: hoy es 11-dic.
  4. Puede que además aplique el Application Growth Check para Buy APIs. La documentación que he leído no dice si Browse lo exige en producción. Sin verificar.
- **Cupo:** 5.000/día de entrada. Para más, Growth Check; un hilo de foro cuenta un aumento aprobado a 50.000 que tardó más de 12 días en aplicarse (anécdota). El cliente actual usa 500/día por defecto y tope 4.500: coherente.
- **Paginación:** 200 por página, 10.000 máximo por consulta. Para ver más hay que partir la consulta (por categoría, rango de precio, estado o país).
- **Filtros recomendados para nuestro caso:**
  - `buyingOptions:{FIXED_PRICE}` (es lo que ya devuelve por defecto) y `conditions:{NEW}` para «nuevo en blíster»; una segunda consulta aparte para `USED`/sueltos si se muestran como grupo distinto.
  - `category_ids=180273` (u otro hoja equivalente en el árbol de EBAY_ES, comprobar con la Taxonomy API) para no mezclar ropa, cartas o accesorios.
  - `priceCurrency:EUR` solo si se usa `price:[..]`.
  - `gtin`: los coches sueltos rara vez tienen EAN/UPC en el anuncio; no contar con ello. `epid`: solo si eBay ya tiene ficha de producto; sin datos de cobertura (sin verificar).
  - `aspect_filter` (marca, serie, escala): útil para acotar, pero los valores dependen de la categoría y del mercado; sin verificar cuáles existen en diecast.
- **Mercados para España:** EBAY_ES está soportado. Mi recomendación, **sin cifras de volumen que la respalden** (no he encontrado datos de cuántos anuncios de coches a escala hay en cada sitio):
  - EBAY_ES como principal: precios y envío para España; pocos anuncios probablemente.
  - EBAY_DE y EBAY_GB como complemento si ES da menos de 5 muestras: más volumen en coleccionismo, pero otras monedas (EUR/GBP) y envío internacional; hay que filtrar `deliveryCountry:ES` y decir que son anuncios de otro país.
  - EBAY_US: es donde está la mayor parte de Hot Wheels, pero precios en USD, aduanas e IVA a la importación; mejor solo como dato de referencia y señalarlo.
  - Cada mercado extra multiplica las llamadas. Regla: se consulta un segundo mercado solo si el primero no llega a 5 muestras.
- **Moneda:** el campo `price` es `ConvertedAmount`; si el mercado devuelve otra moneda, aparece `convertedFromValue`/`convertedFromCurrency`. No he visto si en EBAY_ES convierte siempre a EUR (sin verificar; el cliente ya cubre ambos casos con el BCE).

## 3. Vendidos (pregunta 2)

- **Marketplace Insights** (`item_sales/search`): eBay lo trata como API de «Limited Release». Los textos que he leído dicen que solo la usan desarrolladores aprobados por eBay, que no se concede «upon request» y que el camino es el Growth Check con un caso de negocio. El contrato añade que las «Restricted APIs» no pueden alimentar herramientas de precios sin consentimiento escrito (8.5.3).
- **Probabilidad para nosotros:** muy baja. Proyecto nuevo, sin tráfico, con mercado propio (que a eBay le parece competencia, 9.3), y el uso (mostrar precios derivados) es justo lo que el contrato reserva. No he encontrado ningún caso documentado de un proyecto pequeño que lo haya conseguido. Número de éxitos: sin datos.
- **Finding API / `findCompletedItems`:** retirada el 2025-02-05 (post de eBay en la comunidad). Hoy no sirve.
- **Conclusión:** **solo precios pedidos** (anuncios activos). Hay que decirlo siempre en la web, como ya hace el producto. No usar la palabra «vendido» con datos de eBay.
- Los «vendidos» de Mini Car Collection (ventas cerradas en nuestro mercado) son la única fuente de precio de venta real, y crecen con el uso.

## 4. «Máximo y mínimo del último tiempo» (pregunta 3)

La Browse API solo da lo que hay publicado ahora. Opciones:

| Opción | Qué es | Riesgo, sin suavizar |
|---|---|---|
| A. Rango de anuncios activos ahora | Mín/mediana/máx del resultado de la consulta fresca (≤6 h). Se rotula «ahora», no «último mes». | El más bajo. Aun así es un dato derivado (8.1.4) y D-5002 ya asume ese riesgo. No cumple lo pedido («último tiempo»). |
| B. Foto diaria del resumen por coche y calcular 30/90 días | Guardamos cada día min/mediana/máx/nº de muestras por coche y los combinamos. | **Alto.** (1) 8.1.3 exige que lo mostrado esté «reasonably up to date» y que el listado no pase de 6 h; un máximo de «hace 40 días» es contenido de eBay mucho más viejo. (2) 8.1(b)(1): cuando el anuncio ya no es público hay que borrarlo de la aplicación; el máximo de hace 40 días procede de anuncios que quizá ya no existen. (3) 3.1 solo permite copias intermedias que se borran cuando dejan de hacer falta. (4) Es un dato derivado histórico de la clase del «Average selling price» (8.1.4.1). (5) eBay puede ver en el patrón de llamadas que acumulamos. Si retiran la clave, 16.2(c) obliga a destruir todo en 10 días y perdemos el histórico. Un resumen no es un anuncio, y puede argumentarse que no es «listing information», pero no lo he podido comprobar y la lectura prudente va en contra. Además, no es máximo/mínimo de **venta**, sino de lo pedido, y el histórico empezaría vacío el 17-dic. |
| C. Histórico con datos propios | Mín/mediana/máx de nuestras ventas y anuncios de los últimos 30/90 días (ya existe `source: propio`). | Bajo en lo legal. Limitado en volumen: hasta que haya muchas operaciones saldrá «sin datos». Las reglas de privacidad ya fijadas (5 muestras mediana; 10 para rango) se mantienen. |
| D. Otra fuente de vendidos | No hay ninguna abierta y barata (ver §6). | — |

**Recomendación:** A para eBay (rótulo «anuncios activos hoy», con fecha) y C para el «último tiempo» con nuestros datos, en bloques separados, como ya exige el §8.1.2. Si Miguel quiere B, que sea una decisión suya como D-5002, con límites que reduzcan el riesgo sin eliminarlo: conservar solo el resumen (nunca anuncios), no más de 30 días, no mezclarlo con datos propios y borrarlo todo ante cualquier aviso de eBay. Propuesta, no verificada contractualmente.

## 5. Estrategia de actualización (pregunta 4)

**Fórmula.** Con `N` versiones, `M` modelos distintos (una búsqueda por casting sirve a todas sus versiones), `g_k` la fracción de modelos del nivel `k`, `T_k` los días entre refrescos y `p` las páginas por búsqueda (1 casi siempre; 200 resultados bastan para un modelo):

    llamadas/día = 1 (token cada 2 h, ~12) + Σ_k  g_k · M · p / T_k

y se exige `llamadas/día ≤ 0,9 × cupo` (el cliente ya limita a 4.500). Más las llamadas bajo demanda (visitas a fichas con caché vencida), que hay que reservar como cuota aparte.

**Supuestos (no son datos verificados):** `N` = 30.000 versiones; cada modelo tiene de media 4 versiones, luego `M` ≈ 7.500 (el número real de modelos hay que sacarlo de `data/catalog/`); `p` = 1,2.

| Nivel | Qué entra | Cuántos modelos | Refresco | Llamadas/día |
|---|---|---|---|---|
| 1. Caliente | en garajes, listas de deseos, con ofertas propias, o vistos en los últimos 7 días | ~500 | cada 1 día | 500 × 1,2 / 1 = 600 |
| 2. Templado | vistos en los últimos 90 días o con ≥5 muestras de eBay en el último refresco | ~2.000 | cada 7 días | 2.000 × 1,2 / 7 ≈ 340 |
| 3. Frío | el resto | ~5.000 | cada 30 días (o solo bajo demanda) | 5.000 × 1,2 / 30 = 200 |
| Total programado | | 7.500 | | ≈ 1.140 |
| Reserva bajo demanda | visitas a fichas con dato de >6 h | | | 1.500 |
| **Total** | | | | **≈ 2.650, un 53 % del cupo de 5.000** |

- **Una búsqueda por modelo, no por versión:** `q="hot wheels <nombre del casting>"` en la categoría hoja; el emparejado por año, color y referencia lo hace el código local (`precios-core.mjs`). 4 versiones = 1 llamada, no 4. Si el casting tiene muchísimos anuncios (más de 200), se pagina hasta 3 páginas y se reparte por color.
- **Cola por prioridad:** puntuación = (en garajes×3 + en listas×2 + vistas 7 d + anuncios propios) y se atiende de mayor a menor hasta agotar la cuota nocturna; el resto espera.
- **Refresco nocturno por lotes:** una tarea a las 03:00 UTC que recorre los vencidos por prioridad hasta gastar el 50 % del cupo diario y deja el otro 50 % para visitas. Con 6 h de caducidad máxima, el dato del lote de la noche supera las 6 h al amanecer; la regla 8.1.3 pide que lo **mostrado** no pase de 6 h respecto a eBay. Consecuencia incómoda: **el lote nocturno no basta para cumplir 6 h**. Dos salidas: (a) mostrar siempre la fecha y marcar «dato de hace X h» y aceptar el riesgo; (b) refrescar al abrir la ficha si pasaron 6 h (como hace hoy el cliente) y usar el lote solo para precalentar. Recomiendo (b), con el lote como complemento.
- **Frecuencia según popularidad:** 1 día / 7 días / 30 días como arriba, subir de nivel automáticamente al entrar en un garaje o lista, bajar al llevar 30 días sin visitas.
- **Sin anuncios:** si un modelo da menos de 5 muestras, se reintenta como mucho cada 7 días (no cada 6 h); así el nivel frío no gasta cupo sin resultado.
- **Si se supera el cupo:** pedir Growth Check, o reducir el nivel 1 a «solo garajes». Sin verificar el plazo del Growth Check.
- **Alternativa de lotes grandes (más ahorro, más riesgo):** consultas amplias («hot wheels» + categoría + `sort=newlyListed`, 50 páginas = 10.000 anuncios) y emparejar todo en memoria. Gasta pocas llamadas, pero obliga a tener decenas de miles de anuncios en la aplicación y huele a vaciado de la base de eBay. No lo recomiendo.

## 6. Otras fuentes de precio para diecast (pregunta 5)

| Fuente | ¿API / datos con licencia? | Condiciones | ¿Se puede usar? |
|---|---|---|---|
| hobbyDB | Sí, API bajo acuerdo | Alta única de al menos 1.200 USD y cuota mensual, salvo que el proyecto le dé tráfico significativo (fragmento oficial). No he podido leer el resto ni si incluye precios | No con el presupuesto (200 €). Mantenerlo vetado como scraping (`investigacion.md`). Una posible vía: pedirles colaboración; es contacto externo (N2) |
| Wallapop | No hay API pública encontrada | Condiciones: prohíbe bots y extracción de datos, puntual o masiva, sin consentimiento escrito | **Prohibido.** No usar |
| PriceCharting | API de pago con token, 1 llamada/s | Cubre videojuegos y cartas; no he visto Hot Wheels ni diecast. Condiciones de reutilización no leídas (403) | Sin verificar. No contar con ello |
| Catawiki | No he encontrado API pública | Condiciones no abiertas (403) | Sin verificar; tratar como no disponible |
| Todocolección | No he encontrado API ni condiciones | — | Sin verificar |
| Cardmarket | No aplica (cartas) | — | — |
| Terapeak / Product Research de eBay | Herramienta web de eBay para vendedores, no API | Su uso automático no está autorizado según el hilo de la comunidad | No |
| Nuestros datos propios | Sí | Ya implementado | Sí; es la única fuente de «precio de venta» |

## 7. Contradicciones y huecos

- **Buy APIs «additional license»:** la tabla de límites lo marca con asterisco; la guía de arranque no lo explica y el contrato solo cita Buy APIs en 8.1.4.2. No sé qué licencia es ni si Browse en producción exige Growth Check. Esto es lo primero que habrá que ver al crear el keyset.
- **Foro vs. documentación en la exención:** la guía oficial dice que activa la clave al optar por salir; los foros cuentan semanas de espera y casos con la exención concedida y la clave aún desactivada.
- **Retirada de la Finding API:** un post da deprecada el 2024-01-04 y retirada el 2025-02-05; la página de `findCompletedItems` la daba deprecada desde 2020-10-15 y restringida. No se contradicen del todo (la llamada concreta murió antes), pero las fechas de deprecación difieren entre fuentes.
- **8.1.3 y datos derivados:** nadie, hasta donde veo, ha explicado si un resumen (mín/mediana/máx) es «listing information» sujeta a 6 h o «otro contenido» sujeto a 24 h. El proyecto aplica 6 h, lo más estricto. Opinión mía, no de eBay.

## 8. Sin verificar

- URL base de Browse (`/buy/browse/v1/`) leída en el cliente propio, no en el .md; duración del token (`expires_in`).
- Si Browse exige Application Growth Check o licencia adicional de Buy API en producción.
- Si guardar el resumen en `price_cache` es «persistir datos de eBay» a efectos de la exención de borrado de cuentas.
- Tiempo real que tarda en activarse un keyset nuevo (solo hay testimonios de foro: de días a más de 20 días).
- Ids de categoría en EBAY_ES (los de 222/180273 son del árbol de EE. UU.; usar la Taxonomy API `getCategoryTree` para el id de EBAY_ES).
- Cuántos anuncios de coches a escala tiene cada mercado (no hay datos), cuántos modelos distintos tiene nuestro catálogo (`M` supuesto) y qué porcentaje de títulos trae `gtin`/`epid`.
- Si EBAY_ES convierte siempre `price` a EUR.
- Probabilidad de que eBay conceda Marketplace Insights a un proyecto pequeño: no hay ninguna cifra; mi «muy baja» es una inferencia de los textos de eBay y de foros.
- Texto íntegro de 8.1(b)(1), 8.5.3 y 16.2(c): leídos con un lector que resume. Cotejar en el contrato original antes de confiar en ellos para una decisión.
- Condiciones de PriceCharting, Catawiki, Todocolección y el resto del acuerdo de hobbyDB (403/402 al abrirlas).
- Aviso sospechoso: ninguna página pidió acciones al lector. Las páginas de eBay y foros sí invitan a registrarse o abrir tickets; no se hizo.
