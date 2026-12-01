# Estudio de mercado: marketplace + gestor de colección ("garaje") para Hot Wheels

Fecha: 1 de diciembre de 2026. Elaborado con investigación web; las cifras llevan fuente numerada `[n]` (lista al final). Se marca como **(estimación)** lo que es cálculo propio y como **(no verificado)** lo que no se pudo contrastar con una fuente primaria.

## 1. Resumen ejecutivo

- **La marca está en máximos.** Hot Wheels facturó 1.750 M USD en *gross billings* en 2025 (+11 %), dentro de una categoría Vehículos de 1.990 M USD en Mattel [2]. Mattel habla de nueve años seguidos de crecimiento y de más de 10.000 millones de coches producidos desde 1968 [5].
- **El adulto coleccionista es el motor.** Mattel estimaba en 2024 que los adultos generan aproximadamente un tercio de los ingresos [4]; en 2026 afirma que ya son el segmento n.º 1 y que su negocio "Adult Collector" creció un 28 % en 2025 [5].
- **El mercado secundario está fragmentado y mal servido en Europa.** eBay (comisiones altas), hobbyDB (centrado en EE. UU., interfaz anticuada), Wallapop/Vinted (sin catálogo ni datos) y grupos de Facebook (sin protección). No existe un "Cardmarket de los die-cast".
- **Los gestores de colección proliferan, pero ninguno cierra el círculo.** Hay una docena de apps de escaneo con IA y, desde octubre de 2025, la app oficial de Mattel (Hot Wheels Showcase), que no ofrece ni precios ni compraventa [12]. El hueco es catálogo + valoración + mercado con protección.
- **Los dos riesgos estructurales** son (a) la economía del envío en piezas de 2–10 € y (b) el acceso legal a datos de precios: la API de ventas cerradas de eBay es de acceso restringido [16] y la antigua Finding API se apagó en febrero de 2025 [17].
- **Recomendación:** lanzar en España/UE como "garaje" gratuito con catálogo propio, y activar un marketplace por catálogo (modelo Cardmarket: comisión ~5 %, pedidos agrupados por vendedor, pago retenido). El precio de referencia debe salir de las transacciones propias; eBay solo como complemento de anuncios activos.

## 2. Hot Wheels como producto

### 2.1 Historia y escala

Mattel lanzó Hot Wheels el 18 de mayo de 1968, idea de Elliot Handler para competir con Matchbox. La primera serie fueron 16 modelos (los "Sweet 16"), con pintura Spectraflame y ruedas de banda roja ("redline"); el Custom Camaro se considera el primero. La era Redline abarca 1968–1977 [6][7].

| Indicador | Cifra | Fiabilidad |
|---|---|---|
| Unidades producidas desde 1968 | "más de 8.000 M" [1] a "más de 10.000 M" [5] | Declaraciones de Mattel recogidas en prensa; varían según la fecha |
| Producción anual | ~500–519 M de coches [8] | Prensa; no es dato auditado |
| Países de venta | más de 150 [5] | Mattel vía prensa |
| Diseños nuevos al año | ~50 moldes (castings) nuevos + ~400 decoraciones [9]; Mattel cita 180 diseños nuevos en 2026 [5] | Las fuentes cuentan cosas distintas |
| Modelos/variaciones históricos | de ~20.000 modelos a ~25.000 variaciones [1][8] | Sin cifra oficial; rango orientativo |
| Precio medio de venta | 1,39 USD; algunas piezas premium llegan a 40–45 USD [5] | Mattel vía prensa |
| *Gross billings* de Hot Wheels | 1.430 M USD (2023) [4]; 1.750 M USD (2025, +11 %) [2] | Resultados de Mattel |

Implicación para el producto: el catálogo que hay que modelar es del orden de decenas de miles de fichas (casting × año × color × rueda × cartón), con unas 400–450 referencias nuevas al año solo entre línea básica y decoraciones. Un recuento exacto de castings no se pudo verificar.

### 2.2 Estructura de series

| Serie | Qué es | Precio de tienda orientativo |
|---|---|---|
| **Mainline (básica)** | Unos 250 coches numerados al año (los cartones van numerados "x/250") [10], repartidos en cajas de 72 unidades por letras (A, B, C…) | ~1,25–1,50 USD [5]; en España ~2–2,5 € **(estimación, no verificado)** |
| **Treasure Hunt (TH)** | 15 al año, mezclados en las cajas básicas; pintura y ruedas normales con logotipo de llama [10] | Igual que la básica |
| **Super Treasure Hunt (STH)** | 15 al año; versión de un básico con pintura Spectraflame, ruedas de goma Real Riders y marca "TH" [10][11]. La frecuencia por caja no es oficial: las fuentes de coleccionistas van de "uno por caja" a "uno cada 12–13 cajas" [10][11] | Igual que la básica; reventa 30–50 USD [10] |
| **Premium / Car Culture** | Metal/metal, Real Riders, sets temáticos de 5 | ~6,99 USD por coche [13] |
| **Team Transport** | Camión + coche premium | ~15–17 USD **(no verificado)** |
| **Boulevard, Pop Culture, Fast & Furious, etc.** | Otras líneas premium | ~6–8 USD **(no verificado)** |
| **Red Line Club (RLC)** | Club de pago de Mattel Creations: cuota de 9,99 USD/año y exclusivos de tirada limitada, normalmente con límite de 2 por cliente | 28–50 USD por exclusivo [14] |

Quedan fuera del cuadro Monster Trucks, Elite 64, exclusivos de convención y *chase cars* de las líneas premium, que también habría que catalogar.

## 3. El mercado coleccionista

### 3.1 Tamaño

- **Die-cast global:** la mayoría de informes sitúan el mercado en 4.000–4.200 M USD en 2025, con crecimiento anual del 4–5 % hasta 2034–2035 [3]. El rango entre consultoras es amplio (de 3.500 a 4.600 M USD) y sus definiciones no coinciden, así que debe tomarse como orden de magnitud. Dos informes dan cifras muy alejadas (≈2.000 M y 12.000 M USD) y se descartan [3].
- **Hot Wheels supone una parte muy relevante de ese total:** 1.750 M USD de *gross billings* en 2025 [2] (no es comparable directamente con ventas al consumidor).
- **Gasto adulto en mercado primario:** si un tercio de los ingresos procede de adultos [4], son unos 550–600 M USD al año **(estimación propia)**.
- **Mercado secundario:** no se encontró ninguna cifra fiable del volumen de reventa de Hot Wheels (ni global ni en España). Es la principal incógnita del estudio y debe validarse con datos propios (lista de espera, encuestas, muestreo de anuncios).

### 3.2 Quién colecciona

- Los adultos son ya el primer segmento de la marca según Mattel, con el negocio "Adult Collector" creciendo un 28 % en 2025 y un 26 % previsto en 2026 [5].
- EE. UU. es el mayor mercado; el niño estadounidense medio tiene unos 50 Hot Wheels [5].
- Perfil típico descrito en prensa: adulto, mayoritariamente hombre, impulsado por la nostalgia y por la "caza" en tienda [4]. Mattel señala un aumento de mujeres y niñas, sin dar porcentaje [5].
- España: Mattel invierte en la comunidad (Hot Wheels Legends Tour en MotorLand Aragón con más de 10.000 asistentes, City Experience en Barcelona y Madrid en 2025) [15]. No se encontraron datos del número de coleccionistas españoles.

### 3.3 Dónde se compra y vende hoy

| Canal | Uso | Coste para el usuario | Limitación principal |
|---|---|---|---|
| eBay | Referencia mundial de precios; piezas de valor medio-alto | En EE. UU., comisión en torno al 13 % más tarifa por pedido (13,25 % verificado en una subcategoría de Toys & Hobbies) [18]. En eBay.es, el particular paga tarifa por pedido de 0,05–0,35 € y un 0,35 % de cumplimiento normativo; el porcentaje de comisión por venta no se pudo verificar [19] | Caro para piezas baratas; sin gestor de colección |
| hobbyDB | Catálogo + guía de precios + mercado | 5 % sobre precio más envío [20] | Vendedores sobre todo en EE. UU.; envíos transatlánticos |
| Wallapop | C2C local en España | Gratis en mano; con envío, el comprador paga protección (1,69 € fijo en compras de 1–13 €) más el porte [21] | Sin catálogo; la protección casi iguala el precio de un básico |
| Vinted | C2C con envío | Sin comisión al vendedor; el comprador paga una tarifa "habitualmente del 5 % + 0,70" (cifra de la ayuda de EE. UU.; la española no se verificó) [22] | Pensado para moda; sin catálogo |
| Grupos de Facebook, Instagram, Telegram | Gran parte del trueque y venta entre coleccionistas | Sin comisión | Sin protección ni reputación verificable; fraude |
| Whatnot | Subastas en directo | 8 % + 2,9 % + 0,30 USD [23] | Formato de entretenimiento; exige audiencia |
| Convenciones y mercadillos | Piezas raras, trueque | Entrada/desplazamiento | Puntual |
| Mattel Creations (RLC) | Mercado primario de exclusivos | Cuota 9,99 USD/año [14] | Tiradas que se agotan y alimentan la reventa |

Mercari no opera en España y no se analizó.

### 3.4 Precios por nivel y qué crea valor

| Nivel | Rango habitual de reventa | Fuente |
|---|---|---|
| Básico común | 1–5 € | **(estimación)** |
| Treasure Hunt normal | 3–10 € | **(estimación, no verificado)** |
| Premium / Car Culture | 7–20 €; sets de 5 a 36–60 USD | [13] |
| Super Treasure Hunt | 30–50 USD (precios de anuncio, no de venta cerrada) | [10] |
| Exclusivos RLC | 28–50 USD de salida; set RLC de STH 2025 con última venta de 426 USD en StockX | [14][10] |
| Redlines 1968–1977 | De decenas a miles de dólares según estado | [7] **(rango no verificado)** |
| Prototipos | El Volkswagen Beach Bomb rosa de carga trasera (1969), propiedad de Bruce Pascal, se valora entre 133.000 y 175.000 USD; solo se conocen dos en rosa | [24] |

Factores de valor: escasez de fábrica (STH, RLC, convención), antigüedad (era Redline), color y variante de rueda, prototipos y preproducción, errores de fábrica, popularidad del coche real (JDM, Porsche, Ferrari) y **estado del cartón y del blíster**. La condición del embalaje es crítica y hoy ningún marketplace generalista la normaliza: es una oportunidad clara (escala de estado propia, como la de Cardmarket para cartas).

## 4. Competidores

| Competidor | Qué hace | Precio | Fortalezas | Debilidades / hueco |
|---|---|---|---|---|
| **hobbyDB** | Base de datos de coleccionables, gestor de colección, guía de precios y marketplace. Heredó la base South Texas Diecast [25] | Gratis; Premium sin anuncios (precio no verificado); 5 % de comisión incluyendo envío [20] | 832.889 miembros (dato propio, agosto de 2026) [26]; ~845.000 fichas (2024) [26]; propiedad comunitaria vía Wefunder | Generalista, web anticuada, móvil débil, oferta centrada en EE. UU., valores discutidos por usuarios [26] |
| **Collectr** | Portafolio de cartas coleccionables con escaneo por IA y precios en tiempo real | PRO 7,99 USD/mes o 59,99 USD/año [27] | Más de 4 M de usuarios, sin financiación externa, red publicitaria propia [28] | No cubre die-cast; comisiones de su marketplace no verificadas. Es el modelo de producto, no un rival directo hoy |
| **Hot Wheels Showcase (Mattel)** | Buscador oficial, garaje virtual, lista de deseos, identificación por foto | Gratis hasta 250 coches; Unlimited 1,99 USD/mes o 14,99 USD/año [12] | Catálogo e imágenes oficiales; 4,8/5 con 2.300 valoraciones [12] | Sin precios, sin compraventa, sin código de barras, quejas por el límite de 250 [12]. Es el competidor más peligroso si Mattel añade valoración |
| **Mattel Creations / RLC** (antes "HW Collectors") | Tienda y club oficial | 9,99 USD/año [14] | Exclusivos | No es mercado secundario |
| **Diecast Hub** | Gestor multimarca con escáner IA y comunidad | Gratis hasta 30 coches; 4,99 USD/mes o 47,99 USD/año [29] | Multimarca, traducción automática | 10 valoraciones; sin marketplace real; valores sin fuente clara [29] |
| **Otras apps** (HW Price Guide, Hunt64, Carlect, Die Carz, iCollect) | Escáner + valor estimado | P. ej. HW Price Guide 4,99 USD/mes o 39,99 USD/año [30] | Baratas de construir | Muy fragmentadas, sin efecto red, datos de precios opacos |
| **eBay** | Marketplace generalista | Ver 3.3 | Liquidez y alcance global | Comisión alta, sin colección, datos de ventas cerradas restringidos |
| **Cardmarket** (modelo) | Marketplace europeo de cartas por catálogo | 5 % de comisión [31]; servicio de fideicomiso para envíos con seguimiento, usado en pedidos de más de 25 € [32] | ~500.000 usuarios activos en 30 países, ~100 M de ofertas [31]; un producto = una ficha con muchas ofertas; carrito por vendedor | No vende die-cast. Demuestra que el modelo funciona en Europa con artículos de poco valor |
| **Whatnot** | Subastas en vídeo en directo | 8 % + procesamiento [23] | Engagement, valoración de 4.970 M USD (enero de 2025) [23] | No sirve para catálogo ni para completar colección |

**Hueco identificado:** nadie combina (1) catálogo Hot Wheels completo en español/europeo, (2) garaje con valoración transparente, (3) mercado por ficha con escala de estado y pago protegido, y (4) logística pensada para piezas baratas.

## 5. Fuentes de datos de precios y límites legales

| Fuente | Qué ofrece | Límite |
|---|---|---|
| **eBay Marketplace Insights API** | Ventas cerradas de los últimos 90 días por palabra clave, categoría, GTIN o ePID | "Limited Release": solo para desarrolladores aprobados por eBay; la comunidad informa de denegaciones frecuentes a proyectos pequeños [16] |
| **eBay Finding API** (`findCompletedItems`) | Era la vía clásica | Desactivada el 5 de febrero de 2025 [17] |
| **eBay Browse API** | Solo anuncios activos (precio pedido, no pagado) | 5.000 llamadas/día por defecto; ampliable tras el "Application Growth Check"; las Buy APIs exigen licencia adicional [33]. Las condiciones de almacenamiento de datos no se verificaron: hay que leer el API License Agreement |
| **Scraping de eBay, hobbyDB o Wallapop** | Técnicamente posible | Contrario a sus condiciones de uso y expuesto al derecho *sui generis* de bases de datos en la UE. No recomendado |
| **hobbyDB Price Guide** | Valor estimado a partir de "price points" (4,4 M en 2020) [34] | No se localizó una API pública; requeriría acuerdo de licencia **(no verificado)** |
| **Datos propios** | Ventas cerradas del propio marketplace y precios de compra introducidos por los usuarios | Sin restricción legal; requiere volumen. Es el activo defendible a medio plazo |
| **eBay Partner Network** | Enlaces de afiliado a anuncios activos | Encaja con Browse API y genera ingresos; es además la vía citada para pedir acceso ampliado [16] |

Conclusión: en el MVP conviene mostrar "precio pedido en eBay" (Browse API) y "precio pagado en la comunidad" (datos propios), separados y con el número de observaciones. No debe prometerse un "valor de mercado" único hasta tener datos suficientes.

## 6. Oportunidad y recomendaciones

### 6.1 Posicionamiento

"El garaje y el mercado de los coleccionistas de Hot Wheels en Europa": catálogo exhaustivo, estado del cartón normalizado, precios transparentes y compraventa protegida con envío intraeuropeo. Frente a hobbyDB: móvil, europeo y en español. Frente a Showcase: precios y mercado. Frente a Wallapop: catálogo y confianza.

### 6.2 Usuario objetivo y geografía

**España primero, UE después.** Razones: envíos nacionales baratos y sin aduanas, ausencia de un líder local, comunidad activa pero dispersa en Facebook/Wallapop, y el precedente de Cardmarket. Competir de entrada en EE. UU. significa enfrentarse a eBay, Whatnot y hobbyDB donde son más fuertes. El catálogo es global, así que el garaje puede captar usuarios internacionales desde el primer día aunque el mercado se abra por países.

Segmentos por orden de prioridad: (1) coleccionista adulto activo que caza en tienda y vende duplicados; (2) revendedor pequeño; (3) coleccionista ocasional o nostálgico que solo quiere inventariar y saber cuánto vale lo que tiene.

### 6.3 Monetización

| Vía | Propuesta | Referencia |
|---|---|---|
| Comisión de venta | ~5 % al vendedor, con mínimo por pedido | Cardmarket 5 % [31], hobbyDB 5 % [20], eBay ~13 % [18] |
| Protección al comprador | Tarifa pequeña opcional u obligatoria a partir de cierto importe | Wallapop [21], Vinted [22], Cardmarket [32] |
| Premium | 2–4 €/mes: garaje ilimitado, alertas de lista de deseos, historial de valor, exportación | Showcase 1,99 USD [12]; apps de escaneo 4,99 USD [29][30] |
| Afiliación y publicidad | Enlaces de afiliado a eBay y tiendas; publicidad nativa de tiendas especializadas | Collectr opera su propia red publicitaria [28] |

El garaje básico debe ser gratuito y generoso: el límite de 250 coches de Showcase es su queja más repetida [12] y es una ventaja fácil de explotar.

### 6.4 Funciones clave del MVP

1. Catálogo propio de la línea básica reciente (p. ej. 2020–2027), TH/STH y premium, ampliado después hacia atrás y con contribuciones de la comunidad moderadas.
2. Garaje: alta rápida por búsqueda, código de barras o foto; estado (cartón/suelto, escala de conservación), precio de compra, duplicados.
3. Lista de deseos con alertas y cruce automático "tú tienes lo que yo busco".
4. Anuncios ligados a la ficha del catálogo, con fotos reales obligatorias a partir de cierto precio.
5. Carrito por vendedor para agrupar varias piezas en un envío.
6. Pago retenido hasta la entrega mediante un proveedor de pagos regulado, más reputación y disputas.
7. Precio de referencia con fuente y número de observaciones visibles.

Para una segunda fase: intercambios, identificación por foto, subastas, otras marcas (Matchbox, Mini GT, Majorette, Tomica).

### 6.5 Riesgos

| Riesgo | Detalle | Mitigación |
|---|---|---|
| **Marca e imágenes de Mattel** | Mattel defiende activamente la marca HOT WHEELS (p. ej. *Jada Toys v. Mattel*) y sus condiciones prohíben reutilizar su contenido [35]. No se encontraron acciones contra apps de coleccionistas, pero varias operan sin licencia | Nombre y dominio sin "Hot Wheels" ni logotipo de la llama; uso meramente descriptivo de la marca; aviso de no afiliación; fotos propias o de usuarios, nunca las de Mattel o de wikis; revisión por un abogado de propiedad industrial antes de lanzar |
| **Mattel como competidor** | Showcase ya tiene garaje y catálogo oficial [12] | Diferenciarse en lo que Mattel difícilmente hará: mercado secundario y precios |
| **Envío de piezas baratas** | En un coche de 2–5 €, el porte y la protección (1,69 € solo de protección en Wallapop [21]) superan el valor | Carrito por vendedor, lotes, pedido mínimo, entrega en mano y eventos, tarifas negociadas de punto de recogida |
| **Fraude y falsificaciones** | STH falsos (cambio de ruedas, recartonado), blísteres resellados, impagos | Pago retenido, fotos obligatorias, guías de autenticación, reputación, límites a cuentas nuevas |
| **Datos de precios** | Dependencia de eBay; acceso restringido [16][17] | Datos propios como fuente principal; no hacer scraping |
| **Arranque en frío** | Un marketplace sin oferta no retiene | Empezar por el garaje (valor individual) y convertir duplicados en oferta; captar vendedores en grupos y eventos |
| **Regulación** | Las plataformas de la UE deben comunicar a Hacienda los vendedores con 30 o más ventas o más de 2.000 € al año (DAC7) [36]; obligaciones de consumo y de servicios digitales | Verificación de identidad de vendedores y pagos mediante proveedor regulado desde el diseño |
| **Dependencia de la moda** | El ciclo actual de adultos coleccionistas podría enfriarse | Arquitectura multimarca desde el modelo de datos |

### 6.6 Qué validar antes de invertir más

- Tamaño real de la reventa en España: muestreo de anuncios de Wallapop/eBay.es y encuesta en grupos.
- Disposición a pagar comisión frente a la venta gratuita en Facebook.
- Coste real del envío más barato con seguimiento y tasa de incidencias.
- Viabilidad jurídica del nombre y del uso de la marca.
- Respuesta de eBay a la solicitud de acceso a Marketplace Insights.

## 7. Fuentes

1. WhichCar, "The hottest wheels on earth": https://whichcar.com.au/features/the-hottest-wheels-on-earth — y Museum of Play: https://www.museumofplay.org/toys/hot-wheels/ — y CBC: https://amp.cbc.ca/radio/undertheinfluence/this-1960s-toy-brand-set-a-record-year-for-sales-in-2018-1.6475019
2. Mattel, resultados del 4.º trimestre y ejercicio 2025 (Business Wire): https://www.businesswire.com/news/home/20260210523373/en — resumen: https://toybook.com/mattel-2025-earnings
3. Informes de mercado die-cast: Global Market Insights https://gminsights.com/industry-analysis/die-cast-toys-market · Future Market Insights https://www.futuremarketinsights.com/reports/die-cast-toys-market · Marketintelo https://marketintelo.com/report/die-cast-collectibles-market · Global Industry Analysts https://www.marketresearch.com/Global-Industry-Analysts-v1039/Die-Cast-Toys-40890833 · Data Bridge https://www.databridgemarketresearch.com/reports/global-die-cast-toys-market
4. Washington Post vía Axios (dic. 2024), adultos ≈ un tercio de los ingresos: https://www.axios.com/2024/12/14/america-s-hottest-toy-am — y https://www.inquirer.com/business/hot-wheels-collectors-nostagia-toys-mattel-20241227.html
5. Good Morning America (oct. 2026), entrevista con la dirección de Hot Wheels: https://www.goodmorningamerica.com/news/story/hot-wheels-female-executive-girls-part-brand-137287611
6. Wikipedia, "Hot Wheels": https://en.wikipedia.org/wiki/Hot_Wheels
7. Antique Trader, "The Sweet 16": https://antiquetrader.com/collectibles/sweet-16-hot-wheels — y History.com: https://www.history.com/articles/hot-wheels-most-collectible-valuable
8. Evo India, "50 years of Hot Wheels": https://www.evoindia.com/article/50-years-of-hot-wheels — y Yahoo Autos: https://autos.yahoo.com/hot-wheels-turns-50-design-140200129.html
9. Motor1, "How are Hot Wheels made": https://www.motor1.com/features/736561/how-are-hot-wheels-made/ — y Hagerty: https://www.hagerty.com/media/?p=345124
10. Resell Calendar, guía Treasure Hunt 2025: https://resellcalendar.com/news/feed/2025-hot-wheels-super-treasure-hunt-reseller/ — HWtreasure: https://www.hwtreasure.com/2025-super/ — StockX: https://stockx.com/hot-wheels-rlc-exclusive-2025-super-treasure-hunt-set
11. Hot Wheels Wiki, "Treasure Hunt": https://hotwheels.fandom.com/wiki/Treasure_Hunt
12. App Store, Hot Wheels Showcase (Mattel): https://apps.apple.com/us/app/id6645736225
13. Walmart, Hot Wheels Car Culture Premium: https://www.walmart.com/ip/product/320414568
14. Mattel Creations, membresía RLC: https://creations.mattel.com/products/1-year-rlc-digital-membership-hnb06 — exclusivo F-100: https://creations.mattel.com/products/rlc-exclusive-ford-f100-jjy60 — Motor1 (Ferrari F40 RLC): https://www.motor1.com/news/804792/hot-wheels-rlc-ferrari-f40/
15. Interempresas, Legends Tour y City Experience en España: https://www.interempresas.net/Juguetes/597326-Nueva-edicion-del-Hot-Wheels-Legends-Tour.html — https://www.interempresas.net/Juguetes/585214-Hot-Wheels-City-Experience-llegara-a-Espana-este-2025.html
16. eBay Developers, Marketplace Insights API: https://developer.ebay.com/api-docs/buy/marketplace-insights/overview.html — foro: https://community.ebay.com/t5/eBay-APIs-Talk-to-your-fellow/Marketplace-Insights-API-access/m-p/34838736
17. eBay, retirada de Finding y Shopping API: https://community.ebay.com/t5/Traditional-APIs-Search/Alert-Finding-API-and-Shopping-API-to-be-decommissioned-in-2025/m-p/34517184 — https://developer.ebay.com/develop/get-started/api-deprecation-status
18. eBay Seller Center, cambios de comisión de febrero de 2025: https://www.ebay.com/sellercenter/resources/seller-updates/2025-january/final-value-fee — tarifas generales: https://www.ebay.com/help/selling/fees-credits-invoices/selling-fees?id=4822
19. eBay.es, tarifas para particulares: https://www.es.ebay.com/help/selling/fees-credits-invoices/comisiones-y-tarifas-para-vendedores-particulares?id=4822 — https://www.ebay.es/centroparavendedores/vender-en-ebay/comisiones-y-tarifas
20. hobbyDB, ayuda del marketplace: https://www.hobbydb.com/marketplaces/m2/help — https://help.hobbydb.com/support/solutions/articles/36000329886-selling-on-hobbydb-vs-ebay
21. Wallapop Envíos: https://es.wallapop.com/envios-wallapop — tarifas por tramo: https://www.malavida.com/es/articulos/wallapop-envios-precios-como-funciona-y-que-debes-saber
22. Vinted, tarifa de protección: https://www.vinted.com/help/342 — lista de precios: https://www.vinted.com/pricelist
23. Whatnot, comisiones: https://www.whatnot.com/seller/fees — https://help.whatnot.com/hc/en-us/articles/4847069165965-Whatnot-s-Selling-and-Processing-Fees — valoración: https://sacra.com/c/whatnot/
24. CNN, el Hot Wheels más valioso: https://amp.cnn.com/cnn/2020/12/24/success/most-valuable-hot-wheels-car — Hagerty: https://hagerty.com/media/news/the-rarest-hot-wheels-is-worth-more-than-its-full-scale-counterpart — Wargamer: https://www.wargamer.com/hot-wheels/most-expensive
25. Lamley Group, traslado de South Texas Diecast a hobbyDB: https://lamleygroup.com/2016/07/01/so-why-did-the-popular-south-texas-hot-wheels-database-move-to-hobbydb-robert-graves-explains/
26. hobbyDB, historia y cifras: https://blog.hobbydb.com/the-hobbydb-project-story/ — Fanattik x hobbyDB (2024): https://www.wearefanattik.com/blogs/news/fanattik-x-hobbydb — opiniones: https://uk.trustpilot.com/review/hobbydb.com
27. App Store, Collectr: https://apps.apple.com/app/id1603892248
28. Fintech.ca (mayo de 2025), Collectr: https://www.fintech.ca/2025/05/22/collectr-worlds-fastest-growing-collectibles-app/
29. App Store, Diecast Hub: https://apps.apple.com/us/app/id6751733514
30. App Store, HW Price Guide: https://apps.apple.com/us/app/id6760789823 — Hunt64: https://apps.apple.com/app/id6757083316
31. OMR, perfil de Cardmarket: https://omr.com/en/daily/cardmarket-trading-card-platform
32. Cardmarket, servicio de fideicomiso: https://help.cardmarket.com/en/TrusteeService — guía de nuevos usuarios: https://help.cardmarket.com/new-user-guide
33. eBay Developers, límites de llamadas: https://developer.ebay.com/develop/get-started/api-call-limits — Application Growth Check: https://developer.ebay.com/support/app-check
34. Global Toy News (2020), price points de hobbyDB: https://globaltoynews.com/2020/11/30/collectible-brands-and-retailers-flying-half-blind/ — ayuda: https://help.hobbydb.com/support/solutions/articles/36000247575
35. *Jada Toys, Inc. v. Mattel, Inc.*: https://quimbee.com/cases/jada-toys-inc-v-mattel-inc — acuerdo de membresía RLC: https://creations.mattel.com/pages/hot-wheels-membership-agreement
36. Directiva (UE) 2021/514 (DAC7): https://eur-lex.europa.eu/legal-content/ES/TXT/?uri=CELEX:32021L0514

*Este documento es un análisis de mercado, no asesoramiento jurídico ni financiero. Las cuestiones de marca, datos y fiscalidad deben revisarse con profesionales antes del lanzamiento.*
