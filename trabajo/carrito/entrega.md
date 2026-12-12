# Carrito, caja y botones de compra en el mercado (11 dic 2026)

Encargo de Miguel: añadir al carrito los anuncios publicados del mercado, tener un carrito con todos los modelos elegidos, pasar por caja desde él y, en cada anuncio, un botón para contactar con el vendedor o comprar.

## Qué había antes
- El trato guiado: «Quiero comprarlo» abría un trato `open` y su chat. El vendedor lo aceptaba y el anuncio quedaba reservado. Después venían el pago, el envío y la recepción, con el dinero fuera de la web y plazos automáticos.
- Ni carrito ni compra de varios anuncios a la vez. En las tarjetas del mercado solo estaba el corazón de deseos.

## Qué se ha hecho
- **Botones en cada anuncio:** «Comprar», «Añadir al carrito» y «Contactar con el vendedor».
  - En las tarjetas de `/mercado` y `/m/mercado` (y en «Más anuncios de @…») van en forma compacta: «Comprar» en rojo y dos iconos con nombre accesible («Añadir Datsun 240Z al carrito», «Contactar con el vendedor de…»).
  - En la página del anuncio van grandes.
  - En las ofertas de la ficha del coche (`/coche/[id]`) van los tres.
  - En la ficha de la app (`/m/coche/[id]`) solo se ha añadido el carrito.
  - «Contactar» es el formulario de siempre («Quiero comprarlo»), ahora con el texto «Contactar con el vendedor» y el ancla `#contactar`.
- **Carrito** (`/carrito`): icono en la barra con contador (9+) en escritorio y en móvil.
  - Los anuncios se agrupan por vendedor. Cada uno lleva foto, nombre, estado y formato, precio y «Quitar».
  - Cada grupo tiene subtotal y la línea «Envío: lo acordáis con @vendedor (no incluido)».
  - Los anuncios que ya no se pueden comprar (vendido, reservado, retirado, vendedor que te bloqueó…) van aparte en «Ya no disponibles», con el motivo.
  - Al lado, un resumen con el total y «Pasar por caja».
- **Caja** (`/carrito/caja`): se revisa y se confirma con «Confirmar pedido (sin pago)».
  - La confirmación reserva los anuncios y abre un trato por cada uno, ya en «reservado».
  - Deja el aviso «@comprador lo ha pedido desde la caja…» en el chat y lanza el correo y el aviso al móvil de siempre (`notifyDeal`, `pushDeal`).
  - Termina en «Pedido hecho», con un enlace a cada trato.
  - «Comprar» en un anuncio suelto usa la misma caja, solo con ese anuncio (`?l=ID`).
  - En el carrito, en la caja y en el pedido hecho se avisa: «Demostración, sin pago. La web no cobra…».
- **Lógica** en `lib/carrito.mjs`, sin Next, para poder probarla:
  - Todo o nada, en `BEGIN IMMEDIATE`, con `UPDATE … WHERE status='active'`, de modo que solo gana un comprador.
  - Si el total cambió o algún anuncio ya no está, no se reserva ninguno y se vuelve a la caja con el aviso.
  - Si el comprador ya tenía abierto un trato por ese anuncio, ese trato pasa a reservado en lugar de abrir otro.
- **Base:** migración 9, tabla `cart_items` (usuario, anuncio, fecha).
  - Borrar la cuenta vacía su carrito y quita sus anuncios de los carritos ajenos.
  - La exportación de datos incluye el carrito.
  - La limpieza de la semilla de demo borra los carritos.
- **Textos en inglés** en `lib/i18n/en/carrito.ts`. Estilos al final de `app/estilos/mercado.css`, con modo noche y móvil.
- **Documentación:** `docs/arquitectura.md` §4.14 nuevo y una línea en §4.9.

## Lecturas elegidas en lo ambiguo
- **Sin sesión:** se ve todo y los botones están, pero «Añadir al carrito» lleva a entrar y vuelve a la misma página. «Comprar» lleva a la caja, que pide entrar y vuelve a ella. El carrito no se guarda sin cuenta, porque el anuncio es de otro usuario y hace falta una cuenta para el trato.
- **Un pedido por anuncio:** en pantalla se agrupa por vendedor. Cada anuncio ya era un trato con su propio estado, plazos, valoración y garaje, así que un trato por anuncio respeta todo eso sin tocar el flujo del trato.
  - Unir varios anuncios del mismo vendedor en un solo trato con envío conjunto es otra pieza que no se ha hecho. Hoy se acuerda en el chat.
- **«Comprar» = reservar sin cobrar:** la caja hace de «el vendedor ya acepta». Es como aceptar «Lo quiero» con precio fijo. Si el vendedor no puede venderlo, cancela el trato y el anuncio vuelve a la venta (lo que ya existía).
- **Tarjeta de `/mercado` con varios vendedores:** la tarjeta es del coche, no del anuncio. «Comprar» y el carrito actúan sobre el anuncio más barato que cumple los filtros y no es tuyo, y el nombre accesible lo dice («…el anuncio más barato de…»).
- **Lo que no se puede apartar:** lo propio, lo vendido, reservado o retirado, lo de un vendedor que te bloqueó y un anuncio por el que ya tuviste dos tratos (las mismas reglas que «Lo quiero»). Máximo 50 anuncios en el carrito.

## Cómo se ha comprobado (resultados reales, 11 dic)
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 1599 traducidas, 0 sin traducir.
- `npx next build`: correcto. Aparecen `/carrito` y `/carrito/caja`.
- `npm test`: **150/150** (142 de antes y 8 nuevas en `pruebas/auto/carrito.test.mjs`). Las nuevas cubren:
  - añadir y quitar, sin duplicados, y que apartar no reserva;
  - lo propio, vendido, reservado, retirado o inexistente;
  - un anuncio vendido después queda marcado en el carrito;
  - la caja crea los tratos reservados, el aviso en el chat y el carrito vacío;
  - si el total cambió, no se hace nada;
  - todo o nada;
  - un trato abierto pasa a reservado;
  - **la carrera**: dos hilos con conexiones distintas confirman a la vez el mismo anuncio, 5 rondas; siempre gana uno, el otro recibe `reserved` y se queda sin trato.
- **Recorrido en dev** (`http://localhost:3210`, Chrome sin ventana por CDP, script `trabajo/carrito/flujo.mjs`, cuenta demo/demo1234):
  - Se entra y se apartan dos anuncios de vendedores distintos desde las tarjetas (Datsun 240Z de @jdm_iker y Porsche 911 GT3 RS de @redline_rafa). Los iconos pasan a «en el carrito» y el contador muestra 2.
  - `/carrito`: 2 grupos y total 81,50 €.
  - En la caja, «Confirmar pedido (sin pago)» lleva a `?pedidos=98,99` y el contador desaparece.
  - En cada trato está el aviso «desde la caja» y el botón de cancelar.
  - Al final se cancelaron los dos tratos desde la página del trato y los anuncios 9 y 79 volvieron a `active` (comprobado leyendo la base en solo lectura). La base de demo queda como estaba, salvo dos tratos cancelados más (98 y 99).
- **Sin sesión:** un clic de verdad en el icono del carrito lleva a `/login?next=%2Fmercado`, y `/carrito/caja?l=9` lleva a entrar.
  - En el primer recorrido, `element.click()` llegó antes de que la página estuviera hidratada y no hizo nada. Repetido con un clic de ratón tras la carga, funciona.
- **Medidas:** sin desbordamiento horizontal (scrollWidth igual al ancho) y ningún botón o enlace visible sin nombre accesible en:
  - `/anuncio/9` a 390 y 1280 de noche;
  - `/coche/ferrari-f50-…` a 390 y 1280;
  - `/m/coche/…` y `/m/mercado` a 390 de noche.
- **Capturas** (`capturas/`):
  - `1-mercado-1280-dia.jpg`: tarjetas con Comprar, carrito activo y contacto; el contador en la barra.
  - `2-carrito-390-noche.jpg`: carrito en móvil de noche. La barra de pestañas aparece a media altura porque es fija y la captura es de la página entera; no es un fallo de la página.
  - `3-caja-hecha-1280-dia.jpg`: pedido hecho con los enlaces a los tratos.
- Autorrevisión (`.claude/skills/autorrevision`): cumple el pedido, se ha ejecutado, no hay datos inventados, no hay copias y nada sale fuera. No toca `estado/tareas.md` ni `para_miguel.csv`. Sin commit.

## Fuentes
No se ha consultado nada de fuera: todo sale del código del proyecto (trato guiado de `lib/dealcore.mjs`, `app/actions.ts` y `lib/notify.ts`).

## Sin verificar
- **El correo al vendedor no se ha visto llegar.** Los vendedores de la semilla no tienen correo, así que `notifyDeal` no envía nada, igual que en el trato de siempre. El aviso dentro de la web sí está: el trato aparece sin leer para el vendedor. El aviso al móvil (`pushDeal`) tampoco se ha probado, porque no hay app conectada en dev.
- No se ha probado con una cuenta de vendedor que reciba el pedido, ni el resto del trato (pagado, enviado, recibido) tras pasar por caja. Usa los mismos pasos que ya tenían pruebas.
- Inglés: los textos están traducidos y la comprobación da 0, pero no se ha recorrido la web en inglés.
- `/m/coche/[id]`: solo lleva el botón del carrito, sin «Comprar» ni «Contactar» compactos (la ficha de la app ya enlaza cada oferta con su anuncio, donde están los tres).
- La comprobación final de `flujo.mjs` (paso 7) dice «no disponible» por un fallo del propio script: la búsqueda del texto sobre la respuesta sin sesión no acierta. El estado real, leído en la base, es `active`.
