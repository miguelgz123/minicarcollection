# Marcas y precios reales: fuentes antes de programar (2026-12-09)

Consultado el 2026-12-09 (todas las filas). Investigador. Presupuesto: 200 EUR casi comprometidos, solo vías gratuitas.

## 1. Respuesta corta

- **Marcas:** solo hay wiki de fans localizada para Matchbox, Tomica y Majorette. Para el resto (Mini GT, Kaido House, Bburago, Maisto, Jada, Tarmac Works, Inno64, BBR, Pop Race, Greenlight, Johnny Lightning, Auto World, M2 Machines) no he encontrado ninguna fuente abierta reutilizable. Entrarían solo con fichas mínimas escritas por nosotros (marca, nombre, referencia del fabricante, año: son hechos) y fotos/aportaciones de usuarios.
- **Limitación importante:** WebFetch devolvió 402 en todos los `api.php` de Fandom, así que NO he podido probar ningún endpoint ni leer el pie de licencia de cada wiki. Los números de modelos de todas las wikis son «sin verificar». Hay que probar desde `scripts/catalog/` (el cliente educado ya existe).
- **Precios:** vía recomendada en dos capas: (1) enlace de afiliado a eBay como hoy, más Browse API (anuncios activos) con la clave gratuita si eBay concede acceso de producción; (2) nuestros propios precios de cierre y anuncios del mercado. Mínimo/mediana/máximo se calcularían sobre anuncios activos y se etiquetarían como «precio pedido», no «vendido». Los datos de vendidos (Marketplace Insights) están restringidos.
- **Vetado por sus condiciones:** eBay por scraping, hobbyDB (API de pago desde unos 1.200 USD de alta y scraping prohibido), Wallapop (términos leídos), Vinted (robots.txt veta agentes automáticos).

## 2. Parte A: catálogo por marca

Licencia de Fandom en general: el texto es CC BY-SA 3.0 salvo excepciones; las imágenes y otros archivos NO entran en esa licencia y se presumen con copyright (muchas, uso justo). Fuente: https://www.fandom.com/Licensing (leído solo en resultado de búsqueda, no la página; confianza media). Consecuencia: se pueden reutilizar datos de texto con atribución y compartir igual; enlazar imágenes sin almacenarlas es lo que ya hace el proyecto con Hot Wheels, pero cada imagen tiene su régimen propio (riesgo no eliminado).

| Marca | Mejor fuente pública | API probada | Licencia (vista en la página) | Nº modelos | Veredicto |
|---|---|---|---|---|---|
| Matchbox | https://matchbox.fandom.com (existe; vista una página, "Super GT") | No (402) | No comprobada; Fandom por defecto CC BY-SA | Sin verificar | Importable, previa prueba de API y licencia |
| Tomica | https://tomica.fandom.com (existe) | No (402) | No comprobada | Sin verificar (hobbyDB dice numeración 1-120 en la serie regular; hobbyDB vetado) | Importable con prueba previa |
| Majorette | majorette-cars.fandom.com (hallado antes; contradice «no hay wiki» de `diecarz-2026-12-09.md`) | No (402) | No comprobada | Sin verificar | Importable con prueba previa |
| Mini GT | No hallada (solo tiendas y fichas de marca, p. ej. https://www.modelsnavigator.com/cars/mini-gt) | n/a | n/a | Sin verificar | Solo fichas mínimas |
| Kaido House | No hallada | n/a | n/a | Sin verificar | Solo fichas mínimas |
| Bburago | No hallada (solo perfiles generalistas) | n/a | n/a | Sin verificar | Solo fichas mínimas |
| Maisto | No hallada | n/a | n/a | Sin verificar | Solo fichas mínimas |
| Jada | No hallada | n/a | n/a | Sin verificar | Solo fichas mínimas |
| Tarmac Works, Inno64, BBR, Pop Race | No halladas | n/a | n/a | Sin verificar | Solo fichas mínimas |
| Greenlight, Johnny Lightning, Auto World, M2 Machines | No hallada wiki; solo anuncios de eBay y tienda de Auto World | n/a | n/a | Sin verificar | Solo fichas mínimas |

Notas:
- La búsqueda de wikis fue superficial (web search). Que no aparezcan no prueba que no existan; conviene una segunda pasada con la lista manual de wikis de Fandom.
- La entrada «Wikipedia: List of model car brands» solo sirve para saber qué es cada marca (hecho), no como catálogo.
- Fichas mínimas: marca, nombre, referencia del fabricante, año, escala. Los nombres y referencias son datos factuales; fotos y descripciones no se copian. Las fotos las aporta el usuario (con permiso explícito en los términos de uso del sitio) o quedan en blanco.

### Orden de importación recomendado
1. Matchbox (misma comunidad Fandom y estructura probablemente parecida a Hot Wheels; más cerca de reutilizar el importador). 
2. Majorette y Tomica (tras probar API y licencia).
3. Resto: fichas mínimas creadas por nosotros o por los usuarios al añadir a su garaje («sugerir coche», que ya existe en `app/sugerir`), sin importación masiva.

### Cambios en el esquema `cars` (`lib/dbcore.mjs`)
- `brand` ya existe (con índice `cars_brand`).
- Añadir `scale` (texto, p. ej. `1:64`) y `maker_ref` (referencia del fabricante; `toy_number` hoy cumple en parte ese papel en Hot Wheels). Clave única `(brand, maker_ref)` cuando exista referencia.
- `scripts/catalog/lib-fetch.mjs` tiene `API` fija a hotwheels.fandom.com: parametrizar por wiki, con el mismo User-Agent, retardo de 250 ms y maxlag.
- Guardar `source_url` y `licence` por fila para poder atribuir CC BY-SA.
- El texto de búsqueda de eBay en `lib/ebay.ts` está fijo a «Hot Wheels»: debe usar `brand`.

## 3. Parte B: precios reales

### eBay (todo de fuentes oficiales, algunas solo vistas en snippet)

| Dato | Valor | Fuente | Confianza |
|---|---|---|---|
| Límite gratuito de Browse API | 5.000 llamadas/día con el keyset gratuito | Página de límites de llamadas de eBay (developer.ebay.com) | Alta |
| Finding API (`findCompletedItems`) | Retirada el 5 de febrero de 2025 | Anuncio de eBay, visto en buscador | Media |
| Marketplace Insights (vendidos) | Acceso restringido, hace falta aprobación y contrato | Documentación de eBay, visto en resultado | Media |
| Contrato de licencia de la API | Exige datos frescos (6 h y 24 h según tipo), borrado a petición, prohíbe servicios competidores y medias derivadas sin permiso | https://www.edp.ebay.com/join/api-license-agreement (leído) | Alta |
| Browse API: mínimo/mediana/máximo | La licencia prohíbe derivados como medias de precios sin permiso escrito (coincide con `investigacion.md`); sin verificar si una mediana propia de anuncios activos se considera «derivada» | Mismo contrato | Media: pedir permiso por escrito |

Contradicción: las FAQ de eBay dicen que las llamadas solo de búsqueda pueden usar token de aplicación y que el keyset gratuito da 5.000/día, pero la documentación de las APIs Buy las llama de lanzamiento limitado (producción mediante EPN, aprobación y contratos). El acceso real de este proyecto hay que confirmarlo con eBay.

`lib/ebay.ts` hoy: solo construye el enlace de búsqueda de afiliado (`mkrid` por sitio; el de ebay.es sin verificar, lee `EBAY_CAMPAIGN_ID`). No muestra precios ni llama a ninguna API. Falta: llamada a Browse API, texto de búsqueda por marca, caché con la regla de 6 h, atribución.

### Qué tiene que hacer Miguel en persona (N3)
1. Crear cuenta de eBay Developers y solicitar el keyset de producción (aceptar el contrato).
2. Si Browse API sale restringida: solicitar el «Application Growth Check» y/o alta en eBay Partner Network (EPN). El plazo no está publicado: sin verificar.
3. Escribir a eBay pidiendo permiso para mostrar mínimo/mediana/máximo de anuncios activos (el correo pasa por `bandeja_salida/pendiente/`, nivel N2).
Tiempo: sin verificar; contar con días o semanas.

### Otras fuentes de precios

| Fuente | API o permiso | Condiciones | Veredicto |
|---|---|---|---|
| hobbyDB | API por acuerdo, alta desde unos 1.200 USD | Scraping vetado; sus términos no se pudieron leer (402) | No usar |
| Wallapop | No | Términos leídos: prohíben extracción automática | No usar |
| Vinted | No | robots.txt veta agentes automáticos | No usar |
| Catawiki | Sin API pública hallada | Términos no leídos (403) | Sin verificar; no usar |
| Todocoleccion | Sin API pública hallada | Términos no hallados | Sin verificar; no usar |
| WorthPoint | Nada hallado | Probablemente de pago | Sin verificar; no usar |
| PriceCharting | API de pago | Cobertura de coches de fundición sin confirmar | No usar (coste) |
| Diecarz | Competidor | Sin permiso | No usar |

### Cálculo de mínimo, mediana y máximo (método propuesto)
- **Emparejado:** por marca + referencia del fabricante cuando exista; si no, nombre + año + marca. Descartar anuncios sin coincidencia clara antes de contar.
- **Descartes:** lotes («lot», «set», «x5»), piezas sueltas o dañadas, reproducciones, «sin caja» si el modelo se valora en blister. Recortar valores atípicos (p. ej. fuera de 1,5 veces el rango intercuartílico).
- **Muestra mínima:** propongo 5 anuncios válidos; por debajo, mostrar «sin datos suficientes», no una cifra. Umbral propuesto, no verificado.
- **Moneda:** convertir a EUR con una tasa diaria de una fuente libre; guardar moneda original.
- **Etiqueta honesta:** «precio pedido en anuncios activos» (no vendido). Mostrar fecha de actualización y enlace a eBay.
- **Cadencia:** con 5.000 llamadas/día y un catálogo de decenas de miles de coches no se puede refrescar todo; actualizar bajo demanda (al abrir la ficha, con caché de 6 h) y por lotes para los más vistos. Respetar la regla de frescura del contrato.

### Datos propios (segunda fuente, sin coste ni riesgo)
Precios de cierre y anuncios del propio mercado: mismo cálculo, etiquetados «en Mini Car Collection». Al inicio habrá poca muestra; el modelo de demostración de `lib/pricing.mjs` debe seguir marcado como demostración.

## 4. Contradicciones y huecos
- Majorette: `diecarz-2026-12-09.md` dice que no hay wiki; hallé majorette-cars.fandom.com.
- Acceso real a Browse API: contradicción de eBay descrita arriba.
- Licencia de Fandom: leída solo en resultado de búsqueda; los pies de licencia de cada wiki no se vieron.

## 5. Sin verificar
- Ningún `api.php` probado (402 de WebFetch). Ningún nº de modelos.
- Licencia concreta de cada wiki; si alguna usa una licencia distinta de CC BY-SA.
- Términos de hobbyDB, Catawiki, Todocoleccion, WorthPoint.
- Plazo de aprobación de eBay y si hace falta EPN para Browse API.
- Si una mediana propia de anuncios activos está permitida por el contrato de eBay.
- La región de ebay.es (`mkrid`).
- Instrucciones sospechosas en las páginas: ninguna observada.
