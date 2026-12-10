# Menú nuevo y limpieza de imagen de las páginas interiores

Encargo de Miguel del 9 de diciembre, que transmitió el gestor. Lo hizo el productor entre el 2026-12-09 a las 23:45 y el 2026-12-10 a las 00:10. No hay commit, como pedía el encargo.

## Qué se entrega

1. **Menú.**
   - A la izquierda: Inicio, Novedades, Descubrir y Mercado.
   - A la derecha: buscador, botón rojo «Vender» y un desplegable con el avatar.
     - Con sesión: Perfil, Garaje, Chat, Tratos, Ventas y Listas; después Coleccionistas y Siguiendo; después Cuenta, Día/Noche y Salir.
     - Sin sesión: Entrar, Crear cuenta y Día/Noche.
   - Barra inferior del móvil: Inicio, Novedades, Descubrir, Mercado y «Tú», que abre el mismo menú hacia arriba.
   - /catalogo pasa a /descubrir con una redirección permanente (308) que conserva la consulta.
2. **Limpieza de imagen**, según la referencia diecarz:
   - Una sola cabecera de página (`PageHead`): título grande, una línea corta y como mucho una acción.
   - Tarjetas sin borde ni caja: la foto manda y el texto queda alineado con ella.
   - Más aire entre tarjetas y secciones, color plano en la vitrina y menos rayas y recuadros en filtros y ficha.
   - Se mantienen Instrument Sans, los colores de `globals.css` y `skin.css` y los modos día y noche. La portada no se ha tocado: todo va limitado con `main.wrap:not(:has(.e-home))`.

## Archivos tocados

**Piezas nuevas**
- `components/estilos/PageHead.tsx`: la cabecera de página común.
- `components/estilos/UserMenu.tsx`: el desplegable.
  - Botón con `aria-expanded` y `aria-controls`.
  - Se cierra con Esc (y devuelve el foco al botón), con un clic fuera y al perder el foco.
  - Tiene una variante para la pestaña del móvil.
- `components/estilos/cuenta-links.ts`: las listas de enlaces del usuario, de personas y de invitado.

**Marco**
- `components/estilos/chrome.tsx`, `Menu.tsx` y `TabBar.tsx`, y `app/layout.tsx`.

**Traslado y enlaces**
- `app/catalogo/page.tsx` pasa a `app/descubrir/page.tsx`, y `next.config.mjs` lleva la redirección.
- Los enlaces /catalogo pasan a /descubrir en unos 20 archivos de `app/`, `components/estilos/` y `lib/queries.ts`.
  - En `app/page.tsx` (la portada) solo cambia la ruta de los enlaces, no el diseño.
  - En la ficha (`app/coche/[id]/page.tsx`), la miga «Explorar» pasa a ser «Descubrir».

**Páginas**
- Mercado, Descubrir, Listas y Ventas: `app/mercado`, `app/descubrir`, `app/listas` y `app/ventas` (`page.tsx`).
- Coleccionistas y Siguiendo: `app/usuarios` y `app/siguiendo` (`page.tsx`).

**Estilos**
- `app/estilos/mercado.css`: el menú, el desplegable y la pestaña «Tú».
- `app/estilos/paginas.css`: un bloque nuevo al final, «Limpieza de imagen de las páginas interiores».

**Textos y pruebas**
- `lib/i18n/en/estilos.ts`: las cadenas nuevas en inglés.
- `pruebas/auto/web.test.mjs`: una prueba de que /catalogo redirige a /descubrir.

**Sin tocar**
- La lógica, las consultas, la base de datos y `lib/social.ts`.
- El contenido de /novedades, que solo hereda el marco y los estilos comunes.

## Cambios por página

| Página | Cambio |
|---|---|
| Mercado | `PageHead` «Mercado» con el número de coches y anuncios, y nada más. Se quita el bloque «¿Tienes alguno repetido? + Vender», que ya está en la cabecera. Más aire entre tarjetas y atajos en color plano. |
| Descubrir | `PageHead` «Descubrir» con el recuento; las pestañas Coches/Coleccionistas van como acción. Tarjetas sin caja. |
| Ficha y anuncio | Las versiones y los botones secundarios van en color plano sin borde. Cifras sin rayas y estado del anuncio en un panel. Secciones separadas 72 px. |
| Garaje y perfil | La vitrina pasa a color plano (#1e1e1d) sin sombras. Tarjetas sin caja. |
| Chat y tratos | Título con la misma tipografía, en tamaño menor. |
| Listas | `PageHead` «Mis listas» con una línea corta (el texto largo se quita) y el enlace «Mi garaje». |
| Ventas | `PageHead` «Mis ventas y compras» con una sola acción, «Vender un coche». |
| Coleccionistas y Siguiendo | `PageHead` «Coleccionistas» con las pestañas debajo. |
| Cuenta y perfil público | El h1 tiene la misma escala que el resto. |
| Novedades | Solo lo heredado: el menú, la barra inferior y la tipografía común. |

## A dónde fue cada enlace del menú antiguo

| Enlace antiguo | Dónde está ahora |
|---|---|
| Mercado y Novedades | Menú principal, sin cambios |
| Explorar (/catalogo) | Menú principal, como «Descubrir» (/descubrir) |
| @usuario | Desplegable → Perfil |
| Mi garaje | Desplegable → Garaje |
| Chat | Desplegable → Chat (/tratos) |
| (nuevo) | Desplegable → Tratos (/tratos?ver=cerrados) |
| Mis ventas | Desplegable → Ventas |
| Mis listas | Desplegable → Listas |
| Mi cuenta | Desplegable → Cuenta |
| Coleccionistas | Desplegable (segundo bloque), pie y pestañas de Descubrir |
| Siguiendo | Desplegable (segundo bloque) y pestañas de Coleccionistas |
| Sugerir un coche | Pie, panel de los temas de ejemplo y Descubrir cuando no hay resultados |
| Vender | Botón rojo de la cabecera (también en el móvil) y pie |
| Día/Noche | Desplegable |
| Entrar y Crear garaje | Desplegable sin sesión: Entrar y Crear cuenta |
| Salir | Desplegable |

Todo sigue siendo accesible: ninguna ruta se ha quedado sin enlace.

## Cómo se ha comprobado

- `npx next build` sin errores (46 páginas) y `npx tsc --noEmit` sin errores.
- `node tools/i18n-check.mjs`: 1378 frases traducidas y 0 sin traducir.
  - En una pasada anterior salieron 55 sin traducir. Eran de la obra del otro productor en /novedades; ninguna era mía.
- `npm test`: 85 de 85.
  - La primera pasada falló porque el puerto 3290 estaba ocupado por otra ejecución que coincidió en el tiempo; repetida, todas correctas.
- Capturas con `trabajo/_pruebas/imagen/capturas.mjs` (git lo ignora).
  - Usa una copia de la base en `trabajo/_pruebas/imagen/data/` con una sesión de demo, `next start` en el puerto 3299 y Chrome headless.
  - Recorre 15 páginas a 375 y a 1440 px, de día y de noche: 60 combinaciones sin desborde horizontal y con el h1 correcto.
  - Se miraron a ojo mercado, garaje, ficha y listas.
  - En una captura apareció un recuadro gris en la pestaña «Tú»: era el estilo por defecto del botón. Se corrigió y se volvió a capturar.
- Contraste calculado con la fórmula WCAG, todo por encima de 4,5:1 (AA):

  | Combinación | Contraste |
  |---|---|
  | Texto secundario sobre fondo, de día | 5,74 |
  | Texto secundario sobre panel, de día | 5,36 |
  | Texto secundario sobre fondo, de noche | 7,33 |
  | Texto secundario sobre panel, de noche | 6,72 |
  | Textos de la vitrina | 9,57 y 7,10 |

## Lecturas elegidas

- «Chat» lleva a /tratos y «Tratos» a /tratos?ver=cerrados: es la misma pantalla con dos vistas, porque la app no tiene una página de tratos aparte.
- El cambio día/noche pasa al desplegable.
- **Móvil**
  - El usuario es la quinta pestaña.
  - La cabecera queda con logo, buscador y Vender.
  - La hamburguesa solo se mantiene en los temas de ejemplo.
  - La vista /m (MvNav) no se toca.
- Tendencias sigue oculta, como estaba.
- **Mercado y Ventas**
  - Mercado no lleva acción en la cabecera de página, porque Vender ya está en la barra superior y el encargo pide un solo botón principal.
  - Ventas sí lleva «Vender un coche» como única acción.
- El hueco de unos 120 px sobre la vitrina del garaje es el margen superior común de todas las páginas interiores, no un fallo; se deja.

## Fuentes

- diecarz.com devolvió un 429 (demasiadas peticiones) al consultarlo. Se usó el informe interno `trabajo/investigacion/diecarz-2026-12-09.md`, consultado el 2026-12-09. Solo se tomó el criterio visual (aire, foto protagonista, poco texto), no su marca.

## Sin verificar

- No se ha probado con lectores de pantalla reales (NVDA, VoiceOver).
- La navegación con teclado del desplegable se revisó en el código, no a mano en un navegador.
- No se ha probado en iOS ni en Android reales; solo en Chrome headless.
- El contraste se calculó con los colores de las variables, no se midió píxel a píxel.
- No se han mirado una a una las 60 capturas, solo la comprobación automática de desbordes y unas cuantas a ojo.
- `app/marcas/page.tsx` ya enlaza a /descubrir; no tengo claro si ese cambio es mío o del otro productor.
