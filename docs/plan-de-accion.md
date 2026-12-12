# Plan de acción

Plan de trabajo desde el 3 de diciembre de 2026. Sustituye al orden «web → pagos → 3D → app» de
`hoja-de-ruta.md` (sección 8): por decisión del 2–3 de diciembre, el 3D, el reconocimiento por foto y la app
móvil dejan de ser «ideas para el futuro» y entran en el plan. La hoja de ruta sigue valiendo para todo lo
demás (estructura de la web, decisiones cerradas, detalle de lo ya hecho).

Cómo se trabaja: sigo las fases en orden y, dentro de cada una, las tareas en orden. Cada tarea tiene un
criterio de «hecho» que se puede comprobar. Lo que solo puede hacer el titular (cuentas, licencias, pagos,
datos legales) está reunido en la sección 6: no bloquea el resto, se salta y se sigue con lo siguiente.
El avance se anota en la sección 7.

## 0. Plan vigente hasta el lanzamiento (7 de diciembre)

Encargo de Miguel del 7/12: cerrar el primer diseño ya, montar la infraestructura de web y app móvil, después las funciones (cobros, escaneo por foto…) y, con todo listo, el marketing. Va por delante de las fases A–E, que quedan como detalle de cada tarea. Sustituye al sprint del 6/12 (S1–S6 hechas; su objetivo de publicar esta semana pasa a ser una beta cerrada).

| Fase | Fechas | Termina cuando |
|---|---|---|
| 1. Primer diseño | lun 7 dic | Miguel y Nacho dan el OK a las 8 pantallas, en móvil y escritorio |
| 2. Infraestructura web y app | 8–13 dic | La web funciona en un servidor real y la app se abre en un Android y un iPhone |
| 3. Funciones y beta cerrada | 14 dic – 10 ene | 20–30 coleccionistas la usan; cobros y escaneo funcionan |
| 4. Marketing y tiendas | 11–17 ene | Apps aprobadas y campaña preparada |
| **Lanzamiento** | **semana del 18 ene** | Objetivo, no promesa: depende de los trámites y de la revisión de Apple |

### Cambio del 8 de diciembre: primero la app móvil con la cámara

Encargo de Miguel: diseñar la app móvil, meter en ella el reconocimiento por foto (en la web no hace falta) y después montar la arquitectura de todo. Va por delante de las fases 2 y 3; las fechas de la tabla de arriba se corren una semana.

| Paso | Fechas | Qué | Termina cuando |
|---|---|---|---|
| 1. Diseño de la app | 8–10 dic | Prototipo que se toca en el móvil: inicio, escáner, «¿es este?», escaneo seguido de una colección, ficha, mercado, vender desde la foto, garaje, chat y bienvenida. Abajo, cinco botones con **Escanear** en el centro | Miguel y Nacho lo prueban en su teléfono y dan el OK |
| 2. Prueba de la foto | 10–12 dic | 100–200 fotos reales de sus coches contra tres modelos de IA y la lectura del código | Sale entre las 5 opciones en más del 70 % de los coches sueltos y en más del 90 % de los que van en blíster |
| 3. Arquitectura | 12–14 dic | `docs/arquitectura.md`: web, app, servidor, base de datos, fotos, IA, avisos, correo, pagos y copias; qué cuesta cada pieza y qué pasa si falla | Miguel y Nacho la aprueban |
| 4. Montaje | 15–21 dic | Servidor, correo, app en Android y iPhone con el escáner dentro | La app se abre y escanea en un Android y un iPhone |
| 5. Funciones y beta | 22 dic – 17 ene | Avisos, pagos en pruebas y 20–30 coleccionistas | Lo mismo que la fase 3 |
| 6. Marketing y tiendas | 18–24 ene | Lo mismo que la fase 4 | Apps aprobadas |
| **Lanzamiento** | **semana del 25 ene** | Objetivo, no promesa | |

### Cambio del 9 de diciembre: publicar la semana del 14

Encargo de Miguel: publicar la semana que viene. Va por delante de los pasos 3 a 6 de la tabla anterior. El jueves 17 la web se abre al público en su dominio, y las apps de Android e iPhone salen en pruebas. Las tiendas públicas y los cobros reales quedan para enero.

| Cuándo | Qué | Quién | Termina cuando |
|---|---|---|---|
| 9–10 dic | Cuentas de desarrollador de Google y Apple (T-5007) | Miguel | Las dos cuentas están verificadas |
| antes del 11 | Dominio y servidor (T-5003) y correo (T-5004) | Miguel | Hay acceso al servidor y el dominio apunta a él |
| antes del 16 | Datos del titular (T-5005; sin revisión de abogado, decisión del 9/12); cómo se cierra un trato sin pasarela (T-5008) | Miguel | Los textos legales llevan datos reales. **Sin esto no se abre al público** |
| antes del 15 | 12–20 coleccionistas con Android para la prueba de Google (T-5012) | Nacho | Lista de correos de Gmail |
| jue 10 | Arquitectura (`docs/arquitectura.md`) | gestor | Miguel y Nacho la aprueban |
| 11–13 dic | B2 configuración, B3 migraciones, B8 recuperar la contraseña, B12 pruebas, B15 errores, A11 accesibilidad, base vacía sin cuentas de ejemplo | gestor | Cada tarea cumple su «hecho cuando» |
| 11–14 dic | El escáner dentro de la app: código del cartón y, si va suelto, Haiku. Proyecto Capacitor de Android e iPhone con avisos (I4, I5, E1) | gestor | La app escanea en un Android |
| lun 14 | Montaje en el servidor, con copia de pruebas aparte, y correo real (I1–I3, B4, B16) | gestor | La web responde en su dominio con https |
| mar 15 | Android en prueba cerrada e iPhone en TestFlight | gestor | Los probadores pueden instalarla |
| mié 16 | Revisión de seguridad (B14) y recorrido completo en teléfonos reales | gestor + revisor | Sin hallazgos graves abiertos |
| **jue 17** | **La web se abre al público** (N2: con el OK de Miguel) y entran los probadores | Miguel | Web pública |
| 18–20 dic | Vigilar errores; enviar el iPhone a revisión si el escáner y los avisos están bien | gestor | — |

Quedan para enero: Google Play público (12 probadores durante 14 días), App Store público si Apple tarda o la rechaza, y cobros reales (T-5006; hasta entonces, solo en modo de pruebas). Después de eso: 3D en la ficha y en el garaje, varios coches en un mismo envío y cambios entre coleccionistas. Gasto: tiendas 124 $, dominio unos 12 € y servidor 5–10 € al mes; unos 140 € de 200 €, sin contar el abogado.

**Cómo reconoce el coche**
1. Si va en blíster, el móvil lee el código del cartón: gratis y sin enviar la foto.
2. Si va suelto, la foto va a nuestro servidor, la IA dice modelo, color, ruedas y decoración, y se busca en el catálogo. Salen 5 opciones y la persona elige.
3. Si duda, repasa un modelo mejor. Si no lo encuentra, se busca a mano.
4. Más adelante, buscador propio con las fotos confirmadas por usuarios que den permiso.

**Coste:** unos 0,40 $ por cada 1.000 fotos; con repaso, unos 2 $. Con 1.000 usuarios activos, de 8 a 39 $ al mes. Tope de Miguel: 5 céntimos; se cumple por foto y por usuario al mes. Se comparan Qwen, un modelo chino abierto que ya corre en su PC, y Claude con los 100 $ de API al mes de Claude Max, que dan para 51.000–256.000 fotos. Qwen por API costaría 0,09–0,36 $ por cada 1.000 fotos. Saldo de prepago sin recarga automática y tope diario por usuario. Detalle: `trabajo/investigacion/reconocer-por-foto-2026-12-08.md`.

**Riesgo con Apple:** puede rechazar una app que parezca la web. Por eso el escáner va dentro de la propia app y es lo principal, no un añadido.

**Límite:** a la IA solo se le manda la foto del usuario, sin datos de localización. Las fotos de la wiki no se envían ni se descargan (no habrá abogado que lo revise por ahora, así que el límite sigue).

### Cambio del 9 de diciembre (noche): responder a Diecarz

Encargo de Miguel tras ver al competidor diecarz.com (análisis en `trabajo/investigacion/diecarz-2026-12-09.md`): es un gestor de colección con comunidad y 13 marcas, sin compraventa. Se hace ya, sin mover el jueves 17:

| Qué | Termina cuando | Estado (10 dic) |
|---|---|---|
| Menú: a la izquierda Inicio, Novedades, Descubrir, Mercado; a la derecha lo del usuario (perfil, garaje, chat…) | Visto en escritorio y móvil | **Hecha**: `/catalogo` pasa a `/descubrir` (308); visto en Chrome headless a 375 y 1440 px. Sin probar en móvil real ni con lector de pantalla (`trabajo/imagen/entrega.md`) |
| Limpieza breve de la imagen en las páginas que no son la portada | Visto en día y noche; la portada no cambia | **Hecha**: 60 combinaciones (15 páginas × 2 anchos × día/noche) sin desborde; la portada no se ha tocado. Las capturas no se miraron una a una (`trabajo/imagen/entrega.md`) |
| Comunidad ligera en Novedades: publicaciones con foto, comentarios, me gusta y seguir | Pruebas en verde; revisada | **Hecha**: `comunidad.test` 13/13 y `npm test` 121/121; revisada (`revision.md`, cambios) y corregida en la ronda 2, que no ha tenido segunda pasada del revisor. Sin probar en navegador ni con fotos de cámara reales (`trabajo/comunidad/entrega.md`) |
| Todas las marcas que tiene Diecarz, por fases según haya fuente con licencia | Cada marca importada lleva su fuente y licencia | **Hecha la primera fase**: 9 marcas con catálogo (91.994 fichas en la base de producción de prueba), cada una con `FUENTE.md` y licencia CC BY-SA 3.0 comprobada; otras 8 «en construcción» con ficha de usuario, sin wiki con licencia (`trabajo/marcas/entrega.md`) |
| Precios reales de eBay y otras fuentes permitidas: mínimo, mediana y máximo | Se ve en la ficha con fecha y número de muestras; sin dato, se dice | **Hecha con datos propios; eBay construido y apagado** (`PRECIOS_EBAY_AGREGADOS`, solo en la ficha). «Sin datos suficientes» cuando faltan muestras. eBay sin probar con datos reales (faltan las claves, T-5014) (`trabajo/precios/entrega.md`, `trabajo/union/entrega.md`) |

### Cambio del 11 de diciembre: portada

Encargo de Miguel tras ver la cabecera nueva (boceto en `trabajo/portada/boceto-arco.jpg`):

| Qué | Termina cuando | Estado (11 dic) |
|---|---|---|
| Cabecera de portada: tres modelos que giran al clicarlos, con datos de la ficha; titular «La colección & el mercado de los coches a escala»; botones Mercado de valores y Comprar / Vender abajo a la derecha | Visto en escritorio y móvil, día y noche | **Hecha** y quitado el semicírculo de fondo (`trabajo/portada/entrega.md`). Sin decidir: inclinación de los cartones laterales |
| Franja de fabricantes de miniaturas (Hot Wheels, Matchbox, Tomica…) entre «Últimas ventas» y el Escaparate, logos a color en fila que se mueve sola; cada uno lleva a `/descubrir` filtrado por ese fabricante. Titular en tipografía moderna y tres subtítulos sin viñetas | Visto en escritorio y móvil; cada logo con fuente y licencia | **Hecha**: 17 fabricantes, 9 con logo de Wikimedia Commons (`public/marcas/FUENTES.md`) y 8 en texto; visto a 1280 y 390 px. Licencias de Majorette y Johnny Lightning dudosas, sin revisión legal: Miguel decide dejarlos con logo (11 dic). La primera versión (marcas de coches reales, `FilaMarcas.tsx`) queda en el repo sin uso |
| Carrito en el mercado: añadir anuncios publicados, página de carrito y paso por caja; botones Comprar y Contactar con el vendedor en cada anuncio | Flujo completo probado; pruebas en verde | **Hecha**: `/carrito` y `/carrito/caja`, un trato reservado por anuncio, sin pago (se avisa en pantalla); `npm test` 150/150 (`trabajo/carrito/entrega.md`). Sin probar el correo al vendedor ni el inglés |
| Historial de ventas por modelo con gráfico de línea o velas y fechas | Visto con un modelo con ventas y otro sin ventas | **Hecha**: `/coche/[id]/historial`; solo ventas cerradas en la web (hoy 88 de 40 modelos, todas de demostración, avisado) (`trabajo/historial/entrega.md`) |
| Portada, tanda 4: fuera la casilla «Marcas», «///» delante de «Últimas ventas», titular nuevo, pestañas Lotes / Tiendas / Particulares, Novedades sin puntos ni «Todas las novedades», «Así funciona» más grande | Los siete puntos se ven en la portada y las seis pestañas funcionan con clic y teclado | **Hecho (11 dic).** Titular en Unbounded 600, elegida por Miguel el 12 dic entre tres opciones (`trabajo/portada/capturas/titular-opcion-*.jpg`). Migración 10: `listings.is_lot` y `users.seller_type`; ejemplos de lote y tienda solo en la semilla de demo. Pendiente: `lib/legal.ts` no cubre vendedores profesionales. 158/158 |
| Mercado de valores (`/tendencias`) como Descubrir: todos los modelos del catálogo con su historial | Rejilla paginada de los 81.286 modelos, orden «Recién vendidos», bloque «Últimas ventas», cada tarjeta abre su historial | **Hecho (11 dic).** Solo ventas cerradas en la web, sin simular; un despliegue nuevo nace sin ventas. Pendiente: pasar el índice `listings_vendidas` a migración numerada |
| Buscador de series en Novedades (lupa que despliega el campo) | En `/novedades?ver=lanzamientos`, la lupa filtra las series de 2026 al escribir | **Hecho (11 dic).** 173 series; sin mayúsculas ni acentos |
| Fotos: en blíster como principal y suelta como alternativa, con base de fotos por modelo (12 dic) | La ficha muestra el blíster cuando hay una foto válida y deja ver la suelta; las tarjetas usan la principal | **Hecho (12 dic), cobertura baja.** Migración 11 (`car_photos`), `scripts/fotos-catalogo.mjs`. De 91.994 modelos, 9.991 con blíster (Hot Wheels 16 %, Tarmac 97 %, Matchbox 3 %, Tomica 0). Pendiente: más fuentes (fotos de usuarios, propias o con permiso) y la licencia por foto de Fandom, ver `docs/investigacion-fotos-blister.md` |

Con esto queda decidida la parte de eBay de T-5008. Lo que necesite cuenta o clave de Miguel va a `estado/para_miguel.csv`.

**eBay (D-5002, 10 dic):** Miguel decide no pedir permiso a eBay y usar sus datos por la API oficial. El correo no se envía y queda archivado en `_archivo/2026-12-10/correo-ebay-borrador.md`. El contrato de la API (3 sep 2025, §8.1.4 y §9.3) prohíbe sin permiso escrito mostrar estadísticas derivadas de sus datos; el riesgo lo asume Miguel y eBay puede retirar las claves. Los datos se presentan como «precio pedido en anuncios activos», con enlace a eBay, y solo en la ficha. Si retiran las claves, la web sigue con los datos propios.

### Fase 1. Diseño (lunes 7)

Qué falla hoy, visto en pantalla:
1. La portada no dice qué es la web: ni buscador ni explicación, solo un coche. El 3D del F50 sale borroso y con manchas.
2. Es larguísima: unas 10 pantallas en escritorio y 12 en móvil, con bloques que repiten lo mismo (Catálogo, Mercado, Mi garaje).
3. Parece la web de una marca de coches, no un sitio de coleccionistas: faltan el cartón, la serie, la rareza y la gente.
4. Las fotos se ven desiguales: recuadros blancos dentro de recuadros negros hasta que se quita el fondo.
5. Catálogo y mercado: letra pequeña, todo con el mismo peso; cuesta ver precio, estado y vendedor.

| Cuándo | Qué | Quién |
|---|---|---|
| Al empezar | Qué no os gusta y 2–3 webs o apps que os gusten | Miguel y Nacho |
| Mañana | Dos direcciones distintas de portada, ficha y garaje, en móvil y escritorio. Sin 3D: foto | gestor |
| Mediodía | Elegir una | Miguel y Nacho |
| Tarde | Aplicarla a las 8 pantallas: portada, catálogo, ficha, mercado, anuncio, garaje, perfil y chat | gestor |
| Noche | Una ronda de cambios y cierre. Lo que no entre va a una lista para después | todos |

Reglas: el 3D no bloquea (si llega el F40 de Nacho y pesa menos de 3 MB, se monta). Una sola sesión de Claude toca el diseño: hoy ha habido dos cambiando la portada a la vez.

### Fase 2. Infraestructura (8–13 dic)

Una sola base para todo: la app usa el mismo servidor, las mismas cuentas y las mismas pantallas que la web. La app es un proyecto Capacitor con cámara y avisos nativos; no se programa dos veces.

| # | Tarea | Depende de |
|---|---|---|
| I1 | Servidor, dominio y https, con una copia de pruebas aparte (`docs/publicar.md`) | T-5003 |
| I2 | Correo real (SPF, DKIM, DMARC) | T-5004 |
| I3 | Copias fuera del servidor, vigilante y registro de errores (B4, B15) | I1 |
| I4 | App Android: proyecto, icono, cámara, avisos, enlaces que abren la app | I1 |
| I5 | App iPhone: lo mismo; se compila en la nube porque no hay Mac | I1, T-5007 |
| I6 | Cuentas de Google (25 $) y Apple (99 $/año) | T-5007 |
| I7 | Textos legales con el titular | T-5005 |

La base sigue en SQLite con un servidor: sobra para la beta. Se pasa a PostgreSQL si hace falta más de un servidor.

**Lo que marca el calendario:** una cuenta personal nueva de Google Play exige 12 personas probando la app 14 días seguidos antes de publicarla. Apple rechaza apps que son solo la web dentro de un marco: hay que enviarla con el escaneo y los avisos ya puestos, y aun así puede rechazarla.

### Fase 3. Funciones (14 dic – 10 ene)

| Orden | Función | Estimación | Nota |
|---|---|---|---|
| 1 | Avisos en el móvil (mensajes, deseos a la venta) | 2 días | Hace falta para Apple |
| 2 | Escaneo: foto o número del cartón → coche → al garaje o a la venta | 1–2 semanas | Primero un prototipo con 200 fotos; si no acierta el 70 % entre los 5 primeros, se lee solo el número |
| 3 | Cobros con Stripe Connect: pago, comisión, devoluciones, disputas | 2–3 semanas | En pruebas sin titular; cobrar de verdad exige titular y alta fiscal (T-5005, T-5006) |
| 4 | Varias fotos por anuncio, avatar y país | 3 días | |
| 5 | Varios coches al mismo vendedor en un envío | 3–4 días | Sin esto no salen las cuentas con coches baratos |
| 6 | Cambios entre coleccionistas (te doy este por ese) | 4–5 días | |
| Después | Historial de precios, etiquetas de envío, suscripción, subastas, otras marcas, 3D | — | Según lo que pida la beta |

1 a 3 son imprescindibles para lanzar. 4 a 6 entran si hay tiempo.

### Fase 4. Marketing (11–17 ene)

Plan completo cuando el producto esté listo. Dos cosas no pueden esperar: reservar el nombre (dominio y redes) y conseguir los 12–30 coleccionistas de la beta, que son también los probadores de Google.

### Reparto y dinero
- **Miguel:** decisiones, cuentas y trámites. **Nacho:** modelo 3D del F40 y buscar a los probadores (propuesta). **Gestor:** diseño, código y pruebas.
- Gasto previsto (estimado): tiendas 124 $, dominio 10–15 €/año, servidor 5–10 €/mes. Unos 140 € de los 200 €, sin contar abogado ni gestor.

## 1. Fase A — Cerrar las demos (web y app)

Objetivo: que lo que ya existe se pueda enseñar entero, sin nada a medias, en escritorio y en móvil, en
español e inglés, en modo día y noche.

| # | Tarea | Hecho cuando |
|---|---|---|
| A1 | **Compilación de producción** con todos los cambios del 2–3 de diciembre | `next build` y los tipos pasan sin errores ni avisos nuevos |
| A2 | **Recorrido de todas las pantallas** (las 39 de la revisión 1.13 más las nuevas) en escritorio y móvil, día y noche | Ninguna pantalla con desbordes, textos cortados, colores ilegibles o tipografía antigua |
| A3 | **Tipografía** (Instrument Sans) repasada en fichas, anuncio, chat, cuenta, formularios, tablas y correos | Tamaños y pesos coherentes; no queda ninguna regla de la fuente anterior |
| A4 | **Inglés completo**: frases nuevas (buscador, filtros, chat, barra inferior, expositor) | Ninguna frase en español con la web en inglés |
| A5 | **Filtros del mercado** en móvil, con el mismo desplegable compacto que el catálogo | El mercado en móvil enseña anuncios sin tener que bajar |
| A6 | **Limpieza**: CSS y componentes del diseño anterior que ya no se usan; guiones temporales | Nada sin uso en `globals.css` ni en `components/` |
| A7 | **App instalable** probada en la versión de producción: icono, pantalla completa, aviso sin conexión, atajos | Lighthouse (o equivalente) la da por instalable; la pantalla sin conexión aparece al cortar la red |
| A8 | **Barra inferior**: comportamiento con teclado abierto, en el chat y con formularios largos | No tapa botones de enviar ni campos |
| A9 | **Expositor 3D de portada** estable: carga diferida, peso por coche por debajo de 3 MB, foto mientras carga, móvil | La portada no baja de rendimiento en un móvil medio; sin modelo, se ve la foto |
| A10 | **Datos de demostración** coherentes: anuncios, tratos, valoraciones y garajes de ejemplo creíbles | Un recorrido de comprador y otro de vendedor de punta a punta sin datos raros |
| A11 | **Accesibilidad básica**: foco visible, orden de tabulación, contraste en día y noche, textos alternativos | Recorrido solo con teclado posible en las pantallas principales |
| A12 | **Guion de demostración**: recorrido de 5 minutos para enseñar la web y la app | Documento corto en `docs/` con los pasos y las cuentas de ejemplo |

## 2. Fase B — Arquitectura y funcionamiento

Objetivo: pasar de «funciona en mi equipo» a un servicio que aguanta usuarios reales. Corresponde a los
pendientes de 1.13 y al paso 1.14 de la hoja de ruta.

| # | Tarea | Hecho cuando |
|---|---|---|
| B1 | **Documento de arquitectura**: piezas (web, base de datos, ficheros, correo, generador 3D, reconocimiento), cómo se hablan y dónde vive cada dato | `docs/arquitectura.md` con un esquema y las decisiones razonadas |
| B2 | **Configuración por entorno**: todas las variables (`SITE_URL`, `ADMIN_USER_IDS`, correo, 3D…) en un único sitio validado al arrancar | La web se niega a arrancar en producción si falta una variable obligatoria |
| B3 | **Base de datos**: migraciones numeradas en vez de cambios a mano; índices revisados con las consultas más pesadas | Una base vacía se crea sola hasta la última versión; búsqueda del catálogo < 150 ms |
| B4 | **Copias de seguridad** de la base y de las fotos, con restauración probada | Guion de copia diaria y una restauración hecha de verdad |
| B5 | **Ficheros de usuarios** (fotos de anuncios, avatares, modelos 3D) tras una capa única de almacenamiento | Cambiar de disco local a almacenamiento externo es cambiar una variable |
| B6 | **Varias fotos por anuncio** (hasta 6), con orden y foto principal | Se suben, se reordenan y se ven en el anuncio y en la ficha |
| B7 | **Avatar y país** en el perfil | Se ven en perfil, chat y listados de vendedores |
| B8 | **Recuperar la contraseña** por correo | Flujo completo con enlace de un solo uso y caducidad |
| B9 | **Tratos**: plazo automático cuando una parte no responde; denunciar un trato; plazo para valorar | Ningún trato puede quedarse atascado sin intervención manual |
| B10 | **Tipo de vehículo** deducido del catálogo (deportivo, pickup, furgoneta, moto…) y filtro | Filtro en el catálogo con > 90 % de coches clasificados |
| B11 | **Una dirección por idioma** (`/en/...`), `hreflang`, mapa del sitio y datos estructurados de producto | Las dos versiones son indexables por separado |
| B12 | **Pruebas automáticas** de lo crítico: registro, anuncio, trato completo, valoración, borrado de cuenta | Se ejecutan con una orden y pasan |
| B13 | **Rendimiento**: peso de la portada, imágenes, caché de páginas públicas | Portada y catálogo con LCP < 2,5 s en móvil simulado |
| B14 | **Segunda revisión de seguridad** sobre lo nuevo (subidas múltiples, recuperación de contraseña, 3D, reconocimiento) | Informe sin hallazgos graves abiertos |
| B15 | **Registro de errores y uso** sin datos personales | Los errores de producción se pueden consultar |
| B16 | **Publicación**: alojamiento con disco persistente, dominio, https, correo real | La web responde en su dominio con datos reales vacíos (sin cuentas de ejemplo) |

## 3. Fase C — Funciones avanzadas

### C-3D. Modelos 3D de los coches

| # | Tarea | Hecho cuando |
|---|---|---|
| C1 | **Elegir el generador** comparando, con el mismo coche (F50): Idol con una foto, TRELLIS con varias vistas, y un modelo ya hecho | Tabla con calidad, peso, tiempo, coste y licencia; decisión tomada |
| C2 | **Vistas de referencia**: fotos oficiales cuando existan (6 de 11 coches de portada) y vistas generadas para el resto | Carpeta por coche en `data/3d/refs/` con frontal, trasera, lateral, cenital y tres cuartos |
| C3 | **Cadena de generación** en un solo guion: vistas → modelo → reducción y compresión → fichero final | Una orden por coche; resultado < 3 MB |
| C4 | **Los once coches de portada** con modelo bueno | Portada y piezas destacadas giran con calidad aceptada por el titular |
| C5 | **Visor 3D en la ficha del coche** (no solo portada), con la foto como alternativa | Cualquier coche con modelo lo enseña en su ficha |
| C6 | **3D del coche propio** en «Mi garaje» (el piloto apagado), con cola de trabajos y límites por usuario | Un usuario pide el modelo de su coche y lo recibe sin intervención |
| C7 | **Ampliar el catálogo con 3D** por tandas (los más buscados primero) | Criterio de prioridad y primera tanda de 100 coches |

### C-Foto. Fotos y reconocimiento

| # | Tarea | Hecho cuando |
|---|---|---|
| C8 | **Recorte automático** de las fotos que suben los usuarios (ya existe en el navegador para el catálogo) | La foto de un anuncio se puede subir recortada o tal cual |
| C9 | **Reconocer el coche por la foto**: prototipo que, dada una foto, propone los 5 coches más parecidos del catálogo | Acierto entre los 5 primeros en > 70 % de una muestra de 200 fotos |
| C10 | **«Añadir con la cámara»** en el garaje y al vender: foto → propuestas → confirmar | Añadir un coche al garaje desde el móvil en menos de 15 segundos |
| C11 | **Leer el blíster**: número de juguete o código de barras para identificar la versión exacta | Con el blíster delante, identifica la versión sin escribir |
| C12 | **Control de fotos**: detectar fotos que no son de un coche o duplicadas entre anuncios | Aviso al moderador, no bloqueo automático |

## 4. Fase D — Pagos

Sin cambios respecto a la fase 2 de la hoja de ruta: titular con alta fiscal, pasarela con pago retenido,
protección al comprador y disputas, comisión por venta, membresías de vendedor. No se empieza hasta que haya
titular legal y volumen; antes solo se deja la arquitectura preparada (B1).

## 5. Fase E — App en las tiendas y lanzamiento

| # | Tarea | Hecho cuando |
|---|---|---|
| E1 | **Avisos en el móvil** (notificaciones push) para mensajes y coches deseados | Llegan con la app instalada y se pueden desactivar |
| E2 | **Paquete para Google Play** a partir de la web instalable | Fichero firmado listo para subir |
| E3 | **Paquete para App Store**, con cámara y avisos nativos para que no sea «solo una web» | Compilación aceptada en TestFlight |
| E4 | **Fichas de las tiendas**: textos, capturas, política de privacidad | Material completo en español e inglés |
| E5 | **Lanzamiento**: página de bienvenida, primeros vendedores, seguimiento de errores la primera semana | Web y apps públicas |

## 6. Lo que solo puede hacer el titular

Nada de esto me detiene; cuando una tarea depende de un punto de esta lista, la dejo preparada y sigo.

| Para | Qué hace falta | Estado |
|---|---|---|
| C1, C4 | Iniciar sesión en Hugging Face en este equipo (`tools\3d\.venv\Scripts\hf auth login`) con una cuenta gratuita | Pendiente |
| C1 | Aceptar la licencia de DINOv3 en Hugging Face (solo para Idol en local) | Pendiente |
| C2 | Generar las vistas de los cinco coches sin fotos oficiales (Gemini, cuenta propia) | Hecho el F50 |
| B16 | Elegir y contratar alojamiento y dominio; comprobar que el nombre está libre | Pendiente |
| B8, B16 | Contratar el proveedor de correo | Pendiente |
| B16 | Datos del titular para los textos legales (sin abogado, decisión del 9/12) | Pendiente |
| Fase D | Alta fiscal y cuenta en la pasarela de pago | Pendiente |
| E2, E3 | Cuentas de desarrollador de Google (25 $) y Apple (99 $/año) | Pendiente; urgente para el 17 dic |
| Prueba de Google | 12–20 coleccionistas con Android y su Gmail (T-5012, Nacho) | Pendiente; antes del 15 dic |
| — | Decidir cómo se cierra el trato sin pasarela y si se muestran anuncios de eBay | Pendiente el trato sin pasarela; lo de eBay, decidido en D-5002 (10/12) |
| C1, C4 | Cuenta en fal.ai con saldo (10–20 USD) y la clave en `.env.local` como `FAL_KEY` (T-5009; prioridad del 6/12: mejorar el 3D) | Hecho el 6/12: fal conectado como plugin |
| C9–C11 | 100–200 fotos de coches propios (sueltos y en blíster) en `trabajo/foto/muestra/` (T-5010) | A medias: 20 fotos de 10 coches en blíster el 9/12; faltan sueltos |
| C9–C11 | Activar los 100 $ de API al mes de Claude Max y poner la clave en `.env.local` como `ANTHROPIC_API_KEY` (T-5011) | Hecho el 9/12 |
| I4, I5, E1 | Crear el proyecto de Firebase (avisos) y la cuenta de Codemagic (compila Android e iPhone en la nube: este equipo no tiene JDK ni SDK de Android) (T-5013). Identificador de la app: `com.minicarcollection.app`, que sale del nombre decidido el 9/12 | Pendiente; antes del 14 dic |
| Precios | Cuenta de desarrollador de eBay (developer.ebay.com, alta gratuita), aceptar el contrato de la API y pedir el keyset de producción; las claves van en `.env.local` como `EBAY_CLIENT_ID` y `EBAY_CLIENT_SECRET` (T-5014). Sin claves no hay datos de eBay. D-5002 (10/12): Miguel decidió no pedir permiso a eBay; el correo está archivado en `_archivo/2026-12-10/`. Con las claves se enciende `PRECIOS_EBAY_AGREGADOS=1` | Pendiente |

## 7. Avance

| Fecha | Qué |
|---|---|
| 2026-12-03 | Plan escrito. Hecho antes del plan y pendiente de repasar en la fase A: modo noche, buscador de cabecera, filtros desplegables, sección «Chat», tipografía nueva, expositor 3D de portada (F50 con Idol; el resto con el generador local), barra inferior del móvil y web instalable. |
| 2026-12-03 | **A1 hecha**: compilación de producción y tipos sin errores. **A5 hecha**: filtros del mercado en un desplegable, vistos en móvil y escritorio. **A6 a medias**: quitado el CSS del bloque «Explorar» antiguo; falta repasar componentes sin uso y sacar de `public/dev/` las hojas de trabajo antes de publicar. Siguiente: A2 (recorrido de todas las pantallas). |
| 2026-12-03 | **A2 hecha** con una salvedad: 24 pantallas medidas en móvil (375 px) y 12 en escritorio, en día y noche; sin desbordes ni tipografía antigua. Corregido un desborde en «Mis ventas» en móvil (las tablas empujaban el ancho de la página). El modo día en móvil está visto a ojo en mercado, ficha, garaje, anuncio y cuenta. Salvedad: no se han podido ver el detalle de un chat, el de una lista ni entrar/registro, porque la cuenta de ejemplo no tiene tratos ni listas y la sesión estaba abierta; quedan para A10. `/tendencias` y `/denunciar` sin parámetros dan 404 a propósito. **A4 hecha**: `node tools/i18n-check.mjs` da 0 frases sin traducir (faltaban 16, todas de las portadas de ejemplo) y 21 pantallas revisadas en inglés sin texto en español. Siguiente: A3 (tipografía en formularios, tablas y correos) y A6. |
| 2026-12-05 | **A3 hecha**: no quedaban reglas de Archivo (la fuente anterior); sí restos de Inter (`--font-body`, `--font-mono` y dos `'Segoe UI'` a mano), ya quitados. Pesos 400/500/600 (los 700/800 pasan a 600, también `<b>`/`<strong>`, que el navegador ponía a 700) y tamaños sueltos agrupados en una escala anotada en `globals.css`. Los correos son texto plano: no hay tipografía que tocar. Comprobado en el navegador en 12 pantallas en móvil (375 px), noche y día, y 3 en escritorio: solo Instrument Sans, pesos 400/500/600 y ninguna página más ancha que la pantalla. **A6 hecha**: fuera de `globals.css` y `skin.css` la cabecera, la navegación y el pie antiguos y otras reglas sin uso; fuera de `components/` `NavLinks`, `Trend` e imports sin uso. Ningún guion sobraba. `app/dev/` ya da 404 en producción; para B16 queda no publicar `public/dev/` (está fuera de git: desplegar desde git o sacarla de `public/`). **A7 hecha** sobre `next start` (puerto 3211, configuración `garaje164-prod`): sin Lighthouse en este equipo, se comprobaron a mano los requisitos de instalación de Chrome (manifiesto con nombre, `standalone`, `start_url` y `scope`; iconos de 192 y 512 y uno *maskable* con su tamaño real; service worker activo que controla la página; https/localhost) y los tres atajos responden; con el servidor parado, al navegar sale la pantalla «Sin conexión». Falta instalarla en un móvil de verdad (icono en la pantalla de inicio y pantalla completa). De la salvedad de A2: el detalle de un chat (`/tratos/1`) ya se ha visto. Siguiente: A8 (barra inferior con teclado abierto). |
| 2026-12-06 | **A8 hecha**: la caja del chat quedaba debajo de la barra en móvil (corregido); la barra se oculta mientras un campo de texto tiene el foco (y vuelve a los 150 ms), con `visualViewport` de refuerzo e `interactive-widget=resizes-content`. Visto en 375 px: caja del chat por encima de la barra, barra oculta al enfocar y de vuelta al salir; fin de página con relleno de la barra. Sin probar en un móvil real (altura del teclado en iOS/Android). **A9 hecha**: el splat del F50 pasa de `.ply` (17,8 MB) a `.spz` (2,65 MB, mismas gaussianas; `tools/3d/ply-a-spz.mjs`); todos los coches de portada sirven < 3 MB. Los modelos se piden solo tras `load`, con la foto pintada, el navegador libre y el coche en pantalla; `model-viewer` y la librería del splat ya no van en el JS inicial. En móvil (≤ 860 px), con ahorro de datos, red lenta, sin WebGL 2 o con «movimiento reducido» no se carga 3D y se ve la foto. Medido: en 375 px ninguna petición 3D; en escritorio, una sola al `.spz` tras la carga. Ojo: antes el móvil sí enseñaba el 3D; ahora solo la foto (se revierte en una línea si Miguel lo prefiere). **A10 hecha** con una salvedad: `scripts/seed-demo.mjs` reescrito, determinista y re-ejecutable (28 comprobaciones de datos raros → 0: fechas imposibles, perfiles con «0 ventas», garajes que no cuadraban, precios con céntimos raros, textos repetidos, juegos de pista anunciados como coches, tratos huérfanos). La cuenta `demo` tiene un trato en cada fase como compradora y vendedora, chats, deseos y dos listas (cierra la salvedad de A2). Recorridos con URLs en `trabajo/a10/entrega.md`; copia previa de la base en `trabajo/_pruebas/`. Salvedad: el modelo de precios de demostración (`lib/pricing.mjs`) no tiene en cuenta el estado y da valores bajos a Redlines en blíster (p. ej. 28 €). Siguiente: A11 (accesibilidad básica). |
| 2026-12-06 | **Prioridad de Miguel: mejorar el 3D de la portada, con servicios de pago si hace falta.** Investigación de servicios en `trabajo/3d/investigacion-servicios-3d.md`. Con fal conectado (T-5009), **prueba 1 de C1** con el F50 y las mismas vistas en cinco generadores: gana **Tripo H3.5 multivista** (4,7 sobre 5, el único que pasa el umbral); Meshy 6, Rodin 2.5 y TRELLIS 2 empatan en 3,9; Hunyuan 3.1 da 3,6. Resultados y comparación en `trabajo/3d/prueba1-resultados.md` y `http://localhost:3210/dev/3d-prueba1/`. Coste estimado 2–4 USD. Falta bajar el peso a < 3 MB (herramienta sin instalar o repetir con `face_limit`) y, si puede ser, fotos reales del juguete. **A12 hecha** (`docs/guion-demo.md`). A11 sin empezar en el código. |
| 2026-12-06 | **C1: Miguel elige Tripo.** Prueba 2 del F50: con las vistas a escala común y tope de 300 K caras sale igual de bien y pesa 16 MB (antes 146 MB); con solo la foto real sale peor (descartado). El color de la carrocería se ajusta a la foto real con `tools/3d/color-carroceria.py`, sin coste: 10,9 MB. Detalle en `trabajo/3d/prueba1-resultados.md`. Gasto acumulado en fal estimado 3–6 USD de 10 €. Pendiente: bajar a < 3 MB y montarlo en la portada. |
| 2026-12-08 | **Fase 1 (primer diseño): las 8 pantallas hechas**, con el mismo aire de mercado: portada, mercado, catálogo, ficha, anuncio, garaje, perfil y chat. Vistas en escritorio y móvil, con muestras del modo noche; 28 pruebas. La portada está aprobada por Miguel; falta el OK de Miguel y Nacho a las otras siete. Sin repasar: accesibilidad (A11). |
| 2026-12-08 | **Plan de la app con cámara** escrito en el §0, con la investigación de costes del reconocimiento por foto. Nada programado todavía. |
| 2026-12-08 | **C9 empezada**: Qwen instalado en local y primer ensayo con 11 coches de portada: modelo entre 5 en 10, versión exacta entre 5 en 8; 10 s por foto. Fotos fáciles: no decide nada. Faltan las fotos reales (T-5010) y la clave de Claude (T-5011). |
| 2026-12-09 | **C9: primera medida con fotos reales** (20 fotos de 10 coches en blíster). Haiku: foto de detrás, 10/10 versión exacta; foto de delante, 8/10 primero y 10/10 entre 5. Qwen local: delante 9/10; detrás solo lee 4 de 10 códigos. Fallos: código del surtido en las Silver Series y granate confundido con rojo. El guion corta el sufijo del lote. Detalle en la investigación del 8/12. |
| 2026-12-09 | **Plan para publicar la semana del 14** escrito en el §0: web pública el jueves 17 y apps en pruebas; tiendas públicas y cobros reales en enero. Arquitectura encargada. Nueva tarea T-5012 (probadores de Android, Nacho). |
| 2026-12-09 | **B1 hecha: arquitectura aprobada por Miguel** (`docs/arquitectura.md`, revisada). Siguen B3, B15, copias cifradas, servidor y el escáner en la app. |
| 2026-12-09 | **B3, B15 y A11 hechas; servidor y app preparados.** B3: migraciones numeradas (v3), la búsqueda más lenta tarda 42 ms. `/salud` avisa por disco, copia vieja o copia sin cifrar. Copias cifradas (AES-GCM) probadas con copia y restauración reales. Registro de errores sin datos personales. Guía y ficheros del servidor (`docs/publicar.md`, `deploy/`) y base de producción vacía (`scripts/base-produccion.mjs`). A11: foco visible, teclado y Esc en menús, 0 de 55 pares de color por debajo de AA en el tema principal; recorrido con teclado visto en el catálogo, en día y noche. App: Capacitor de Android e iPhone, `codemagic.yaml`, escáner del cartón en el móvil (ML Kit) y coches sueltos con Haiku (topes 20 al día y 120 al mes; 3 fotos de prueba, las 3 correctas), avisos listos a falta de Firebase. Revisión: vale con cambios (4 y 6 menores), todos corregidos. `next build` y 58 de 58 pruebas pasan. Falta: APK (sin JDK ni SDK de Android aquí: Codemagic), probar en un móvil real, los otros cuatro temas de color y validar el servidor (T-5003). Nueva T-5013. |
| 2026-12-09 | **Nombre: «Mini Car Collection»** (decisión de Miguel) aplicado en la web, la app (`com.minicarcollection.app`, nombre corto «MiniCar»), el servidor (`deploy/`) y los documentos. Los ids internos (`garaje164` en `estado/`, `launch.json`, cookies) no cambian. Comprobación de marca en `trabajo/nombre/comprobacion-nombre.md`: el nombre exacto no está registrado en TMview, pero «Minicar» sí lo está en juguetes (Alemania y Francia) y «MINI» es de BMW. Riesgo de oposición medio-alto si se registra la marca. Lo revisa el abogado (T-5005). Dominios .com y .shop probablemente libres (sin confirmar en un registrador); el usuario de Instagram ya está cogido. |
| 2026-12-09 | Miguel decide salir como «Mini Car Collection» **sin registrar la marca** y sin que el abogado revise el nombre (presupuesto). Riesgo aceptado y anotado en `estado/decisiones.md`. T-5005 no cambia: sigue cubriendo los datos del titular y los textos legales. |
| 2026-12-09 | Miguel decide que los **textos legales salen el 17 sin revisión de abogado** (presupuesto). T-5005 queda solo en los datos del titular (nombre, NIF, domicilio, correo), que la ley exige igualmente. El aviso de borrador de `/legal` ya no pide abogado. Las fotos de la wiki siguen sin enviarse ni descargarse. |
| 2026-12-10 | **Respuesta a Diecarz: las cinco tareas hechas, sin commit.** **Menú e imagen:** menú nuevo (Inicio, Novedades, Descubrir, Mercado a la izquierda; buscador, Vender y desplegable del usuario a la derecha; «Tú» en la barra del móvil), `/catalogo` pasa a `/descubrir` y una sola cabecera de página; la portada no cambia. **Comunidad ligera** en `/novedades` (publicaciones con foto, comentarios, me gusta, seguir, denuncias y borrado de cuenta), revisada y corregida. **Marcas:** 9 con catálogo (Hot Wheels, Matchbox, Tomica, Mini GT, Maisto, Tarmac Works, M2 Machines, Inno Models, Majorette) con 91.994 fichas en la base de producción de prueba, cada una con su fuente y licencia CC BY-SA; 8 «en construcción» (Kaido House, BBR, Pop Race, Bburago, Jada, Greenlight, Johnny Lightning, Auto World) con ficha de usuario. **Precios** mínimo, mediana y máximo con datos propios (rango solo con 10 o más vendedores; con 5 a 9, solo la mediana); el bloque de eBay está construido y **apagado** (`PRECIOS_EBAY_AGREGADOS`), solo en la ficha, en bloque aparte. **D-5002:** Miguel decide no pedir permiso a eBay; el correo se archiva en `_archivo/2026-12-10/`; nueva T-5014 (cuenta de desarrollador y claves). **Comprobación final:** `npm test` 121/121, `tsc` sin errores, `i18n` 1465 frases y 0 sin traducir, `next build` correcto. **Pendiente:** eBay sin probar con datos reales; app sin probar en un móvil real; licencia del texto de las fichas de usuario (decisión de Miguel, sin abrir aún); años de Majorette (pueden ser los de la página índice); tipos de anuncio nuevos (busco, intercambio, lote) para después; `.env.example` sin los cinco nombres de variables de precios (`EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `PRECIOS_EBAY_AGREGADOS`, `PRECIOS_EBAY_TOPE_DIA`, `PRECIOS_EBAY_MERCADO`; ver `trabajo/precios/entrega.md`); sin commit. |
