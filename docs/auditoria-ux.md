# Auditoría de UX y plan de mejora — Garaje 1:64

Fecha: 1 de diciembre de 2026. Alcance: las 11 pantallas del MVP, en escritorio (≈1280 px) y móvil (375 px),
recorridas con sesión iniciada (cuenta demo) y sin sesión. Método: recorrido de las cuatro tareas principales
(guardar mi colección, buscar un coche, consultar precios, comprar/vender), revisión heurística y revisión del
código de cada pantalla.

Gravedad: **A** bloquea o estropea una tarea principal · **B** fricción clara · **C** pulido.
Estado: ✅ aplicado · ⏳ pendiente (ver «Lo que queda»).

## 1. Hallazgos

### Guardar mi colección (tarea nº 1)

| # | G | Problema | Solución | Estado |
|---|---|----------|----------|--------|
| 1 | A | Añadir un coche exigía abrir su ficha, rellenar un formulario y acabar en el garaje, perdiendo la búsqueda. Registrar 50 coches eran ~200 clics. | Botón **+** en cada tarjeta: añade sin salir de la página y conserva el scroll. | ✅ |
| 2 | A | El catálogo no indicaba qué coches ya tenía. | La tarjeta muestra **✓ N** en verde si está en tu garaje. | ✅ |
| 3 | A | **✕** borraba el coche al instante, sin confirmar, y retiraba su anuncio en silencio. | Se quita desde «Editar», con diálogo que avisa del anuncio activo. | ✅ |
| 4 | A | No se podía corregir un coche guardado (estado, unidades, precio pagado): había que borrarlo y volver a añadirlo. | Pantalla «Editar» por coche, con nota libre. | ✅ |
| 5 | B | Sin búsqueda dentro del garaje; con 45 coches ya cuesta encontrar uno. | Buscador propio (nombre, serie, color, año) que respeta el orden. | ✅ |
| 6 | B | Se veía lo pagado, pero no la ganancia o pérdida de cada coche. | Línea «Pagado X · +Y €» por coche. | ✅ |
| 7 | B | Tras añadir desde la ficha te llevaba al garaje. | Te quedas en la ficha, con confirmación y enlace al garaje. | ✅ |
| 8 | C | Garaje vacío: una frase sin botón. | Explicación + botón «Buscar mis coches». | ✅ |

### Buscar

| # | G | Problema | Solución | Estado |
|---|---|----------|----------|--------|
| 9 | A | Las fotos de la primera fila se cargaban en diferido y a veces la rejilla aparecía en blanco hasta hacer scroll. | Las 8 primeras cargan de inmediato; el resto muestra un brillo de «cargando». | ✅ |
| 10 | B | Cambiar año, tipo u orden no hacía nada hasta pulsar «Filtrar». | Los desplegables y la casilla se aplican al cambiarlos. | ✅ |
| 11 | B | No se veía qué filtros estaban activos ni cómo quitar uno solo. | Fichas de filtros activos con ✕ y «Limpiar todo». | ✅ |
| 12 | B | «318 resultados» sin posición en la lista. | «1–48 de 318 versiones». | ✅ |
| 13 | B | Sin resultados: mensaje seco. | Consejo (nombres en inglés), quitar el último filtro y búsquedas de ejemplo. | ✅ |
| 14 | C | «Solo con foto» salía con la casilla encima del texto. | Casilla y texto en línea, más grande. | ✅ |
| 15 | C | Mercado: tope silencioso de 120 anuncios y sin «quitar filtros». | Aviso del tope y enlace para limpiar. | ✅ |

### Comprar y vender

| # | G | Problema | Solución | Estado |
|---|---|----------|----------|--------|
| 16 | A | «Comprar» ejecutaba la compra con un solo clic, sin resumen ni vuelta atrás. | Diálogo de confirmación con coche, vendedor y precio. | ✅ |
| 17 | A | Retirar un anuncio tampoco pedía confirmación. | Diálogo que aclara que el coche sigue en tu garaje. | ✅ |
| 18 | B | Sin sesión, «Comprar» te mandaba al login sin explicarlo. | El botón dice «Entra para comprar por X» y el login explica el motivo. | ✅ |
| 19 | B | Al poner precio solo veías el valor estimado. | Guía con valor estimado, anuncio más barato y última venta. | ✅ |
| 20 | B | «Añadir al garaje» y «Vender uno» estaban juntos dentro del mismo formulario. | Acciones separadas; «Vender este coche» fuera del formulario. | ✅ |
| 21 | C | Formularios sin «Cancelar» ni estado de envío (doble clic = doble alta). | Botones que se desactivan mientras envían, y «Cancelar». | ✅ |

### Navegación y orientación

| # | G | Problema | Solución | Estado |
|---|---|----------|----------|--------|
| 22 | A | En móvil el menú se cortaba y había que desplazarlo en horizontal; «Ventas» quedaba oculto. | Barra de navegación inferior con iconos. | ✅ |
| 23 | B | El menú no marcaba en qué sección estás. | Sección activa resaltada (y `aria-current`). | ✅ |
| 24 | B | Todas las pestañas del navegador se llamaban igual. | Título propio por página y por coche. | ✅ |
| 25 | B | Cerrar sesión era un botón «demo ⏻»: parecía el perfil y cerraba al tocarlo. | «@usuario» enlaza al garaje; «Salir» es un enlace aparte. | ✅ |
| 26 | B | La portada era la misma con y sin sesión. | Con sesión: resumen de tu garaje y accesos directos. Sin sesión: «Crear mi garaje gratis». | ✅ |
| 27 | B | Para probar la demo había que buscar la contraseña en el README. | Botón «Entrar con la cuenta demo» (solo en local). | ✅ |
| 28 | C | Sin página 404 propia. | Página con salidas al catálogo y al mercado. | ✅ |

### Accesibilidad y móvil

| # | G | Problema | Solución | Estado |
|---|---|----------|----------|--------|
| 29 | B | En móvil la rejilla era de una columna: un coche por pantalla. | Dos columnas por debajo de 560 px. | ✅ |
| 30 | B | Las tablas (ventas, tendencias) desbordaban la pantalla en móvil. | Desplazamiento horizontal dentro de la tabla. | ✅ |
| 31 | B | Buscadores sin etiqueta accesible; avisos sin `role`. | `aria-label` en todos; avisos con `role="status"`/`alert`. | ✅ |
| 32 | B | Sin enlace «Saltar al contenido»; botones pequeños (28 px). | Enlace de salto; mínimo 36 px en móvil. | ✅ |
| 33 | C | Importes de 4 cifras sin separador («2216,60 €»). | «2.216,60 €» en toda la app. | ✅ |

## 2. Lo que queda (siguientes iteraciones)

Por orden de impacto:

1. ✅ **Agrupar el catálogo por modelo** (hecho). «Camaro» devolvía 1.155 versiones sueltas; ahora muestra 63
   modelos con su número de versiones, años y rango de precio, y al entrar en uno se ven sus versiones. El
   conmutador «Por modelo / Todas las versiones» permite volver a la lista plana.
   ✅ **Separar lo que no son coches** (hecho). El catálogo abría con «Fingerboard» y «Grave Digger». Cada
   entrada lleva ahora una clase: coche 1:64 (48.459), monster truck (4.328) u otro producto (3.617: skates,
   otras escalas, naves, aviones…). El catálogo muestra coches por defecto, con un desplegable para las otras
   clases y un aviso cuando la búsqueda tiene resultados fuera. La clase se deduce de los textos de la wiki
   (`lib/kind.mjs`), no es un dato oficial: quedan casos sueltos mal clasificados, por ejemplo «Grave Digger
   Grain» sigue entre los coches.
2. **Deshacer el alta rápida.** El + añade al instante; si te equivocas hay que ir a «Editar». Falta un «Deshacer».
3. **Lista de deseos y alertas de precio**: es el gancho de retorno que tienen Cardmarket y Collectr.
4. **Garaje público compartible** (`/u/usuario`) y perfil del vendedor con sus ventas.
5. **Gráfico interactivo**: rango (3 m / 1 a / todo) y valor al pasar el dedo; hoy solo hay `title` por punto.
6. **Errores de formulario junto al campo** y conservando lo escrito (hoy van arriba y el registro se vacía).
7. **Autocompletado en el buscador** de la cabecera y filtro por color.
8. **Fotos en blíster**: marcar cuáles lo son y preferir la del coche suelto cuando existan ambas.

## 3. Cómo se comprobó

En el navegador, sobre `localhost:3210`: alta rápida desde el catálogo, filtros automáticos, búsqueda y edición
en el garaje, quitar un coche con confirmación, diálogo de compra (abierto y cancelado, sin comprar), guía de
precio al vender, cierre de sesión, login contextual y entrada demo, y catálogo, garaje y ventas a 375 px.
Sin errores de consola y con `tsc --noEmit` limpio.

Sin probar: guardar cambios en «Editar» (la pantalla se abrió, no se envió), publicar un anuncio con el
formulario nuevo, el alta rápida sin sesión (redirección al login), el registro, lector de pantalla y usuarios reales.
