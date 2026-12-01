# Auditoría de diseño y front-end desde el cliente — Garaje 1:64

Fecha: 1 de diciembre de 2026. Complementa a `auditoria-ux.md` (fricción en las tareas). Aquí la pregunta es
otra: **qué quiere ver y sentir un coleccionista**, y si el diseño y el front-end se lo dan.

Método: se formularon las preguntas que se hace el cliente en cada momento, se contrastó cada una con la app
en escritorio y a 375 px, y se construyó la respuesta. No ha habido coleccionistas reales delante: las
respuestas son hipótesis razonadas, no resultados de investigación.

## 1. Las preguntas del coleccionista

### «¿Cómo quiero ver mi garaje?»

| Pregunta | Qué había | Respuesta aplicada |
|---|---|---|
| Al abrirlo, ¿qué veo primero? | Un gráfico y un panel de cifras; los coches, tras hacer scroll. En móvil, ninguno en la primera pantalla. | Banda de resumen compacta y los coches justo debajo. En móvil el gráfico se oculta. |
| ¿Se parece a mi vitrina? | Tarjetas grandes con botones «Vender / Editar»: parecía un panel de gestión. | **Vista Vitrina** (por defecto): rejilla densa donde manda la foto, con nombre, año y valor. 5 por fila en escritorio, 3 en móvil. La vista **Detalle** conserva las tarjetas con acciones. |
| ¿Cómo la ordeno como yo la ordeno? | Solo orden por un campo. | **Agrupar** por serie, año o tipo, con nº de coches y valor por grupo; filtro por tipo (Redline, Premium…) con recuento. |
| ¿Cuál es mi mejor pieza? | No se decía. | «Tu pieza más valiosa» en el resumen, con enlace. |
| ¿Qué me falta para completar una serie? | No existía; es el motor de cualquier colección. | Pestaña **Mis series**: progreso «8 de 10» con barra, valor que tienes y cuántos faltan. Al entrar en una serie, el catálogo marca en verde los que tienes. |
| ¿Dónde veo un coche mío con sus datos? | La pantalla «Editar» era solo un formulario. | **Mi coche**: foto grande, valor, lo que pagaste y la diferencia, y acceso a venderlo. |

### «¿Cómo quiero encontrar coches nuevos?»

| Pregunta | Qué había | Respuesta aplicada |
|---|---|---|
| No sé qué buscar: ¿por dónde empiezo? | Un buscador y una rejilla de 5.700 modelos. | **Explorar** al abrir el catálogo: lo último (novedades del año, anunciados, Treasure Hunts, Red Line Club), por marca o saga, por época y las series del año. |
| ¿Qué ha salido este año? | Había que saber filtrar por año. | «Novedades 2026» en la portada y en Explorar (un coche por modelo, lo último primero). |
| Lo quiero pero no lo tengo: ¿dónde lo apunto? | En ningún sitio. | **Lista de deseos**: corazón en cada tarjeta y en la ficha. La lista dice cuáles están a la venta y desde qué precio. Al añadirlo al garaje o comprarlo, sale de la lista. |
| ¿Hay algo para mí? | La portada era igual para todos. | Portada personal: lo que deseas y ya se vende, lo que te falta de tus series más avanzadas y más versiones de modelos que ya tienes. |
| Este coche, ¿de qué serie es y cuántos tengo? | Solo el nombre de la serie. | En la ficha: «Serie de 10 versiones · tienes 8 →». |
| ¿Busco por época? | Solo año exacto. | Filtro por década. |

### «¿Me fío y me apetece volver?»

| Pregunta | Qué había | Respuesta aplicada |
|---|---|---|
| ¿Se ve cuidada? | Fotos altas (blísteres) estiraban su tarjeta y rompían la rejilla. | La foto ya nunca cambia el tamaño de la tarjeta. |
| ¿Tiene identidad en la pestaña del navegador? | Sin icono. | Icono propio. |
| Si algo falla, ¿pierdo mis coches? | Pantalla de error genérica. | Página de error que tranquiliza y permite reintentar. |
| ¿Funciona con una mano? | Las filas de filtros ocupaban varias líneas en móvil. | Filas de filtros y atajos con desplazamiento horizontal; sin desbordes de página a 375 px. |

## 2. Front-end: estado

- **Tiempos de servidor** (desarrollo, local): portada 0,36 s, catálogo 0,37 s, ficha 0,23 s, mercado 0,91 s.
- **Mercado**: es la página más lenta y pesada (hasta 120 anuncios de una vez, ~300 KB de HTML). Pendiente paginar.
- **Imágenes**: se piden en miniatura (360–420 px) y solo las primeras filas cargan de inmediato. Siguen enlazadas desde la wiki: no controlamos ni su disponibilidad ni su encuadre.
- **JavaScript de cliente**: mínimo (navegación, botones + y corazón, filtros, diálogos). El resto es HTML del servidor y funciona sin JS, salvo esos botones.
- **Sin medir**: Core Web Vitals reales, compilación de producción y lector de pantalla.

## 3. Lo que no es «perfecto» todavía

1. **Las fotos son el límite del diseño.** Son de la comunidad: fondos, luces y encuadres distintos, y algunas en blíster. Una vitrina de verdad necesita fotos propias o recortadas con fondo uniforme. Es lo que más mejoraría el aspecto.
2. **«Serie» cuenta versiones, no coches**: los cambios de color cuentan aparte y algunas series de la wiki vienen partidas («Car Culture: Team Transport / #12»). Completar al 100 % es más difícil de lo que un coleccionista espera.
3. **Marcas por texto**: «Por marca» busca la palabra en el nombre («Chevy» no incluye «Chevrolet»). Falta un campo de marca real.
4. **Deshacer** tras el alta rápida y **alertas** cuando un deseo sale a la venta.
5. ✅ **Garaje público compartible** (hecho). Cada usuario decide si su garaje es público; por defecto es privado. La página `/u/usuario` enseña la vitrina, el valor estimado total y sus anuncios, nunca lo pagado ni las notas. Un garaje privado responde 404 a los demás. El nombre del vendedor enlaza a su garaje si es público. Pendiente: imagen de vista previa al compartir el enlace y elegir si se muestra el valor.
6. **Mercado**: paginación y filtrar por «lo que deseo».
7. **Clasificación de monster trucks** con algunos casos mal puestos (ver `auditoria-ux.md`).

## 4. Cómo se comprobó

En el navegador, con la cuenta demo (ahora con tres series a medias y 8 deseos, 4 de ellos a la venta): garaje
en vitrina y agrupado por tipo, pestañas de series y deseos, portada personal, explorador del catálogo, serie
con progreso, guardar y quitar un deseo, ficha y «Mi coche»; garaje, catálogo y portada a 375 px sin desborde
horizontal. Sin errores de consola y `tsc --noEmit` limpio. Las páginas públicas responden 200 sin sesión.

Sin probar: el corazón y el + sin sesión (redirección al login), el botón «Lo quiero» de la ficha, guardar en
«Mi coche», la vista Detalle del garaje tras el rediseño y la página de error.

## 5. Coches sin fondo y camino al 3D (1 dic 2026)

**Objetivo del producto**: que en el garaje todos los coches se vean igual —solo el coche, mismo fondo— y,
más adelante, como modelos 3D que se puedan girar y ver por debajo.

### Lo que hay hecho

- **Recorte automático en el navegador.** Al ver un coche, su foto se recorta en el dispositivo del usuario
  (modelo U²-Net pequeño, ~0,7 s por foto la primera vez) y se guarda en el propio dispositivo. Los recortados
  se muestran sobre un mismo plató oscuro, encuadrados igual y con sombra. Vale para garaje, catálogo, ficha,
  mercado y garaje público.
- **Foto propia.** En «Mi coche» se puede subir una foto: se le quita el fondo (modelo de más calidad) y pasa a
  ser la imagen de ese coche en el garaje, también en el público. Es la única vía para tener fotos buenas y
  con derechos claros.
- **Fallos controlados.** Si el recorte no es fiable (blísteres, fondos recargados), se deja la foto original.

### Por qué no se han preprocesado las 48.000 fotos

La wiki protege sus imágenes con un muro anti-bots (Cloudflare): un script no puede descargarlas, y no se ha
intentado saltarlo. Un navegador real sí las carga, por eso el recorte se hace en el de cada usuario. Consecuencias:
la primera visita a cada página tarda en «limpiarse», y cada dispositivo repite el trabajo. Alternativas reales:
pedir permiso o un volcado a Fandom, o construir el fondo de fotos con las que suben los usuarios.

### Límites conocidos

- Solo hay una foto por versión en el catálogo: no hay «mejor foto» que elegir salvo la propia.
- Los coches en blíster se recortan con su envase o no se recortan.
- Reflejos y sombras duras a veces se quedan pegados al coche.

### 3D: qué hace falta

No existen modelos 3D de estos coches. Hay que generarlos, y hay tres vías:

| Vía | Qué da | Coste |
|---|---|---|
| IA a partir de **una** foto (local, con la RTX 3060 del equipo) | Modelo girable; la cara oculta y los bajos son inventados | Gratis; instalación de ~10 GB; ~1 min por coche |
| IA de pago (Meshy, Tripo…) | Algo más de calidad, mismo límite con los bajos | Del orden de décimas de euro por coche |
| Fotogrametría: 20–40 fotos del coche real alrededor | Modelo fiel, bajos incluidos | Trabajo del usuario por cada coche |

**Decidido (1 dic 2026): IA local a partir de una foto.** Piloto hecho:

- «Mi coche» tiene un bloque **Modelo 3D**: lo pide, sigue la generación y lo muestra en un visor que se gira
  con el dedo o el ratón, sin límite vertical (se ve por debajo). Los coches con modelo llevan la marca «3D»
  en la vitrina.
- El generador es TripoSR en la GPU local (`tools/3d/`): unos 12 s por coche con el postproceso y 4 GB de VRAM. Va como
  proceso aparte (`npm run 3d:worker`); si no está en marcha, la app lo dice.
- Cinco coches del garaje demo generados para valorar la calidad.

**Calidad, primera versión**: el lado fotografiado se reconocía; el oculto y los bajos salían blandos y
desvaídos, y algún coche quedaba inclinado (el Porsche Carrera 10, fotografiado desde arriba).

**Mejora de calidad (misma fecha)**, en `tools/3d/postprocess.py` y `worker.py`:

- **Simetría**: se busca el plano de simetría del coche y el lado que la foto no enseñaba se reconstruye
  como espejo del que sí. Los dos lados quedan con el mismo detalle.
- **Nivelado**: con ese plano y el eje largo el coche se endereza, aunque la foto estuviera hecha desde arriba.
- **Color**: el modelo salía desvaído por un error de espacio de color (sRGB tratado como lineal). Corregido.
- **Superficie**: suavizado para quitar abolladuras, y acabado de pintura con brillo en el visor.

Resultado en los cinco coches de prueba: todos simétricos (error de simetría ~0,6 %), nivelados y con el
color de la foto. Coste: unos 12 s por coche en vez de 6.

**Lo que sigue sin ser real**: los bajos, el frontal o la trasera que no salgan en la foto, y los textos de
los laterales, que en el lado reconstruido quedan en espejo. Los detalles finos (parrillas, llantas) siguen
siendo blandos. No es una réplica: es una recreación.

**Pendiente**: visor en la ficha pública y en el garaje público, generar en lote todo un garaje, textura
horneada en vez de color por vértice, y decidir si se pasa a fotogrametría para los coches importantes.
Cuando el coche no tiene foto propia, el modelo sale del recorte de la foto de la wiki (CC BY-SA): al
publicarlo habría que mantener la atribución.

### 3D aparcado (1 dic 2026)

Tras ver el resultado mejorado, la calidad sigue sin ser suficiente para enseñarla. Se buscó si existían
modelos ya hechos: no hay biblioteca oficial (la app Hot Wheels id cerró en 2023) y en Sketchfab hay unos
360 modelos descargables, 33 de ellos escaneos del juguete real, con licencias declaradas por quien los sube
y sin revisar. Frente a 48.000 coches, es menos del 1 %.

Decisión: el 3D queda oculto tras `FEATURE_3D=1` y el generador parado. La vista estándar es la foto sin fondo.
Si se retoma, las vías con sentido son la fotogrametría hecha por el usuario y los escaneos reales existentes.
