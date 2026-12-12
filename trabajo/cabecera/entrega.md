# Cabecera de escritorio con iconos (tema Ferrari) · 2026-12-10

## Qué se ha hecho
La barra `.fe-top` de escritorio queda en este orden:
- **Visitante:** logo y nombre (enlazan a /), casa (/), «Novedades», «Descubrir» y la lupa. A la derecha: tendencias (/tendencias, «Mercado de valores»), carrito (/mercado), «Entrar», «Crear cuenta» y el cambio día/noche.
- **Con sesión:** lo mismo hasta la lupa. A la derecha: tendencias, carrito, «Mi garaje» (icono de puerta de garaje a medio abrir, /garaje), el icono de usuario que abre el menú (con el globo de no leídos) y día/noche.
- «Vender» y el botón «Garaje» salen de la barra de escritorio. «Vender un coche» pasa a ser la primera línea del desplegable del usuario, y el garaje sigue fuera de ese desplegable en escritorio.
- Los iconos son SVG en línea de estilo Feather/Lucide, todos de 22 px y trazo 1,7. Están en `components/estilos/iconos.tsx`, sin dependencias, y `parts.tsx` los reexporta: `parts.tsx` importa la base de datos y los componentes de cliente (Modo, UserMenu) no pueden importarlo.
- Cada control que solo tiene icono lleva `aria-label` y `title` pasados por `t()`, y `aria-current` cuando está activo (en ese caso se subraya en rojo).

### Buscador dentro de la barra (corrección de Miguel, 18:30)
- Al pulsar la lupa, el campo aparece **dentro de la barra**, a la derecha de la lupa, y crece hacia la derecha con una animación de anchura de 0,22 s (sin animación si el sistema pide `prefers-reduced-motion`). Mide como mucho 340 px y encoge si hay menos hueco.
- El contenedor `.fe-busca` ocupa siempre el hueco libre entre «Descubrir» y los iconos de la derecha, así que al abrir el buscador nada se mueve.
- El campo va en el tono de la barra: sin caja, texto blanco, una línea inferior fina (más gruesa con el foco) y el placeholder «Modelo o marca…».
- No se abre ningún panel ni capa. Las sugerencias (hasta 6 modelos, más «Ver los N modelos que coinciden →» si hay más) salen en una lista compacta pegada debajo del campo y del mismo ancho, solo cuando hay resultados.
- Intro lleva a `/descubrir?q=…`, que es la página de resultados que ya usaba el buscador. `/buscar` es solo la ruta que devuelve las sugerencias en JSON. Con una sugerencia marcada con las flechas, Intro abre ese modelo.
- Teclado y cierre:
  - Al abrir, el foco va al campo.
  - Esc lo cierra y devuelve el foco a la lupa.
  - Un clic fuera con el campo vacío lo cierra y devuelve el foco a la lupa; si el clic cae en un enlace u otro control, el foco se queda allí. Con texto escrito, el clic fuera solo esconde la lista.
  - «/» y Ctrl/⌘+K lo abren.
  - Pulsar la lupa con el campo abierto busca si hay texto y lo cierra si está vacío.
- Accesibilidad:
  - La lupa lleva `aria-expanded` y `aria-controls`.
  - El campo lleva `role="combobox"`, `aria-autocomplete="list"`, `aria-expanded`, `aria-controls` y `aria-activedescendant`.
  - La lista es un `listbox` con `option`.
  - Un `role="status"` oculto avisa cuando no hay ningún modelo.
- El panel antiguo a todo el ancho (`.e-find`) ya no se usa en ningún sitio: solo lo usaba la cabecera. Sus estilos siguen en `chrome.css`, sin uso.
- Para dejar al campo unos 200 px como mínimo, el nombre de la marca se oculta por debajo de 1200 px de ancho (antes era por debajo de 1080).

Archivos: `components/estilos/{chrome.tsx, iconos.tsx (nuevo), parts.tsx, Modo.tsx, Menu.tsx, Buscador.tsx, UserMenu.tsx, cuenta-links.ts}`, `app/estilos/mercado.css` y `lib/i18n/en/estilos.ts` («Mercado de valores» → «Price trends», «Modelo o marca…» → «Model or brand…»). Pruebas: `trabajo/cabecera/prueba-barra.mjs`, el auxiliar `prueba-punto.mjs` y `capturas/`.

**Móvil (≤860 px):** el logo y, a la derecha, la lupa, el icono de tendencias y «Vender» en rojo. Al pulsar la lupa, tendencias y «Vender» se apartan mientras el buscador está abierto, y el campo crece desde la lupa hasta el borde derecho (unos 300 px en un móvil de 390 px, con letra de 16 px para que iOS no amplíe la página). Las sugerencias salen igual que en escritorio. Al cerrar vuelve todo. TabBar no se ha tocado.

## Cómo se ha comprobado
- `npx tsc --noEmit`: 0 errores.
- `node tools/i18n-check.mjs`: 1467 traducidas, 0 sin traducir.
- `npm test`: 121/121.
- `npx next build`: compilado correctamente y 48/48 páginas.
- `prueba-barra.mjs` con Chrome sin ventana contra el servidor de desarrollo, a 1080, 1201, 1280, 1440 y 390 px:
  - La barra no desborda en ningún ancho, ni cerrada ni abierta.
  - Al abrir, el logo, el menú, la lupa y los iconos de la derecha quedan en la misma posición. El campo mide 340 px a 1080 y a 1440, 267 px a 1201, 272 px a 1280 y 301 px en móvil.
  - Al abrir: foco en el campo y `aria-expanded="true"`.
  - Al escribir «sky»: 7 opciones, la lista empieza 4 px por debajo del campo con los mismos bordes izquierdo y derecho, y el combobox queda con `aria-expanded="true"`.
  - Esc cierra y deja el foco en la lupa.
  - «/» abre.
  - Un clic en una zona vacía de la barra con el campo vacío cierra y deja el foco en la lupa.
  - Intro con «skyline» lleva a `/descubrir?q=skyline`.
- Capturas (`capturas/`) de cada ancho con el campo abierto, más una en modo noche a 1280.
- En la primera parte se revisó también con curl el HTML de `/` como visitante y de `/garaje` con una sesión temporal de la cuenta demo local (borrada después).
- Contraste: la barra es #181818 de día y de noche; el texto es blanco y el placeholder blanco al 60 % (más de 7:1).

## Fuentes
Ninguna externa. Los trazados de los iconos se han dibujado a mano siguiendo el estilo Feather/Lucide.

## Sin verificar
- `prefers-reduced-motion`: la regla está en el CSS pero no se ha probado activándola.
- Safari/iOS y Firefox: solo se ha probado en Chrome. En el móvil, ocultar las herramientas usa `:has()`.
- Con sesión iniciada no se ha pasado la prueba en el navegador, solo el HTML. Hay sitio de sobra, porque esa barra tiene menos elementos que la de visitante.
- La animación se ha comprobado midiendo posiciones y en capturas fijas, no viéndola en movimiento.
