# Estructura de la web y pasos de desarrollo

Fecha: 1 de diciembre de 2026. Recoge las decisiones de Miguel de ese día. Sustituye, en lo que contradiga, a
`auditoria-ux.md` y `auditoria-diseno.md`.

## 1. Idea en una frase

El sitio especializado donde el coleccionista de Hot Wheels (y de coches a escala en general) guarda su
colección, descubre todo lo que existe y encuentra compradores y vendedores serios. Primero se consiguen
usuarios —coleccionistas, compren o no— y de ellos sale el mercado.

## 2. Decisiones cerradas

| Tema | Decisión |
|---|---|
| Orden | Web completa sin pagos ni 3D → pasarela de pagos → 3D y extras → app |
| Publicación | No se publica hasta tener la fase 1 entera y validada |
| Navegación | Barra superior, no columna lateral |
| Portada | Prioridad de diseño: pulcra, moderna, con gusto por el automovilismo |
| Búsqueda | Siempre se buscan coches o usuarios, nunca anuncios sueltos |
| Ficha del coche | Estilo Cardmarket: foto, datos, precio medio y evolución, y debajo los vendedores con su foto y precio |
| Anunciar sin tener el coche en el garaje | Permitido |
| Garaje | Público o privado, lo elige el usuario |
| Precios estimados y tendencias inventadas | Fuera. La pantalla de tendencias se desarrolla pero queda oculta hasta tener datos reales |
| Fotos | Se usan las de la wiki, recortadas, asumiendo el riesgo (decisión de Miguel; ver nota legal) |
| Idiomas | Español e inglés primero; después según los mercados más fuertes (sección 6) |
| Moneda | Euros y dólares |
| 3D | Aparcado hasta la fase 3 |

Pendientes de decidir: cómo se cierra el trato sin pasarela (sección 5) y si se muestran anuncios de eBay
(sección 7).

## 3. Mapa de la web

Barra superior, siempre visible:

`Logo · Buscador (coches y usuarios) · Explorar · Mercado · Noticias · Mi garaje · Mensajes · Perfil · Idioma y moneda`

| Página | Qué muestra | Notas |
|---|---|---|
| **Portada** | Imagen principal con coche protagonista, buscador, novedades, coches con oferta, noticias, coleccionistas destacados | Es el escaparate: lo primero que se diseña |
| **Explorar** | Todos los modelos con foto. Pestañas «Coches» y «Usuarios» | Filtros en la sección 4 |
| **Modelo** | Todas las versiones de un modelo por año y color | Ya existe |
| **Ficha del coche** | Foto grande, datos, precio medio y evolución (cuando haya ventas), «lo tengo / lo quiero», y la lista de vendedores | Cada vendedor: su foto del coche, estado, precio, país, valoración |
| **Mercado** | El mismo buscador, limitado a coches que tienen vendedores | Se busca el coche; dentro están sus ofertas |
| **Perfil de usuario** | Avatar, país, valoración, garaje (si es público), coches a la venta, valoraciones recibidas | Sirve igual para vendedor y coleccionista |
| **Mi garaje** | Vitrina, series, lista de deseos y, cuando haya datos, valor de la colección | Ya existe |
| **Mensajes** | Conversaciones con otros usuarios, ligadas a un coche | Nuevo |
| **Mis tratos** | Lo que vendo y lo que compro, con su estado | Sustituye a «Ventas» |
| **Noticias** | Lanzamientos y novedades | Nuevo |
| **Tendencias** | Precios y evolución | Desarrollada, oculta hasta tener datos |
| **Ajustes** | Privacidad del garaje, idioma, moneda, avisos | Nuevo |
| **Legales** | Aviso legal, privacidad, condiciones, créditos de imágenes | Nuevo |

## 4. Buscador y filtros

Un solo buscador con dos pestañas: **Coches** y **Usuarios**.

Filtros de coches:

- Clase: coche 1:64, monster truck, otros productos (hecho)
- Marca del coche real: Porsche, Nissan, Ford… (hoy solo por texto; hay que extraer el campo)
- Tipo: Treasure Hunt, Super Treasure Hunt, Premium, Red Line Club, Redline, básico (hecho)
- Serie y año o década (hecho)
- Color
- País de fabricación
- Tipo de vehículo: deportivo, clásico, camión, fantasía… (hay que deducirlo)
- «Con vendedores», y rango de precio pedido
- Mi relación con el coche: lo tengo, me falta, lo deseo
- Solo con foto (hecho)

Filtros de usuarios: nombre, país, «vende», «garaje público», valoración mínima.

## 5. El trato sin pasarela de pago

«Cerrarlo fuera» sin más tiene dos problemas: la web no se entera de si hubo venta (ni valoraciones fiables ni
datos de precio) y el usuario no percibe valor. Propuesta: **trato guiado dentro de la web, con el dinero
fuera**.

1. El comprador pulsa «Lo quiero» en la oferta de un vendedor y se abre una conversación ligada a ese coche.
2. El vendedor acepta: el coche queda reservado y el anuncio marcado.
3. Acuerdan pago y envío por el medio que quieran (PayPal, Bizum, transferencia). La web no toca el dinero.
4. Cada parte marca su paso: pagado → enviado → recibido.
5. Con «recibido» se desbloquea la valoración mutua y el coche pasa al garaje del comprador.

Qué se gana: valoraciones ligadas a tratos reales, precio de venta declarado (el dato que alimentará
tendencias y el valor de la colección) y un historial por usuario. Qué no da: protección del dinero; eso llega
con la pasarela.

## 6. Idiomas

Español e inglés desde el inicio. Después, por este orden:

| Orden | Idioma | Por qué | Solidez del dato |
|---|---|---|---|
| 1 | Portugués (Brasil) | Hot Wheels fue el juguete más vendido de Brasil en 2025 (Circana) y Mattel lo cita entre sus mayores mercados | Alta |
| 2 | Alemán | Mayor mercado europeo de diecast según el único informe con cuota por país (29,8 %); cubre Austria y Suiza | Media |
| 3 | Francés | Mercado de tamaño parecido al alemán para Mattel; añade Bélgica, Suiza y Quebec | Media-baja |
| 4 | Japonés | Comunidad coleccionista con convención oficial propia; traducción más cara y el inglés no la sustituye | Media |
| 5 | Indonesio | Mattel invierte ahora en eventos de coleccionista allí; Asia-Pacífico es la región que más crece | Media |
| 6 | Italiano | Es el candidato con menos evidencia | Baja |

Contexto: el 57 % de las ventas de Hot Wheels en 2025 fue fuera de Norteamérica (989 de 1.750 millones de
dólares). México figura entre los cinco mayores mercados de Mattel y ya queda cubierto con el español; Reino
Unido, Malasia, Filipinas e India se atienden en inglés.

Límites: Mattel no publica ventas de Hot Wheels por país, así que el orden entre alemán, francés, japonés e
italiano es en buena parte inferencia. No se consiguieron cifras de tamaño de comunidades ni de volumen de
anuncios por país. Fuentes: informe anual de Mattel 2025 (copia en last10k.com), premios Circana de enero de
2026, prensa económica de Brasil y México, e informes comerciales de mercado.

## 7. Anuncios de eBay

Hay tres usos posibles de eBay y cada uno tiene una respuesta distinta.

| Uso | ¿Viable? | Condiciones |
|---|---|---|
| Enlace de afiliado «Buscar este coche en eBay» en cada ficha | Sí | Alta en eBay Partner Network (admite particulares); aviso de afiliación junto al enlace, no solo en el pie |
| Anuncios de eBay incrustados con foto y precio | Incierto | Requiere que eBay apruebe el acceso a su API; bloque separado de los anuncios propios; datos de menos de 6 horas; sin almacenarlos |
| Precio medio o evolución con datos de eBay | No | La API de ventas cerradas se retiró en febrero de 2025; la licencia prohíbe calcular precios medios sin permiso escrito, y las condiciones prohíben el scraping |

Datos del programa de afiliados: comisión del 3 % en juguetes y coleccionables, atribución de 24 horas desde el
clic, pago mínimo de 10 dólares. La tarifa sale de un documento de 2020 y hay que confirmarla al darse de alta.

Riesgo principal para la opción incrustada: la licencia de la API prohíbe usar su contenido para construir o
reforzar un servicio que compita con eBay, y esta web es un mercado con anuncios propios. Si se pide el acceso,
hay que describir el proyecto abiertamente.

Recomendación: enlace de afiliado desde el primer día, colocado debajo de los vendedores propios y solo
destacado cuando no haya ninguno. Pedir el acceso a la API en paralelo, sin contar con él. El precio medio se
construye con los tratos de la propia web (sección 5).

No verificado: que eBay.es participe en el programa, los requisitos fiscales para un particular español, y si
exigen que la web esté ya publicada.

## 8. Pasos de desarrollo

### Estado a 1 de diciembre de 2026

- **Fase 0**: hecho quitar precios estimados, tendencias inventadas y compra simulada (ahora solo se muestran
  vendedores, precio más bajo y ventas registradas); hecho el repositorio; hecho el campo de marca real
  (reconocida en unas 24.700 entradas); hechos los textos traducibles. Pendiente: tipo de vehículo.
- **Paso 1.1**: hecho. Nombre «Mini Car Collection» (decisión de Miguel del 2026-12-09, antes «Paddock»; se cambia en
  `lib/site.ts`), tipografía, barra superior, pie y portada nueva con coche del día.
- **Paso 1.2**: hechos los filtros de marca, color (doce familias a partir del color en inglés del catálogo),
  país de fabricación, «con vendedores» y «los que tengo / me faltan / en mi lista de deseos». En la vista por
  modelo, la foto es de una versión que cumple el filtro. Pendiente: tipo de vehículo (deportivo, pickup,
  furgoneta, moto…), que el catálogo no trae y hay que deducir.
- **Paso 1.3**: hecho. Ficha del coche con su mercado arriba (precio más bajo, vendedores, precio medio de
  ventas) y la lista de vendedores debajo, cada uno con su foto real, estado, formato, descripción y precio.
  El anuncio admite una foto del artículo, sin recortar. Pendiente dentro de este paso: varias fotos por
  anuncio y la valoración del vendedor, que depende del paso 1.6.
- La portada rota entre once deportivos elegidos a mano (`lib/site.ts`).
- **Paso 1.4**: hecho. Perfil en `/u/usuario` siempre visible (reputación, ventas, compras, lo que vende,
  valoraciones, ubicación y texto «sobre mí»); la colección solo si el garaje es público. Buscador de
  coleccionistas en `/usuarios` (nombre o ciudad; con coches a la venta; con garaje público) y pestañas
  Coches | Coleccionistas en la búsqueda. Pendiente: foto de avatar y país como campo propio.
- **Paso 1.5**: hecho. Cada trato tiene su conversación; aviso de mensajes sin leer en la barra superior
  («Tratos»). No hay mensajes sueltos fuera de un anuncio.
- **Paso 1.6**: hecho. «Lo quiero» abre el trato: interesado → reservado → pagado → enviado → recibido, cada
  paso lo marca quien corresponde; se puede rechazar o cancelar. Al recibirlo, el anuncio queda vendido con
  su precio, el coche pasa al garaje del comprador y los dos se valoran (1–5 estrellas y comentario). La
  nota del vendedor ya sale en la ficha del coche, el anuncio y el perfil. Probado de punta a punta entre
  dos cuentas demo. Pendiente: denunciar un trato, plazo para valorar y aviso por correo (paso 1.7).
- **Paso 1.8**: hecha la página `/novedades` (en la barra superior): modelos que debutan en el año, Super
  Treasure Hunts, Red Line Club y exclusivos, todas las series del año con lo que ya tiene el usuario, y
  selector de año con los anunciados del siguiente. Sale del catálogo: no hay fecha exacta de salida (solo el
  año) ni noticias escritas por nosotros.
- **Paso 1.10**: hecho para español e inglés y para euros y dólares. Los textos se escriben en español en el
  código y esa frase es la clave (`t('Mis tratos')`); el inglés está en `lib/i18n/en/` (unas 640 frases).
  Añadir un idioma es añadir otro diccionario. El idioma sale de lo que elija el usuario (selector en la
  cabecera y el pie) o, si no ha elegido, del navegador: español si lo tiene, inglés para el resto. Los
  precios se guardan siempre en euros; en dólares se muestran convertidos con el cambio diario del BCE y
  marcados con «≈». Pendiente antes de publicar: una dirección por idioma (`/en/...`) para que los
  buscadores indexen las dos versiones; revisión del inglés por un nativo; no se traduce lo que escriben
  los usuarios (descripciones, mensajes, comentarios).
- **Paso 1.12**: hecho, a falta de los datos del titular (sin revisión de abogado: decisión del 2026-12-09).
  - Textos legales en español e inglés (`/legal/aviso-legal`, `terminos`, `privacidad`, `cookies`), escritos
    en `lib/legal.ts`. Los datos del titular se rellenan en `LEGAL`, en ese mismo archivo; mientras falten,
    cada página avisa de que es un borrador. Solo hay cookies técnicas, así que no hace falta aviso de cookies.
  - Registro: casilla obligatoria de mayoría de edad (18) y aceptación de condiciones, con fecha guardada.
  - Denuncias: enlace «Denunciar» en anuncios, perfiles y tratos (los dos primeros, también sin cuenta).
    Panel en `/admin/denuncias` para desestimar, retirar el anuncio o suspender la cuenta, siempre con
    motivo, que ve el afectado. Moderan los usuarios de la variable `ADMIN_USERS` (en local, `demo`).
  - Mi cuenta (`/cuenta`): idioma y moneda, descarga de los datos propios en JSON y borrado de la cuenta.
  - Pendiente: aviso al denunciante de la decisión (no hay correo), plazo de conservación automático de las
    denuncias, y nombre del proveedor de alojamiento en la política de privacidad.
- **Paso 1.11**: hecho el enlace «Buscar este coche en eBay» en la ficha (`lib/ebay.ts`): destacado cuando
  nadie lo vende aquí y discreto bajo los vendedores propios cuando los hay. Lleva a ebay.es en español y a
  ebay.com en inglés. Hoy es un enlace normal; pasa a ser de afiliado, con su aviso al lado, al poner el
  número de campaña en la variable `EBAY_CAMPAIGN_ID`. Pendiente: darse de alta en eBay Partner Network y
  confirmar con su generador de enlaces el identificador de rotación de ebay.es. No se muestran anuncios
  ni precios de eBay.
- **Paso 1.7**: hecho. El correo es opcional, se añade en «Mi cuenta» y hay que confirmarlo con un enlace.
  Avisos: se pone a la venta un coche de tu lista de deseos, y novedades en un trato (un solo correo hasta
  que abras la conversación). Cada correo trae un enlace de baja que funciona sin entrar en la cuenta, y los
  textos van en el idioma del usuario. El envío es por SMTP (`SMTP_URL`, `MAIL_FROM`, `SITE_URL`); sin
  configurar, los correos se guardan en `data/outbox/` y no salen. Pendiente: contratar el proveedor de
  correo, recuperar la contraseña por correo y avisar al denunciante de la decisión de moderación.
- **Paso 1.13**: hecha la revisión general (1 de diciembre de 2026).
  - Compilación de producción y tipos: sin errores. Recorrido de 39 pantallas en ancho de móvil: un
    desborde (tabla de ventas), corregido; sin imágenes sin texto alternativo ni campos sin etiqueta.
  - Revisión independiente de seguridad y lógica. Corregido: una acción de compra instantánea heredada de
    la demo que seguía activa y permitía «comprar» cualquier anuncio sin el vendedor; redirecciones a otras
    webs tras entrar; anuncios retirados por moderación que seguían mostrando texto y foto; enlaces de los
    correos falseables; moderadores identificados por nombre (ahora por número, `ADMIN_USER_IDS`); una fila
    de garaje ajena que podía borrarse al cerrar un trato; tratos atascados tras una suspensión; mensajes en
    tratos cerrados; límites de uso en acceso, registro, anuncios, tratos, mensajes, denuncias y correos;
    caducidad de sesiones y cookie segura; cabeceras de seguridad; páginas de trabajo fuera de producción;
    confirmación del correo con botón y caducidad.
  - Queda sin resolver, para antes de publicar (1.14): un trato pagado o enviado en el que la otra parte no
    responde solo lo puede cerrar un moderador tras una denuncia (no hay plazo automático); la base de datos
    y las fotos viven en un único servidor con disco (no vale un alojamiento sin disco persistente) y sin
    copias de seguridad; no usar nunca los datos de ejemplo en producción (cuentas con contraseña conocida);
    definir `SITE_URL`, `ADMIN_USER_IDS` y el correo; datos del titular; una dirección por idioma;
    recuperar la contraseña; tipo de vehículo; varias fotos por anuncio.
- **Ideas tomadas de Hot Wheels Showcase** (1 de diciembre de 2026), hechas las tres primeras:
  - Listas propias (`/listas`, `/lista/N`): se crean desde la ficha con «Guardar en una lista» o desde la
    página de listas; privadas salvo que se hagan públicas, y entonces salen en el perfil. Hasta 50 listas
    de 500 coches.
  - Seguir a coleccionistas: botón «Seguir» en el perfil, número de seguidores, y página «Siguiendo» con lo
    último que ponen a la venta. A quién sigue cada uno no es público.
  - Avisos sobre el catálogo (`/sugerir`): «falta una versión», «la foto no es de este coche», «un dato
    está mal» o «falta un coche», desde la ficha y desde una búsqueda sin resultados. Los revisa un
    moderador en `/admin/sugerencias`; corregir el dato sigue siendo manual.
  - Pendientes de esa lista: compartir un coche, perfil con código QR, insignias, páginas de diseñador,
    comparar garajes, multipacks y aviso por correo cuando publica alguien a quien sigues.
- Sin empezar: 1.9 (tendencias, oculta) y 1.14 (publicación).

### Fase 0 — Limpieza y base

- Quitar precios estimados, tendencias inventadas y la compra simulada.
- Poner el código en un repositorio con copias.
- Preparar textos traducibles (hoy están escritos en español dentro de cada pantalla).
- Añadir a cada coche los campos nuevos: marca real, tipo de vehículo.

### Fase 1 — Web completa, sin pagos ni 3D

| Paso | Qué se construye | Depende de |
|---|---|---|
| 1.1 | **Identidad y portada**: nombre, logo, barra superior, diseño de la primera página | — |
| 1.2 | **Buscador** con todos los filtros y la pestaña de usuarios | Fase 0 (campos nuevos) |
| 1.3 | **Ficha del coche estilo Cardmarket**, con lista de vendedores y fotos propias en la oferta | — |
| 1.4 | **Perfiles** públicos, avatar, país y búsqueda de usuarios | — |
| 1.5 | **Mensajes** entre usuarios | 1.4 |
| 1.6 | **Trato guiado** y **valoraciones** | 1.5 |
| 1.7 | **Avisos** de coche deseado y de mensajes (correo) | 1.5 |
| 1.8 | **Noticias y lanzamientos** | — |
| 1.9 | **Tendencias** y valor de la colección con precios de tratos reales (oculto hasta tener datos) | 1.6 |
| 1.10 | **Idiomas y moneda** | Fase 0 (textos traducibles) |
| 1.11 | **Anuncios de eBay** en la ficha, si resulta viable | 1.3 |
| 1.12 | **Moderación y legales**: denuncia, borrado de cuenta, edad mínima, páginas legales | 1.4 |
| 1.13 | **Revisión completa** en móvil y escritorio, y validación | Todo lo anterior |
| 1.14 | **Publicación**: dominio, alojamiento, base de datos con copias | 1.13 y titular legal |

### Fase 2 — Pasarela de pago

Titular con alta fiscal, pasarela con pago retenido, protección al comprador y disputas, comisión por venta,
membresías de vendedor, información fiscal de vendedores.

### Fase 3 — Extras

Ideas para el futuro, sin fecha:

- **Modelos 3D** de los coches (prueba hecha con Idol; pendiente de acceso a DINOv3). El piloto sigue en el
  código, apagado.
- **Reconocimiento por foto**: identificar un coche con la cámara para añadirlo al garaje (lo que la app
  Hot Wheels Showcase llama «Lens» y cobra aparte). Decidido el 1 de diciembre de 2026 dejarlo como idea.
- App móvil, escáner de código de barras del blíster, suscripción premium.

Ideas tomadas de Hot Wheels Showcase que sí se pueden hacer antes: hechas las listas propias, seguir a
coleccionistas y avisar de datos o variantes que faltan. Pendientes de decidir: compartir un coche, perfil
con código QR, insignias, páginas de diseñador, comparar garajes y tratar los multipacks como packs.

## 9. Nota legal sobre las fotos

Miguel ha decidido usar las fotos de la wiki recortadas, apoyándose en el «fair use». Queda anotado que el
fair use es una doctrina de Estados Unidos; en España y la UE no existe como tal, sino una lista cerrada de
excepciones, y que los autores de las fotos son quienes las subieron a la wiki. El riesgo práctico es un
requerimiento de retirada. Mitigación barata que sí se va a aplicar: atribución visible, prioridad a la foto
del usuario cuando exista, y retirada rápida si alguien reclama.
