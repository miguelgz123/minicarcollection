# A10 · Datos de demostración coherentes

**Entrego** un `scripts/seed-demo.mjs` nuevo: crea tratos en todas las fases con su chat, valoraciones, listas y seguidos, y quita lo incoherente. Ya está aplicado a `data/app.db`. **Se comprueba** con una auditoría por consultas (`trabajo/a10/auditoria.mjs`): antes daba 28 comprobaciones con algo raro o que faltaba y ahora da 0. También se comprueba que dos ejecuciones seguidas dan exactamente los mismos datos.

Fecha: 2026-12-06. Hecho por: productor.

## Cómo queda frente al «Hecho cuando»

«Un recorrido de comprador y otro de vendedor de punta a punta sin datos raros»: **cumplido en los datos**. La auditoría da 0, la cuenta `demo` tiene todas las fases y los chats se han leído uno por uno. Falta verlo en el navegador (lo hace Miguel con los recorridos de abajo).

## Copia de seguridad y datos que no venían del seed

- Antes de tocar nada: `VACUUM INTO 'trabajo/_pruebas/app-antes-a10.db'` (6 dic, 01:21). Esa carpeta está fuera de git. No se ha borrado ningún archivo.
- En la base había cosas creadas a mano en pruebas anteriores. Se apuntaron antes de relanzar el seed:
  - **Trato 1** (demo compra el Torero de 1969 a @redline_rafa), con 8 mensajes, 1 valoración y la fila 305 del garaje («Comprado en el mercado»). Todo el trato ocurrió en 66 segundos. **Se ha rehecho en el seed** con los mismos textos y plazos de días (ahora es `/tratos/89`).
  - **Anuncio 218**: demo vende un Porsche 911 GT3 a 29,90 €, con foto propia en `data/uploads/anuncio-218.webp` y sin descripción. La fila del anuncio desaparece al regenerar los datos de los usuarios de ejemplo. La foto sigue en disco, intacta, pero no se sirve, porque el anuncio que ahora tiene el id 218 no tiene foto. **No la he reutilizado** porque no sé de dónde sale (ver «Sin verificar»).
  - Deseo `67-camaro-2024-hrx55-white`, añadido a mano el 1 de diciembre. No se rehace.
  - 2 sesiones de `demo`: se conservan (el seed no toca `sessions`).
- El seed ya borraba y regeneraba antes los garajes, anuncios y deseos de los usuarios de ejemplo. Ahora también regenera sus tratos, mensajes, valoraciones, listas y seguidos. Todo va en una sola transacción.

## Lo raro encontrado y cómo ha quedado

La salida completa está en `trabajo/a10/auditoria-antes.txt` (copia de seguridad) y en `trabajo/a10/auditoria-despues.txt` (base actual).

| Encontrado (antes) | Cuántos | Cómo queda |
|---|---|---|
| Garajes, anuncios y compras **anteriores al alta** del usuario (todas las altas eran del 1 dic de 2026 y había coches de hace 400 días) | 303 / 212 / 78 | Cada usuario tiene una fecha de alta anterior a toda su actividad (de 14 a 24 meses). 0 |
| Ventas **sin trato**: el perfil decía «0 ventas» y en /ventas salían 17 | 79 ventas; 5 + 5 perfiles descuadrados | Cada venta tiene su trato cerrado con los pasos del chat, como los deja la web. Perfil y /ventas cuadran. 0 |
| El trato del Torero, entero en **66 segundos** | 1 | Rehecho con plazos de horas y días. Todas las horas caen entre las 9 y las 24, hora de España (en la base actual no hay ningún mensaje de madrugada) |
| Precios con **céntimos poco humanos** (47,79 €, 269,06 €) | 134 | Medios euros por debajo de 10 €, euros enteros hasta 100 € y de 5 en 5 por encima. Siempre desde el precio del modelo de `lib/pricing.mjs` (entre 0,8 y 1,35 veces) |
| **En blíster pero «Con uso»** o «Buen estado» | 36 | En blíster solo «Nuevo» o «Como nuevo»; suelto, de todo |
| **Descripción que contradice** el anuncio («Suelto…» en un blíster, «roce en el alerón» en uno nuevo, «se ve en la foto» sin foto) | 5 | Descripciones elegidas según el formato y el estado. 0 |
| **Misma descripción** en 46 y 70 anuncios activos | 2 textos | 22 textos y 4 coletillas (o ninguna). Ninguno se repite en más de 6 anuncios activos |
| **Vendedor que seguía teniendo** el coche vendido, y **comprador sin** el coche comprado | 25 / 31 | Lo vendido sale del garaje del vendedor y entra en el del comprador («Comprado en el mercado»). Si lo revende, sale. 0 |
| Anuncio activo sin su coche en el garaje y sin descripción (el 218, hecho a mano) | 1 | Ya no existe (ver arriba) |
| Coche de garaje **sin imagen** (una serie de demo traía uno sin foto) | 1 | Las series de demo solo cogen coches con imagen. 0 |
| **Juegos de pista** a la venta y en deseos (p. ej. «Rod Runner Speedway Set», 1970): el catálogo los marca como coche | 4 | El seed los excluye, igual que los prototipos sin año. 0 |
| **Perfiles sin «sobre mí»** | 6 | Una frase creíble para cada uno, acorde con lo que colecciona y vende |
| **Cuenta demo**: sin tratos en curso, sin listas, un solo anuncio (el 218), ninguna venta ni valoración recibida, un único chat | 10 carencias | Todo cubierto (ver los recorridos) |
| Seed **no determinista** (`ORDER BY RANDOM()`): cada ejecución daba otros coches y otros ids | — | Aleatorio con semilla fija. Las horas usan un aleatorio aparte, así que los datos no cambian según la hora del día a la que se lance (probado con el reloj a las 03:00 y a las 15:00: firmas iguales) |
| Seed que **borraba anuncios sin borrar sus tratos**: los tratos quedaban huérfanos (no se ven, pero sus valoraciones siguen contando en la nota) | latente | El seed limpia tratos, mensajes y valoraciones de los usuarios de ejemplo antes de regenerar |

Sin problemas desde el principio: fechas en el futuro, mensajes desordenados, vendedores que se venden a sí mismos (anuncios y tratos), valoraciones sin trato o entre personas ajenas al trato, precios fuera de la mitad o del doble del modelo, garajes repetidos y perfiles sin ciudad.

### Lo que viene de la app o del catálogo (apuntado, no tocado)

1. **Catálogo**: `kind` (en `lib/kind.mjs` y la importación) clasifica como coche algunos juegos de pista («Big "O" Race Set», «Rod Runner Speedway Set») y prototipos sin año. Con uso real, alguien podría anunciarlos como coches. El seed los evita; la clasificación no la he cambiado.
2. **Valor del garaje**: la tarea pedía «garaje con coches y valor». La web no enseña un valor a propósito («El valor de la colección se mostrará cuando haya ventas reales suficientes…; no usamos precios estimados»). Lo que se ve es «Has pagado (lo que anotaste)». Es una decisión de producto, no un fallo.
3. **Ofertas**: no existe la función de oferta. El trato guarda el precio del anuncio, y la rebaja de @jdm_iker (`/tratos/93`) es solo conversación: a propósito, no termina en un precio distinto, para no descuadrar.
4. **Las estadísticas del perfil salen de los tratos y /ventas sale de los anuncios.** Con uso real cuadran, porque toda venta pasa por un trato. El seed antiguo las descuadraba; el nuevo, no.
5. Las horas se calculan como hora peninsular de invierno (UTC+1). En verano se verían una hora más tarde.

## Cuentas de ejemplo

Todas son inventadas: ni personas ni tiendas reales. **La contraseña común no se copia aquí**: está en `scripts/seed-demo.mjs` (`DEMO_PASSWORD`) y en `README.md`. En local basta con el botón «Entrar con la cuenta demo» de `/login`.

| Usuario | Ciudad | Para qué sirve |
|---|---|---|
| `demo` | Madrid | La cuenta para enseñar la web. Coleccionista de series recientes que empieza con Redlines: 61 coches, 3 series a medias, 8 deseos, 2 listas, 5 anuncios activos, tratos en todas las fases como comprador y como vendedor. Garaje **privado** (el seed lo deja así cada vez, para poder probar el cambio) |
| `redline_rafa` | Valencia | Vendedor de Redlines. Le vendió el Torero a demo y le ganó una venta a demo con @garaje_lola. Tiene la lista pública «Redlines que busco» |
| `sth_hunter` | Barcelona | Le compra a demo (Unimog, pagado y pendiente de envío) y le vende (Breezy Bridgit, pagado por demo) |
| `garaje_lola` | Sevilla | Le reserva a demo un Mercedes 540K y le pregunta por un anuncio suyo (mensaje sin leer). Sigue a demo |
| `jdm_iker` | Bilbao | Tiene el coche que demo quiere (trato «interesado»), le pide rebaja a demo y le compró el Monte Carlo Stocker (le dejó 4 estrellas) |
| `vintage_paco` | Zaragoza | Le ha enviado a demo el '63 Studebaker Champ (sin leer) y le compró el Lamborghini Diablo (5 estrellas mutuas) |

Los cinco vendedores tienen garaje público, entre 8 y 22 ventas, entre 15 y 21 compras, entre 20 y 33 anuncios activos y una nota media de 4,5 a 4,8.

## Recorridos (en local: `http://localhost:3210`)

Antes de cada recorrido: `/login` → «Entrar con la cuenta demo». Los ids son estables mientras la base solo tenga datos de ejemplo. El seed los imprime al terminar («Recorridos de la cuenta demo (ids)»). **Pulsar los botones de un trato cambia los datos.** Para volver al punto de partida: `npm run db:seed` (un segundo; salen los mismos ids).

### Comprador (demo)

1. `/garaje`: 61 coches, 5 a la venta y «Has pagado» 1.613 €. Pestaña «Mis series» (`/garaje?ver=series`): HW Dream Garage 2024, HW Screen Time 2024 y 2025, a medias.
2. `/garaje?ver=deseos`: 8 deseos. 4 están a la venta: '60s Fiat 500D Modificado (`/anuncio/13`), Custom Corvette marrón (`/anuncio/1`), Custom Corvette morado (`/anuncio/2`) y Super Van (`/anuncio/3`).
3. `/listas` → `/lista/2` «Clásicos japoneses» (pública, 9 coches) y `/lista/3` «Favoritos de la vitrina» (privada, 6). Con esto quedan vistos el detalle de una lista y su lista, la salvedad pendiente de A2.
4. `/anuncio/13` (Fiat 500D de @jdm_iker, 49 €): como ya hay un trato, sale «Ir a mi trato con @jdm_iker».
5. `/tratos`: 7 en curso, con dos marcados sin leer (88 y 92); `/tratos?ver=cerrados`: 4.
6. Una compra en cada fase:
   - **Interesado**, `/tratos/85`: Fiat 500D, @jdm_iker, 49 €. Demo le ha escrito; «Esperando a que @jdm_iker acepte».
   - **Reservado**, `/tratos/86`: Mercedes 540K (1991), @garaje_lola, 15 €. Botón «He pagado».
   - **Pagado**, `/tratos/87`: Breezy Bridgit (1971), @sth_hunter, 52 €. «Esperando a que @sth_hunter lo envíe».
   - **Enviado**, `/tratos/88`: '63 Studebaker Champ (2022), @vintage_paco, 34 €. 2 mensajes sin leer; botón «Lo he recibido».
   - **Recibido y valorado**, `/tratos/89`: Torero (1969), @redline_rafa, 47 €. 5 estrellas en los dos sentidos. Está en el garaje: `/coche/torero-1969-spectraflame-rose`.
   - **Rechazado** (se vendió a otro), `/tratos/90`: LBWK Lamborghini Aventador LP 700-4 (2023), 20 €. Rafa contesta que hay otra persona y el trato se cierra con «El coche se ha vendido a otro comprador».
7. `/ventas`: «Compras (1)», el Torero.
8. `/u/redline_rafa`: perfil del vendedor con valoraciones, anuncios y la lista `/lista/4`.
9. Una ficha con varios vendedores e historial de precios: `/coche/ferrari-f50-2025-jbk56-rosso-barchetta` (4 a la venta y 9 ventas en el último año).

### Vendedor (demo)

1. `/ventas`, con tres bloques:
   - Anuncios activos (5): `/anuncio/4` Custom '93 Nissan Hardbody (D21) a 54 €, `/anuncio/11` Power Pad a 28 €, `/anuncio/24` Alfa Romeo 33-3 a 29 €, `/anuncio/34` 2001 Mini Cooper a 10 € y `/anuncio/37` '93 Camaro a 7,50 €.
   - Reservados (1): `/anuncio/40` Mercedes-Benz Unimog U 1300 L, 14 €.
   - Vendidos (2), que suman 371,50 €: Lamborghini Diablo a @vintage_paco y Monte Carlo Stocker a @jdm_iker.
2. `/anuncio/4` → «Ver el trato abierto» → `/tratos/92`: **interesado** @garaje_lola («¿Cuánto sería el envío a Sevilla?», sin leer). Botones «Aceptar y reservar» y «Rechazar».
3. `/tratos/93`: **interesado con oferta**. @jdm_iker pide el Power Pad a 24 €, demo propone pagar el envío si se lleva dos, e Iker lo piensa.
4. `/tratos/94`: **pagado, le toca a demo**. @sth_hunter ha pagado el Unimog; botón «Lo he enviado».
5. `/tratos/95`: **venta completada**. Lamborghini Diablo (1992), 6,50 €, a @vintage_paco: «Llegó perfecto y antes de lo previsto. Vendedor de fiar.» (5 estrellas).
6. `/tratos/96`: **venta completada**. Monte Carlo Stocker (1977), 365 €, a @jdm_iker: «Todo correcto; el embalaje, un poco justo.» (4 estrellas).
7. `/u/demo`: 2 ventas, 1 compra, 5 a la venta, 2 seguidores, nota 4,7 (3 valoraciones). La colección solo la ve él, porque el garaje es privado.

## Recuentos en `data/app.db`

| Tabla | Antes | Tras la 1.ª ejecución | Tras la 2.ª |
|---|---|---|---|
| users | 6 | 6 | 6 |
| garage | 304 | 305 | 305 |
| listings | 218 (138 activos, 80 vendidos) | 226 (134 activos, 4 reservados, 88 vendidos) | 226 (igual) |
| deals | 1 | 96 (3 interesados, 1 reservado, 2 pagados, 1 enviado, 88 recibidos, 1 rechazado) | 96 |
| messages | 8 | 779 | 779 |
| ratings | 1 | 114 | 114 |
| wishlist | 9 | 8 | 8 |
| lists / list_items | 0 / 0 | 3 / 21 | 3 / 21 |
| follows | 0 | 10 | 10 |

La firma de cada tabla sin fechas (`trabajo/a10/firma.mjs`) es idéntica tras la 1.ª y la 2.ª ejecución: no hay duplicados ni cambios. Antes de aplicar el seed a la base real, todo se probó en copias dentro de `trabajo/_pruebas/` (sim…, reloj-…).

## Comprobación

- `node trabajo/a10/auditoria.mjs`: 0 comprobaciones con algo raro o que falte. Con la copia de antes: 28.
- `npm run db:seed` dos veces seguidas: sin errores; recuentos y firmas iguales.
- Determinismo frente a la hora: `RELOJ=… node --import trabajo/a10/reloj.mjs scripts/seed-demo.mjs` a las 03:00 y a las 15:00 sobre copias limpias: firmas iguales y auditoría a 0 en las dos.
- `npx tsc --noEmit`: sin errores (salida 0). `node tools/i18n-check.mjs`: 0 frases sin traducir. Los textos del chat son mensajes de usuarios y se quedan en español también en inglés, como cualquier mensaje real.
- Sin servidor ni `next build`, como se pidió.
- Autorrevisión: hace lo pedido; lo ejecutable se ha ejecutado; no hay datos de fuera; no hay copias `antes-*` (la copia de la base está en `trabajo/_pruebas/`, fuera de git); no sale nada.

## Archivos

- `scripts/seed-demo.mjs`: reescrito.
- `README.md`: la línea del seed y una línea nueva en «Lo que es de demostración».
- `trabajo/a10/`: `auditoria.mjs` (la auditoría, solo lee), `firma.mjs` (firma sin fechas), `reloj.mjs` (reloj fijo, solo para pruebas), `auditoria-antes.txt`, `auditoria-despues.txt` y esta entrega.
- No tocados: `components/estilos/*`, la barra ni su CSS, y el código de la app.

## Fuentes

Ninguna externa. Todo sale del propio proyecto, consultado el 2026-12-06: `lib/dbcore.mjs`, `lib/deals.ts`, `app/actions.ts`, `lib/pricing.mjs`, `lib/queries.ts`, `lib/social.ts`, las páginas de `app/` (tratos, ventas, anuncio, garaje, perfil, listas) y la base `data/app.db`.

## Sin verificar

- **Cómo se ve en el navegador**: lo comprueba Miguel con los recorridos de arriba.
- **Origen de la foto `data/uploads/anuncio-218.webp`** (un Porsche 911 GT3 recortado): se subió en una prueba del 1 de diciembre y no sé si es propia. Sigue en disco sin usar. Para enseñar «foto real del anuncio» basta con subir una foto propia durante la demo.
- **Fechas relativas**: se cuentan hacia atrás desde el momento en que se lanza el seed. Si pasan días sin relanzarlo, los tratos «en curso» envejecen. La auditoría marca como atascado un trato sin movimiento en más de 21 días; con relanzar el seed vuelven a estar frescos.
- **Ids**: si se crean usuarios o anuncios locales que no son de ejemplo, los ids de los recorridos pueden moverse; el seed imprime los vigentes.
