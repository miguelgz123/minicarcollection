# Investigación de diseño: análisis

Fecha: 2 de diciembre de 2026. Cuatro líneas de investigación: guías de diseño (17), webs B2C (20), marcas de coches (30) y marketplaces (38). La lista de páginas con enlace está aparte, en `investigacion-diseno-enlaces.md`.

## Cuánto fiarse de esto

- Los agentes leyeron texto y estructura, no vieron las páginas. Colores, tipografías y movimiento vienen de fuentes secundarias o de conocimiento general.
- Muchas portadas rechazaron la lectura automática: casi todos los marketplaces, 8 de las 20 B2C y 13 de las 30 de coches.
- Lo más sólido: las guías (leídas en la fuente), la estructura de portadas y fichas que sí cargaron (Hermès, Nike, Airbnb, Bang & Olufsen, Sonos, Porsche, Lamborghini, Polestar, Koenigsegg, Genesis, Pagani, Ford) y los datos de tamaño.
- Lo más débil: valores exactos de color y tamaño de letra de marcas de lujo, y el detalle de interfaz de los marketplaces.
- Conviene que mires tú la lista de enlaces antes de dar por buena ninguna conclusión visual.

## Conclusión principal

Las cuatro líneas coinciden: lo que se percibe como lujo es contención y sistema, no ornamento.

Las webs de lujo (Hermès, Louis Vuitton, Chanel, Rolex, Aesop, Rolls-Royce, Bugatti, Polestar) comparten:

- **Paleta casi sin color.** Dos o tres neutros y, como mucho, un acento usado en un único sitio. Rolls-Royce y Bugatti no usan ninguno; Lamborghini reserva el oro al botón principal; el naranja de Hermès no aparece en la interfaz.
- **Una sola familia tipográfica, sans, en peso ligero o normal.** El énfasis viene del tamaño y del espacio, no de la negrita. La serif es rara (Mercedes, Bugatti para texto).
- **Titulares más pequeños de lo esperado** en moda y cosmética (24–32 px); enormes solo en deporte y coches.
- **Interfaz plana.** Esquinas rectas, sin sombras, sin degradados, filetes de 1 px. La profundidad la pone la fotografía.
- **Botón fantasma o rectángulo sobrio**, con verbos de descubrimiento ("Descubrir", "Configurar"), nunca urgencia.
- **Poca densidad** en portada: 4–6 bloques, mucho aire, ningún mensaje promocional.
- **Fotografía uniforme.** Mismo fondo, mismo ángulo y misma escala en toda la rejilla.

Las guías dicen lo mismo por otra vía: lo que produce sensación de calidad es la coherencia de escalas, el microacabado (cifras tabulares, radios concéntricos, cero saltos de maquetación), la rapidez y la ausencia de errores. Ninguna guía consultada respalda degradados, brillos o efectos de cristal como señal de calidad.

## Qué implica para el diseño actual

El acabado actual acierta en unas cosas y va contra la evidencia en otras.

Acierta:
- Fondo negro cálido (el lujo de coches va sobre negro; Aesop usa crema en vez de blanco puro, misma idea).
- Esquinas casi rectas.
- Etiquetas pequeñas en mayúsculas espaciadas (Rolex, Chanel, Ferrari, Rolls-Royce, Bugatti).
- Un único color de acento.

Va en contra:
- **Degradado dorado en botones, brillos al pasar el ratón y elevación de tarjetas.** Las referencias son planas. Es el punto que más aleja del lujo real.
- **El latón aparece en demasiados sitios** (botones, precios, bordes, líneas, estados activos, casillas). En las referencias el acento vive en una sola función.
- **Serif de alto contraste para todo** (titulares, nombres de coche, precios). Las marcas de coche y casi todo el lujo usan sans; una serif como Playfair empuja hacia "joyería" o "editorial", no hacia "automóvil".
- **Fotos con fondos mezclados** (peana clara y fondo oscuro conviviendo). La uniformidad de fotografía es el recurso más repetido de toda la investigación y hoy es la mayor debilidad visual.

## Ideas por área

### Tipografía
- Una familia sans para todo, con dos o tres pesos. Opción intermedia: sans para interfaz y cifras, y la serif solo en titulares editoriales de portada.
- Cifras tabulares en precios y tablas.
- Monoespaciada para datos técnicos (Bugatti): encaja con números de serie, año y referencia de un modelo.
- Cuerpo de 16 px o más; líneas de 45–75 caracteres.

### Color
- Acento solo en la acción principal. Precios en el color del texto, grandes, sin dorado.
- Verde y rojo solo para subidas y bajadas de precio.
- En tema oscuro, superficies elevadas más claras que el fondo, no más oscuras, y fondo nunca negro puro.
- Contraste mínimo de 4,5:1 en texto; comprobar el gris de texto secundario sobre el negro cálido.

### Ficha de coche (lo que enseñan las marcas de coches)
- **Tres o cuatro cifras grandes junto al nombre**, con etiqueta mínima (Porsche, Lamborghini, Polestar). Para un coche de colección: año, serie, número en la serie, precio más bajo.
- Ficha completa en segundo nivel, como lista etiqueta–valor agrupada, sin rejilla visible (Porsche).
- Secciones numeradas tipo documento técnico (Koenigsegg).
- El coche grande, sobre fondo liso, en tres cuartos.

### Mercado (lo que enseñan los verticales de coleccionismo)
- El modelo de Paddock (ficha canónica + ofertas) es el mismo de Cardmarket, TCGplayer, Discogs y BrickLink. Está bien planteado.
- **Cabecera de mercado sobre la tabla de ofertas**: desde, última venta, tendencia. Sin precios estimados: solo datos reales, que es lo que ya está decidido.
- Fila de oferta: vendedor, reputación con volumen y antigüedad, país, estado normalizado, precio, envío. Ordenada por precio, con filtros por estado y tipo de vendedor.
- Estado del artículo siempre normalizado, nunca texto libre.
- Colección y lista de deseos como motor de retención (Discogs, BrickLink).
- Hay un hueco claro: los verticales con mejores datos (Cardmarket, Discogs, BrickLink) son los menos cuidados visualmente. "Datos de Cardmarket con acabado de GOAT" es una posición libre.

### Tarjetas y listados
- Foto primero, precio como dato de más peso, y una sola señal extra. Favorito sobre la foto.
- Tarjeta sin caja ni sombra (lujo) o con filete de 1 px (Aesop).
- Varias miniaturas por artículo y filtros aplicados siempre visibles (Baymard).
- Buscador como campo visible, no como icono: en un catálogo grande manda la convención de marketplace, no la de lujo.

### Confianza
- Lo que más pesa es la protección al comprador, no las estrellas. Sin pagos todavía, toca apoyarse en reputación con volumen y antigüedad, perfiles completos e hitos de ventas (Cardmarket).
- Costes y condiciones visibles antes de comprometerse.
- Cero erratas y enlaces rotos: degradan la credibilidad más que cualquier decisión estética.

### Movimiento y rendimiento
- Transiciones de 70–400 ms, solo opacidad y transformación; nada que el usuario note a menudo.
- Esqueletos con las dimensiones finales; sin saltos de maquetación.
- Respuesta por debajo de 400 ms; LCP ≤ 2,5 s.

### Qué evitar
- Urgencia artificial, cuentas atrás, ventanas emergentes (Temu fue sancionada; Nespresso pierde percepción de lujo por ello).
- Ficha saturada de cifras sin jerarquía (crítica recurrente a StockX).
- Guardar o seguir escondido.

## Tensión a resolver

Lujo y marketplace tiran en direcciones opuestas en tres puntos:

| | Lujo | Marketplace |
|---|---|---|
| Buscador | Icono | Campo dominante |
| Precio | Pequeño o ausente | Dato principal |
| Densidad | Mínima | Alta |

Las referencias que mejor lo reconcilian son Apple, Bang & Olufsen, Teenage Engineering, GOAT, Chrono24 y Porsche: transaccionales, con paleta y tipografía de lujo. La salida razonable es portada y ficha con código de lujo, y catálogo, mercado y garaje con densidad de herramienta pero el mismo sistema.

## Dónde discrepan las fuentes

- Tamaño de cuerpo: 14 px (sistemas de aplicación) frente a 16–19 px (lectura).
- Profundidad: tono (Material), sombras en capas (Vercel) o plano (lujo, GOV.UK).
- Filtros horizontales: Baymard los desaconseja con muchos tipos de filtro; la moda los usa.
- Duración de animaciones: hasta 700 ms (Carbon) frente a menos de 400 ms (Doherty, Vercel).
