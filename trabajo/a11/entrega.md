# A11 · Accesibilidad básica de la web (entrega)

Fecha: 2026-12-09 · Tema medido: `ferrari` (el activo), día y noche · Agente: productor.

Criterio del plan: «Recorrido solo con teclado posible en las pantallas principales».

## Qué se ha hecho

- **Foco visible** en todo lo pulsable, día y noche. Anillo doble: trazo exterior (`outline`, `--focus-out`) y halo interior (`box-shadow`, `--focus-in`), de modo que se ve sobre blanco, sobre negro y sobre el botón rojo. Colores por modo en `app/estilos/skin.css`; regla común en el bloque A11 al final de `app/globals.css`.
- **Orden de tabulación y «Saltar al contenido»**: el enlace ya era el primer elemento del marco. `<main id="contenido" tabIndex={-1}>` para que el salto mueva de verdad el foco; sin anillo en `main`.
- **Contraste AA**: variables nuevas `--up-ink`, `--down-ink` (texto verde y rojo) y `--field-line` (borde de campos). `--muted` del día sube a `#666`. Placeholder con color propio. No se tocan el rojo de marca `#da291c`, los fondos ni los rellenos de `.btn.danger` y `.quick.has`.
- **Textos alternativos**: las imágenes de tarjetas (`CarCard`, `ShowTile`, `ModelCard`, `ShopCard`) pasan a `alt=""` porque el título está justo al lado (si no, el lector lo dice dos veces). El marcador «sin foto» de `CarImage` es `role="img"` con etiqueta cuando hay `alt`, y `aria-hidden` cuando no.
- **Menú** (`components/estilos/Menu.tsx`): foco al botón de cerrar al abrir, Tab y Mayús+Tab atrapados dentro, Esc cierra y el foco vuelve al botón que lo abrió. `aria-haspopup="dialog"`.
- **Buscador** (`Buscador.tsx`): foco atrapado mientras está abierto, vuelve al elemento anterior al cerrar, campo con `role="combobox"`, `aria-autocomplete="list"` y `aria-expanded`.
- **Modo día/noche** (`Modo.tsx`): `aria-pressed` actualizado al montar y al cambiar.
- **Desplegables** (`Desplegable` en `components/client.tsx`): Esc cierra y devuelve el foco al `summary`.
- **Botones de solo icono**: `Slider.tsx` (anterior y siguiente) con `aria-label` traducido con `useI18n`. Las frases `Anterior` y `Siguiente` ya existían en los dos idiomas, por lo que no hay frases nuevas.
- **Escaparate**: teclas Inicio y Fin además de las flechas.
- **Gráfica de precio** (`ui.tsx`): trazo con `--up-ink` / `--down-ink`.

## Pantallas

| Pantalla | Qué se ha corregido |
|---|---|
| Marco común (cabecera, menú, buscador, pie) | Anillo de foco; enlace de salto con `main` enfocable; menú y buscador con foco atrapado, Esc y retorno del foco; `aria-pressed` del modo; rojo al pasar sobre fondo oscuro `#f2473a` |
| Portada | Rótulos grises de «La gama» y «Novedades» `#8f8f8f` pasan a `--muted`; mosaicos «Mercado» y «Los más buscados» con texto oscuro legible; carrusel con flechas nombradas; Inicio/Fin en el escaparate; el trío se pausa con foco y con movimiento reducido (ya estaba) |
| Catálogo | `alt=""` en tarjetas; borde de buscador, filtros y «Filtros» (summary) a 3:1; desplegable con Esc; insignias (Red Line Club, Exclusivo, Vintage, Treasure Hunt, Redline) con texto legible |
| Ficha del coche | Marcador «sin foto» con rol correcto; gráfica de precio con colores AA; insignia «Tienes N» legible en día |
| Mercado | `alt=""` en `ShopCard` y `ShowTile`; borde de campos y desplegables a 3:1 |
| Anuncio | Campos ya etiquetados (auditado); foco visible en botones y enlaces; mensajes de aviso con color AA |
| Vender | Campos ya etiquetados (auditado); bordes de campos a 3:1; placeholder AA |
| Garaje | Campos y listas etiquetados (auditado); insignia «Tienes N»; bordes a 3:1 |
| Perfil (`u`, cuenta) | Etiquetas auditadas, sin cambios; foco y bordes del marco común |
| Chat (tratos) | `ChatList` y registro `ch-scroll` (`role="log"`, `tabIndex=0`) ya correctos; anillo hacia dentro en `.ch-scroll` para que no se recorte; estrellas de valoración a 3:1; contador rojo AA |
| Entrar, registro, recuperar | Etiquetas auditadas, sin cambios; placeholder y bordes a AA y 3:1; avisos de éxito y error con color AA |

## Contrastes medidos antes y después

Los mide `trabajo/a11/contraste.mjs` (script anterior, ya en git), que calcula la luminancia relativa WCAG 2.x sobre los pares de color de `globals.css`, `skin.css` y `a.css`. Salida completa con `node trabajo/a11/contraste.mjs`. Resultado: **55 pares, 22 no llegaban antes, 0 no llegan después** (`--check` sale con código 0).

Solo pares que cambian (**no** = no llega al mínimo):

| Qué | Modo | Antes | Después |
|---|---|---|---|
| --muted sobre el plató (`--stage`) | día | 4,15 **no** | 4,82 |
| --muted sobre fondo | día | 4,95 | 5,74 |
| --muted sobre `--panel` | día | 4,62 | 5,36 |
| --muted sobre `--surface-2` | día | 4,50 | 5,22 |
| Placeholder de campos | día | 3,08 **no** | 5,74 |
| Placeholder de campos | noche | 6,23 | 7,33 |
| Rótulos grises de portada (`#8f8f8f`) | día | 3,23 **no** | 5,74 |
| Rótulos grises de portada | noche | 5,93 | 7,33 |
| Rojo `#da291c` sobre negro (enlaces al pasar) | noche | 3,94 **no** | 5,24 |
| Rojo en cabecera, menú y pie oscuros al pasar | día y noche | 3,65 **no** | 4,85 |
| Insignia Red Line Club | día | 3,33 **no** | 5,33 |
| Insignia Exclusivo | día | 2,99 **no** | 5,93 |
| Insignia Vintage | día | 3,04 **no** | 5,85 |
| Insignia Treasure Hunt | noche | 1,67 **no** | 10,29 |
| Insignia Redline | noche | 1,10 **no** | 5,33 |
| Insignia «Tienes N» | día | 3,22 **no** | 5,34 |
| Mosaico gris «Mercado» (zona baja `#8a8a8a`) | día | 3,45 **no** | 5,14 |
| Mosaico gris «Mercado» (titular, texto grande, mín. 3) | día | 2,05 **no** | 8,66 |
| Mosaico amarillo (texto sobre `#d98c00`) | día y noche | 2,73 **no** | 6,51 |
| Borde de campos, desplegables y casillas (mín. 3) | día | 1,88 **no** | 3,45 |
| Borde de campos sobre `--panel` | día | 1,75 **no** | 3,22 |
| Borde de campos | noche | 2,38 **no** | 4,04 |
| Borde de campos sobre `--panel` | noche | 2,18 **no** | 3,71 |
| Botón «Filtros» (summary) | día | 1,28 **no** | 3,45 |
| Botón «Filtros» (summary) | noche | 1,37 **no** | 4,04 |
| Estrellas sin marcar en valoraciones | día | 1,20 **no** | 3,22 |
| Estrellas sin marcar en valoraciones | noche | 1,26 **no** | 3,71 |

Sin cambio y ya correctos: texto principal (17,76 día, 17,43 noche), blanco sobre rojo del botón principal (4,87), rótulos rojos de noche (5,24 y 4,80), avisos correcto y error (4,70 a 7,22), menú y pie oscuros (5,28 y 6,00), anillo de foco (17,43 a 17,76).

## Cómo se ha comprobado

- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: pasa (1262 frases, 0 fallos). No se han añadido frases nuevas.
- `node trabajo/a11/contraste.mjs --check`: 55 pares, 0 fallos después.
- Recuento de llaves en los CSS editados (`globals.css`, `skin.css`, `a.css`): equilibrado.
- Búsquedas con grep en `app/` y `components/`: `<img>` sin `alt`, `<input>`/`<select>`/`<textarea>` sin `label` ni `aria-label`, botones sin texto ni `aria-label`.
- No se ha ejecutado `next build` ni arrancado servidor (lo pidió así el encargo).

## Fuentes (consultadas el 2026-12-09)

Criterios WCAG 2.x de memoria, sin consulta web: 1.4.3 (contraste mínimo), 1.4.11 (contraste de no texto), 2.4.1 (saltar bloques), 2.4.7 (foco visible), 2.1.2 (sin trampa de teclado), 4.1.2 (nombre, rol, valor). Fórmula de luminancia relativa de WCAG 2.x.

## Sin verificar

- **Todo lo visual y el recorrido con teclado en el navegador**: lo comprobará el gestor.
- Posible recorte del anillo en `.e-find`, `.e-menu-search` y carruseles con `overflow` (se ha compensado con `outline-offset` negativo, sin ver el resultado).
- **Otros temas** (McLaren, Aston Martin, Bugatti, Pagani): no medidos ni corregidos; solo se ha trabajado `ferrari`.
- Texto sobre imágenes (fotos, héroe 3D): el contraste depende de la imagen y no se ha medido.
- Sin prueba con lector de pantalla.
- `app/m/` (versión móvil) queda fuera del encargo.
- Lectura elegida donde era ambiguo: «alt en imágenes» se resuelve con `alt=""` en tarjetas con título al lado, no con descripciones largas.
