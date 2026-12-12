# Fotos de coche en blíster y sueltas: de dónde sacarlas

Investigación del 2026-12-12 (fecha de consulta de todas las fuentes, salvo que se diga otra). Pregunta: la foto principal de cada ficha debe ser el coche dentro de su blíster o cartón y la segunda el coche fuera, en una web pública con anuncios de compraventa. No es asesoría legal.

## 0. Limitaciones de esta investigación

- Las páginas de Fandom (`*.fandom.com`, incluida `community.fandom.com` y `fandom.com/licensing`) devolvieron **HTTP 402** a la herramienta de lectura. No se intentó saltar el bloqueo (`investigacion.md`). Todo lo que se dice de Fandom viene de resultados de búsqueda o de lo ya documentado en el proyecto, y va marcado «sin comprobar» cuando no se vio en la página.
- Tampoco se pudieron leer: condiciones de eBay Developers por la URL `/join/` (403; sí la de `/develop/get-started/`), Catawiki (403), Todocolección (404), hobbyDB (402), Wallapop (404), Mattel (404), Takara Tomy (404), tomica.com (el dominio está en venta, no es la web oficial).
- No se descargó ninguna imagen ni se contactó con nadie.

## 1. Tabla de fuentes

| # | Fuente (URL) | Marcas | Blíster / suelta / ambas y cuántas | Licencia de las imágenes (enlace, consulta) | ¿Enlace en caliente o alojar? | API / volcado | Cómo distinguir blíster de suelta |
|---|---|---|---|---|---|---|---|
| 1 | Hot Wheels Wiki https://hotwheels.fandom.com | Hot Wheels | Ambas. En las listas por año/serie hay columnas «Photo Loose» y «Photo Carded» (visto solo en el extracto de búsqueda de https://hotwheels.fandom.com/wiki/List_of_2024_Hot_Wheels_(by_Series)). Cantidad: sin comprobar | Texto CC BY-SA. Las imágenes **no** heredan la licencia: según la ayuda de Fandom, subir una imagen no implica CC BY-SA (https://community.fandom.com/wiki/Help:Licensing, solo por extracto de búsqueda, 2026-12-12). Cada archivo lleva su plantilla (puede ser «fair use», que no sirve fuera de Fandom). Sin comprobar por archivo | El proyecto hoy enlaza (hoja de ruta §9). Alojar: no permitido salvo licencia libre por archivo | API MediaWiki `/api.php` pública; muro anti-bots para descarga en lote (`investigacion.md`). Volcado XML de Fandom: sin comprobar | Columna de la tabla («Photo Carded»); nombre de archivo y categoría «Carded»: sin comprobar (no apareció ninguna categoría con ese nombre en la búsqueda) |
| 2 | Otros wikis de Fandom (el proyecto importa 8: ver `data/catalog/REPORT.md` y `trabajo/marcas/entrega.md`); Tomica: https://tomica.fandom.com | Matchbox, M2, Maisto, Tomica, etc. | Sin comprobar. En Tomica la búsqueda no mostró fotos en blíster | Igual que el punto 1: texto CC BY-SA, imágenes por archivo, sin comprobar | Igual | Igual (MediaWiki) | Sin comprobar. No se localizó un wiki de Fandom de Matchbox ni de Majorette en la búsqueda |
| 3 | Wikimedia Commons https://commons.wikimedia.org (Category:Hot_Wheels) | Hot Wheels (poca cosa), Matchbox (la categoría `Category:Matchbox_vehicles` dio 404) | Muy pocas. Categoría Hot Wheels: 15 archivos directos y 49 en subcategorías. Posibles blísters: «Hot Wheels 2018 - Then+Now - Blue '55 Corvette (FKB19) - Rear of packaging.jpg» (reverso) y «Duckwall-ALCO crossed off price tag on Hot Wheels card 2026-03-27.jpg» (sin confirmar que sea un blíster) | Solo licencias libres (CC BY, CC BY-SA, CC0, dominio público), sin NC ni ND; no admite fair use (https://commons.wikimedia.org/wiki/Commons:Licensing). Ojo: la misma página dice que las fotos de juguetes con copyright son obras derivadas y «must be deleted» si no están autorizadas, salvo la excepción de «useful articles» de EE. UU. Un coche de juguete y su cartón (arte gráfico) están en zona gris | Se puede alojar cumpliendo atribución y licencia de cada archivo; enlazar también | API MediaWiki con `prop=imageinfo&iiprop=url|extmetadata` devuelve URL y licencia (https://www.mediawiki.org/wiki/API:Imageinfo). Volcados: sin comprobar | Solo por título o descripción; no hay convención |
| 4 | hwcollectorsnews https://www.hwcollectorsnews.com | Hot Wheels | Catálogo digital con miniaturas de producto; si son de blíster, sin comprobar | Sin aviso de imágenes en la portada; remite a un PDF de «Terms and Conditions of Website Use» que no se leyó. Sin comprobar | Sin comprobar. Alojar: necesita permiso | Sin comprobar | Sin comprobar |
| 5 | South Texas Diecast https://www.southtexasdiecast.com | Hot Wheels (y alguna mención de Johnny Lightning) | Club y base de datos; hay fotos de cajas y menciones de «in package». Cantidad y proporción: sin comprobar | «Copyright © 1996-2026»; «not affiliated with Mattel»; sin política específica de imágenes. Tratar como todos los derechos reservados | Necesita permiso | Sin comprobar | Sin comprobar |
| 6 | Lamley Group https://www.lamleygroup.com | Hot Wheels, Matchbox, Mini GT, Kaido House, Tomica Limited Vintage (vía socio) | Es tienda y medio; fotos de producto y de novedades. Si en blíster, sin comprobar | Condiciones y copyright no encontrados en la portada. Sin comprobar | Necesita permiso | Sin comprobar | Sin comprobar |
| 7 | T-Hunted, 164custom, orangetrackdiecast | — | **Sin comprobar**: no se llegó a consultar | Sin comprobar | Necesita permiso | Sin comprobar | Sin comprobar |
| 8 | hobbyDB https://www.hobbydb.com | Muchas | Base de datos con fotos de usuarios; blíster/suelta sin comprobar | Condiciones no legibles (402). Veto del proyecto: scraping prohibido (`docs/estudio-de-mercado.md` §5). Tiene política de copyright/DMCA (https://help.hobbydb.com/support/solutions/articles/36000591608-we-take-copyright-serious) | No | API: sin comprobar | Sin comprobar |
| 9 | Mattel Creations / Hot Wheels Collectors (tienda y base oficial) | Hot Wheels | Foto oficial de producto, normalmente en blíster y la pieza suelta en tienda; sin comprobar | Condiciones de uso: 404 en las dos URL probadas (creations.mattel.com/pages/terms-of-use y shop.mattel.com/en-us/terms-of-use). Sin comprobar. Presumible «todos los derechos reservados» | Necesita permiso escrito de Mattel | Sin comprobar | Sin comprobar |
| 10 | Webs de Tomica (Takara Tomy), Mini GT, Tarmac Works, Greenlight, M2 | — | **Sin comprobar**: tomica.com no es la web oficial (dominio en venta); el resto no se consultó | Sin comprobar. Presumible copyright del fabricante | Necesita permiso | Sin comprobar | Sin comprobar |
| 11 | eBay (anuncios) vía Browse API https://developer.ebay.com/develop/get-started/api-license-agreement | Todas | Ambas, mezcladas y sin orden fijo; miles. La API devuelve `image.imageUrl` (principal) y `additionalImages` (https://www.developer.ebay.com/api-docs/buy/browse/resources/item/methods/getItems, vía búsqueda) | Las imágenes son «eBay Content» y el copyright es de cada vendedor. Licencia de la API (consultada 2026-12-12): se puede mostrar el contenido «to promote eBay and enable Your Users to search and browse listings» (§8.1(b)); se borra si deja de ser público; **no puede mezclarse con contenido que no sea de eBay** (§8.1(b)(2)); copias intermedias solo las necesarias y se borran (§3.1(b)); contenido actualizado (anuncios de menos de 6 h, §8.1(c)); no usar el contenido para competir con eBay (§9.3) | Solo en caliente, en anuncios eBay que lleven al anuncio (con `itemAffiliateWebUrl`). No como foto principal de una ficha propia: choca con §8.1(b)(2) y §9.3. **Sin comprobar** el texto de «co-mingled» en su contexto completo ni si hay excepciones | API REST Browse; acceso con claves de desarrollador (no se hizo alta) | Ninguna: depende del título/texto del vendedor. No fiable |
| 12 | Wallapop, Todocolección, Catawiki | — | Fotos de vendedores particulares, mezcladas | **No comprobado**: ninguna de las tres páginas de condiciones se pudo leer (404/403). `investigacion.md` veta el scraping de Wallapop | Alojar o enlazar: no sin permiso del vendedor y de la plataforma | Wallapop y Todocolección: sin API pública conocida (sin comprobar) | Ninguna |
| 13 | Fotos propias o de usuarios de la web | Todas | Las que se hagan | Licencia que dé el usuario al subir (texto en las condiciones de la web) | Aloja la web | n/a | Campo «tipo de foto» al subir (ver recomendación) |

## 2. Hallazgos que contradicen o matizan lo que se creía

1. **La licencia CC BY-SA de Fandom cubre el texto, no las fotos.** El proyecto ya lo anota en `docs/hoja-de-ruta.md` §9 (fair use, riesgo de retirada). Aquí se confirma en la ayuda de Fandom, por extracto de búsqueda: «While text contributions automatically fall under the CC-BY-SA, image and video files do not.» Un archivo con plantilla «fair use» no se puede reutilizar fuera de Fandom por decisión del wiki. Cada foto de blíster (casi siempre un cartón con arte de Mattel) tiene, además, un titular de copyright distinto del que la subió.
2. **Commons es libre pero casi no tiene blísters**, y su propia política sobre fotos de juguetes con copyright es restrictiva. No sirve como fuente principal.
3. **eBay Browse API**: dos fuentes internas del propio acuerdo (§8.1(b)(2) y §9.3) impiden usarla como surtidor de la foto principal de una ficha de catálogo en una web que compite en compraventa. Puede mostrar anuncios de eBay como anuncios de eBay. Esto es coherente con el veto de `investigacion.md` y con `docs/hoja-de-ruta.md` §7.
4. **Fotos oficiales de fabricante**: no se pudo leer ninguna condición (ver §0). Mientras no se lean, la posición prudente es copyright del fabricante, sin licencia para terceros. En la práctica los coleccionistas y las tiendas suelen usarlas con la tolerancia del fabricante (sin comprobar, es práctica, no derecho), y el riesgo es un requerimiento de retirada, más una posible reclamación por marca. Lo que se suele hacer de forma defendible: pedir permiso o acuerdo de afiliado/distribuidor, y mientras tanto no usarlas como pieza central.

## 3. Cómo distinguir blíster de suelta (síntesis)

- Hot Wheels Wiki: columnas «Photo Loose» y «Photo Carded» en tablas por serie (visto en extracto; sin comprobar en la página).
- Super Mario Wiki (ejemplo de convención): sufijo «Carded» en el nombre del archivo (`HW MJ DK Carded 2011.jpg`) y categoría «Hot Wheels images» (https://www.mariowiki.com/Category:Hot_Wheels_images). Solo ilustra una convención; no es fuente para el catálogo.
- Commons: solo por título.
- eBay y marketplaces: no hay forma fiable.
- Solución propia fiable: pedirlo al usuario al subir («en blíster» / «suelto») y guardarlo como campo; así el orden principal/segunda foto se controla.

## 4. Recomendación ordenada

**Se puede usar ya**
1. **Fotos subidas por los propios usuarios** de Mini Car Collection, con un campo «en blíster / suelto», licencia de uso en las condiciones y retirada rápida. Es la única fuente que da el par blíster+suelto con licencia clara. Ya está en la mitigación de la hoja de ruta §9 («prioridad a la foto del usuario»).
2. **Fotos propias de Miguel y Nacho** del stock que vayan comprando.
3. **Enlace en caliente a la Hot Wheels Wiki y a los demás wikis ya importados** como relleno, con atribución, como hoy, con el riesgo asumido por Miguel en §9 (fair use no vale en la UE). Para la foto en blíster, localizar antes cuántas hay (sin comprobar) y no prometer cobertura.
4. **Commons**, con licencia comprobada por archivo vía `extmetadata`, solo para lo poco que haya.

**Necesitan permiso (a quién pedirlo)**
5. **Mattel** (Hot Wheels y Matchbox): vía Mattel Creations / Hot Wheels Collectors o su departamento de licencias; sin comprobar el contacto concreto. Es lo que daría cobertura real para Hot Wheels y Matchbox.
6. **Resto de fabricantes** (Takara Tomy, Mini GT, Tarmac Works, Greenlight, M2, Majorette, Bburago, Maisto): su departamento de prensa o distribución; sin comprobar contactos. Los distribuidores oficiales de Mini GT, Tarmac y similares suelen tener fotos de prensa para tiendas; sin comprobar.
7. **Medios y bases de coleccionistas** (hwcollectorsnews, South Texas Diecast, Lamley, T-Hunted, 164custom, orangetrack): pedir permiso al titular del sitio, o permiso del fotógrafo individual.
8. **eBay**: solo para mostrar anuncios de eBay como tales. Si se quiere otra cosa, la licencia exige permiso escrito (§8.1(d), §8.5(c) en sus cláusulas); el proyecto ya tiene un borrador de correo a eBay (`trabajo/precios/correo-ebay-borrador.md`).

**No usar**
9. Fotos de Wallapop, Todocolección, Catawiki y hobbyDB (scraping vetado o condiciones no leídas, y copyright del vendedor).
10. Foto de eBay como foto principal de ficha.
11. Descarga en lote de Fandom (muro anti-bots, `investigacion.md`).
12. Fotos de Fandom con plantilla «fair use» alojadas en nuestros servidores.

## 5. Siguiente paso sugerido

Medir, sin descargar nada, qué proporción de fichas importadas tienen foto en blíster en las tablas de la Hot Wheels Wiki (parseo del wikitexto por API, solo lectura y con el aviso de límites de uso), y decidir con ese dato si basta con un orden «blíster si hay, si no suelta» o si hace falta el campo del usuario. Para ello conviene que Miguel pueda leer las condiciones de Fandom (la herramienta recibe 402) y las de Mattel, que no se pudieron comprobar.
