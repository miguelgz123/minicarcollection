# Historial de ventas por modelo (gráfico de línea y velas)

Encargo de Miguel, 11 dic 2026: una página dentro de cada modelo con el historial del precio de venta, en gráfico de velas o de línea con precios y fechas.

## Qué se ha hecho
- **Rutas nuevas:** `/coche/[id]/historial` (web) y `/m/coche/[id]/historial` (app; solo existe donde existe `/m/`).
- **Contenido:**
  - foto, nombre y datos del modelo;
  - aviso de «datos de ejemplo» cuando toca;
  - resumen con número de ventas, último precio, mínimo, mediana y máximo;
  - selector Línea/Velas y de rango (30 días, 90 días, 1 año, todo);
  - gráfico y tabla de ventas (fecha, precio, estado y formato), de la más reciente a la más antigua.
- **De dónde salen los datos:** de las mismas filas que la cinta «Últimas ventas» (`lib/market.ts › sales`), es decir, `listings` con `status='sold'` y `sold_at`, filtradas por modelo en `lib/historial-ventas.mjs › ventasDeModelo`. No entran eBay, estimaciones ni puntos de relleno.
  - Hoy la base local tiene **88 ventas de 40 modelos** (1 ene–26 nov 2026). Todas son de cuentas de la semilla, así que la página avisa: «Datos de ejemplo: estas ventas son de las cuentas de demostración…».
  - El criterio es el de los precios propios (`USUARIOS_DE_EJEMPLO`), ampliado al comprador.
- **Gráfico:** `/tendencias` no tiene gráfico. La ficha usa `PriceChart` (SVG propio en `components/ui.tsx`), que solo dibuja línea, va por índice y no por fecha, y no responde al tacto. Por eso he hecho un SVG propio en la misma línea, **sin dependencias nuevas**.
  - Línea: un punto por venta sobre un eje de fechas real, con sus huecos.
  - Velas: apertura, máximo, mínimo y cierre por día (30 días), por semana desde el lunes (90 días) o por mes (1 año y todo). Un periodo sin ventas no lleva vela y una venta sola es una raya.
  - Ejes en la moneda elegida, con `money()` de la web: en euros por defecto y, si el visitante eligió dólares, con «≈» como en el resto de la web.
  - Etiqueta con el valor al pasar el ratón o al tocar (`components/ChartTip.tsx`). Con el dedo se queda hasta que se toca fuera.
  - Dos tamaños (ancho y estrecho), que se cambian por CSS a 640 px. Usa solo variables del tema, así que funciona de día y de noche.
- **Sin ventas:** «Aún no hay ventas registradas de este modelo.», sin gráfico. Si hay ventas pero ninguna en el rango elegido, «No hay ventas de este modelo en este periodo» con un enlace a todo el historial.
- **Entradas:**
  - Ficha web: enlace «Ver el historial de ventas →» en la cabecera de su sección «Historial de ventas».
  - Ficha de la app: enlace «Historial de ventas» bajo el precio de referencia.
  - Cinta «Últimas ventas» de la portada (`components/estilos/Mercado.tsx`): cada elemento **llevaba antes a la ficha del modelo** (`/coche/[id]`) y ahora lleva a `/coche/[id]/historial`.
  - La tabla «Últimas ventas» de `/tendencias` no se ha tocado: sigue llevando a cada anuncio.

## Archivos
- Nuevos:
  - `lib/historial-ventas.mjs`
  - `components/HistorialVentas.tsx`
  - `components/ChartTip.tsx`
  - `app/estilos/historial.css`
  - `app/coche/[id]/historial/page.tsx`
  - `app/m/coche/[id]/historial/page.tsx`
  - `lib/i18n/en/historial.ts`
  - `pruebas/auto/historial.test.mjs`
  - `trabajo/historial/capturar.mjs`
- Con cambios de una o dos líneas:
  - `app/coche/[id]/page.tsx`: el enlace.
  - `app/m/coche/[id]/page.tsx`: el enlace.
  - `components/estilos/Mercado.tsx`: el href de la cinta.
  - `lib/i18n/en.ts`: registrar `HISTORIAL`, el primero, para que las frases comunes conserven la traducción que ya tenían.
- `docs/arquitectura.md`: §4.13.
- Sin migraciones. No he tocado `lib/dbcore.mjs`, `ShopCard`, `/mercado`, el anuncio ni las pruebas del carrito.

## Cómo se ha comprobado (11 dic 2026)
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 0 sin traducir. En una pasada intermedia salían 20, todas de archivos del carrito.
- `npx next build`: ok, 50/50 páginas, con `/coche/[id]/historial` y `/m/coche/[id]/historial`.
- `npm test`: 142/142, de ellas las 9 nuevas de `historial.test.mjs`: consulta (solo vendidas y en orden), línea, velas por día, semana y mes, una sola venta, sin ventas, resumen, rangos y eje.
- En el servidor de desarrollo:
  - Modelo con 9 ventas (`porsche-911-gt3-2023-hkc44-shark-blue`): 200 en línea, velas, velas a 90 días y móvil. A 30 días sale «no hay ventas en este periodo», porque la última es del 22 oct.
  - Modelo sin ventas (`0032-roadster-2002-53825-black-w-black-roof`): sale el mensaje y no hay SVG.
  - Modelo inexistente: 404.
  - Enlaces presentes en la ficha web, en la ficha de la app y en la cinta de la portada.
- Capturas en Chrome sin ventana (`capturar.mjs`), sin desbordamiento horizontal a 1280 ni a 390:
  - `capturas/historial-1280-dia-velas.jpg`, con la etiqueta de una vela;
  - `capturas/historial-390-noche-linea.jpg`, con la etiqueta de un punto al tocar.
- Error encontrado y corregido en la comprobación: con el dedo, al levantarlo, el navegador lanzaba `pointerleave` y la etiqueta desaparecía.
- Fuentes: ninguna externa. Solo el código y la base local.

## Decisiones tomadas por mí
- La vista por defecto es Línea y el rango por defecto, Todo, porque con las ventas actuales los rangos cortos suelen salir vacíos.
- Las velas de 1 año van por mes, no por semana: con tan pocas ventas por modelo, semanalmente saldrían casi todas como rayas.
- El historial muestra todos los formatos juntos, con una columna «Formato». La ficha sí filtra por formato.

## Sin verificar
- En la base de ejemplo casi todos los meses tienen una sola venta, así que las velas salen como rayas. Las velas con cuerpo solo se han probado en las pruebas automáticas, no a la vista.
- Solo se ha probado en Chrome. No se ha probado en Safari/iOS ni Firefox, ni en la app nativa (Capacitor).
- La foto del modelo sale con la silueta de reserva en Chrome sin ventana: la imagen de Hot Wheels Wiki no carga ahí. Lo mismo pasaría en la ficha.
- A 390 px la tabla tiene scroll horizontal para la columna «Formato» (`.table-wrap`).
- No se ha visto la página con la moneda en dólares (≈ USD). Usa el mismo `money()` que el resto de la web.
- La etiqueta del gráfico no se abre con el teclado. Quien navega con teclado o lector de pantalla tiene la tabla con todas las ventas.
- En inglés, la cabecera «Formato» sale como «Packaging», porque se respeta la traducción que ya existía.

---

# Mercado de valores con todos los modelos (`/tendencias`)

Encargo de Miguel, 11 dic 2026: el menú de mercado de valores ha de ser igual que los otros menús, con todos los modelos de la web y el historial de cada uno, aunque hoy empiece casi vacío. Otro agente lo dejó a medias sin nota; lo he retomado, comprobado y terminado.

## Qué tenía `/tendencias` y qué tiene ahora
- **Antes:** el título, una línea («Solo ventas cerradas dentro de la web») y una tabla de las 50 últimas ventas, cada una enlazada a su anuncio.
- **Ahora:** la misma estructura que Descubrir y `/mercado` (cabecera, buscador, filtros a la izquierda, rejilla, orden y paginación), con los mismos componentes y clases (`PageHead`, `FilterForm`, `Filtros`, `CarCard`, `.ma-*`, `.pager`) sobre **todo el catálogo**: 81.286 coches 1:64 por defecto y 91.994 con «Todo el catálogo».
  - Tarjeta: foto, nombre, año y serie, nº de ventas, último precio y fecha, y minigráfico si tiene 2 ventas o más. Sin ventas, «Sin ventas todavía». Enlaza a `/coche/[id]/historial`.
  - Filtros: los de Descubrir (fabricante, tipo, marca del coche, año, color, época, país, clase, con vendedores y solo con foto) más «Solo con ventas».
  - Órdenes: «Recién vendidos» (por defecto: con ventas primero, por la fecha de la última venta, y luego el resto en el orden de Descubrir), «Más ventas», «Más baratos» y «Más caros» (por el último precio de venta) y «Por nombre».
  - «Últimas ventas»: 8 tarjetas (foto, modelo, precio y fecha) arriba en la página 1, que llevan al historial del modelo, y una pestaña «Últimas ventas» (`?ver=ventas`) con la tabla de antes (50 filas). Cada fila lleva ahora al historial y, aparte, al anuncio. **No he quitado ningún bloque.**
- **App (`/m`):** no existe `/m/tendencias` y no la he creado. La app no tiene una entrada a esta página.

## Qué estaba hecho y qué he cambiado
- **Ya estaba hecho** y lo he comprobado: la página, `lib/mercado-valores.mjs`, `components/Minigrafico.tsx`, los estilos `.mv-*` de `app/estilos/historial.css` y los textos de `lib/i18n/en/historial.ts`.
- **El diff de `lib/market.ts` no es de esta tarea.** Es de lotes y tiendas, y de `pick` del carrito. No lo he tocado.
- **Cambiado por mí:**
  - Etiquetas del orden más cortas: el selector mide 190 px y «Orden: vendidos recientemente» salía cortado en escritorio y en el móvil. Ahora es «Recién vendidos», y «Más baratos» / «Más caros» sustituyen a «Último precio: de menor a mayor / de mayor a menor».
  - La pestaña de ventas decía «50 ventas» cuando había 76. Ahora dice «Las 50 más recientes de 76 ventas» (función nueva `contarVentas`).
  - Prueba nueva `pruebas/auto/mercado-valores.test.mjs` y el script de capturas `capturar-valores.mjs`.

## Rendimiento
- **Agregación:** una sola consulta para todos los modelos (`AGREGADO`). Usa el índice parcial `listings_vendidas(car_id, sold_at, price)` solo de filas vendidas. El plan es `SCAN listings USING COVERING INDEX listings_vendidas`, sin ordenar a mano. Las ventas de las 48 tarjetas salen de otra sola consulta (`ventasDePagina`), no de una por tarjeta.
- **Consultas medidas** sobre `data/app.db` (91.994 fichas, 76 ventas de 28 modelos; media de 5):

  | Consulta | Tiempo |
  |---|---|
  | Página 1, órdenes de venta | 3–4 ms |
  | Página 1.000 | 16 ms |
  | Por nombre | 16 ms |
  | Todo el catálogo | 32 ms |
  | Búsqueda «porsche» | 26 ms |
  | Solo con ventas | 0,3 ms |
  | Ventas de la página | 0,4 ms |
  | Últimas 8 | 0,4 ms |

- **Respuesta de la página entera** en el servidor de desarrollo (`curl`, `next dev`, con compilación al vuelo):

  | Página | Tiempo |
  |---|---|
  | `/tendencias` | 1,1–1,8 s según el orden |
  | `?ver=ventas` | 0,7 s |
  | `/descubrir` (referencia, mismo momento) | 1,6 s |
  | `/mercado` (referencia, mismo momento) | 2,0 s |

  Casi todo ese tiempo es del modo de desarrollo, no de la base. No lo he medido con `next build` + `next start`.
- **El índice** lo crea `asegurarIndice()` en la primera visita (`CREATE INDEX IF NOT EXISTS`), no una migración, porque `lib/dbcore.mjs` lo está tocando otra tarea. **Pendiente:** pasarlo a una migración numerada.

## Datos (regla 3)
- Solo ventas cerradas en la web: `listings` con `status = 'sold'` y `sold_at`. No usa eBay, no estima nada y no simula historial.
- Hoy la base local tiene **76 ventas de 28 modelos**, todas de las cuentas de la semilla, y la página avisa de que son «datos de ejemplo». En la entrega anterior eran 88 de 40: la semilla o la base han cambiado entre medias por otra tarea. No he tocado las ventas.
- **Despliegue nuevo:** según `docs/publicar.md` (paso 4) y `scripts/base-produccion.mjs`, la base de producción se crea con el catálogo y comprueba que hay 0 usuarios y 0 anuncios. `npm run db:seed` y `db:setup` están prohibidos ahí y la web se niega a arrancar si encuentra las cuentas de ejemplo. Por tanto **nace sin ventas**: todos los modelos salen «Sin ventas todavía», no aparece el bloque de últimas ventas y la pestaña dice «Aún no hay ventas.». Solo la base local de desarrollo lleva la semilla.

## Cómo se ha comprobado (11 dic 2026, 18:00–18:40)
- `npx tsc --noEmit`: sin errores (dos pasadas, antes y después de mis cambios).
- `node tools/i18n-check.mjs`: 1.639 frases y 0 sin traducir.
- `node --test pruebas/auto/mercado-valores.test.mjs`: 8/8 pasan. Cubren el agregado (y que use el índice), los cinco órdenes, que al paginar de 2, 3, 4 o 5 en 5 no se repita ni se salte ningún modelo en el paso entre tramos, «Solo con ventas» y alcance, las ventas de una página, las últimas ventas y el recuento, y el minigráfico.
- **En el servidor de desarrollo** (todas responden 200):
  - Órdenes y filtros: los cinco órdenes, la página 2 y la 1.700, solo con ventas, búsqueda, fabricante, color con solo ventas y la pestaña de ventas.
  - Página 1: 48 tarjetas (28 con ventas y 20 sin ventas), 6 minigráficos (los 6 modelos con 9 ventas; los demás tienen 1), 48 enlaces al historial, 8 últimas ventas y el aviso de ejemplo.
  - Búsqueda sin resultados con solo ventas: sale el mensaje vacío.
- **El historial abre para un modelo sin ventas de cada fabricante:** Hot Wheels, Matchbox, Tomica, Mini GT, Maisto, Tarmac Works, M2 Machines, Inno Models y Majorette. Todos dan 200, «Aún no hay ventas registradas» y ningún gráfico.
  - Uno con ventas de Hot Wheels y otro de Matchbox: 200, con gráfico.
  - La ficha de los 11 enlaza a su historial.
- **Capturas** con un Chrome sin ventana propio (puerto 9351), sin desbordamiento horizontal:
  - `capturas/valores-1280-noche.jpg`
  - `capturas/valores-390-dia.jpg`
  - `capturas/valores-1280-dia-mas-ventas.jpg`, con los minigráficos.
- **No lanzado** (lo pasa el gestor): `next build` y `npm test`.
- Fuentes: ninguna externa. Solo el código, `docs/publicar.md` y la base local.

## Archivos
- **Nuevos de esta tarea:**
  - `lib/mercado-valores.mjs`
  - `components/Minigrafico.tsx`
  - `pruebas/auto/mercado-valores.test.mjs`
  - `trabajo/historial/capturar-valores.mjs`
- **Con cambios:**
  - `app/tendencias/page.tsx`
  - `app/estilos/historial.css` (bloque `.mv-*`)
  - `lib/i18n/en/historial.ts`
  - `docs/arquitectura.md` §4.13
  - este archivo
- **Sin tocar:** `lib/market.ts`, `lib/dbcore.mjs`, la portada, `/novedades`, vender y los filtros de `/mercado`.

## Sin verificar
- El tiempo con `next build` + `next start` (solo está medido en desarrollo y a nivel de consulta).
- Desempate cuando dos ventas del mismo modelo tienen exactamente el mismo `sold_at`: SQLite toma el precio de una de las dos.
- Las clases `.mv-foot`, `.mv-fig`, `.mv-spark` y `.mv-ult` comparten prefijo con la app móvil (`.mv-app` en `movil.css`), aunque hoy no coinciden en ningún nombre.
- En inglés solo está comprobado que todos los textos tienen traducción. La página no se ha visto en inglés.
- El nombre del menú en inglés sigue siendo «Price trends».
- Solo se ha probado en Chrome.
- La foto de las tarjetas sale con la silueta de reserva en Chrome sin ventana, igual que en el resto de la web.
