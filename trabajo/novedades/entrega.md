# Buscador de series en /novedades

Fecha: 2026-12-11. Agente: productor.

## Qué se ha hecho
En la sección «Series de 2026» (pestaña Lanzamientos de `/novedades`), una lupa a la derecha del encabezado despliega un campo de búsqueda que filtra las series cargadas por nombre.

- `components/BuscadorSeries.tsx` (nuevo, cliente): envuelve la sección (encabezado + rejilla). Las tarjetas las sigue pintando el servidor y llegan como `items`; el cliente solo decide cuáles se ven. La página sigue siendo de servidor.
- `app/novedades/series.css` (nuevo, clases `ser-*`): estilos y animación.
- `app/novedades/page.tsx`: la sección de series usa `<BuscadorSeries>` (mismas tarjetas que antes).
- `lib/i18n/en/novedades.ts` (nuevo) y una línea de import/mezcla en `lib/i18n/en.ts`: 7 frases con su traducción.

Comportamiento: lupa con `aria-expanded` y `aria-controls`; al abrir, el campo (`input type="search"` con `aria-label`) recibe el foco; Escape o la × cierran, vacían y devuelven el foco a la lupa; la lupa también cierra si está abierto. Filtra al escribir sin distinguir mayúsculas ni acentos, por cualquier parte del nombre. Resultado en `role="status" aria-live="polite"`: «N series» (o «1 serie»), o «Ninguna serie coincide con «x»». Sin resultados se oculta la rejilla. Con `prefers-reduced-motion` no hay transiciones. En 390 px el campo se abre en su propia línea bajo el título (la lupa no salta); en escritorio se despliega a la izquierda de la lupa.

## Comprobación (real, contra el dev en :3210, Chrome headless por CDP)
- `npx tsc --noEmit`: sin errores. `node tools/i18n-check.mjs`: 1639 frases, 0 sin traducir.
- 1280 noche: inicial 173 series; «hw» da 15 (incluye «1-125: MBX Highway», porque busca en cualquier parte del nombre); «batman» da 3; «Bátmán» da 3; «exóticars» da 1 (Exoticars); «ZZZ» da «Ninguna serie coincide con «ZZZ»»; Escape deja campo cerrado, vacío, 173 series y foco en la lupa.
- 390 día: abrir, «hw» (15), «xyz» (sin resultados), × (cierra, limpia, foco en la lupa). Sin desbordamiento horizontal.
- Capturas en `trabajo/novedades/capturas/` (JPG reducidos).

## Lecturas elegidas
- `/m/novedades` no existe, así que solo se toca `/novedades`.
- Mensaje sin resultados con comillas latinas «x» (tipografía española); en inglés, comillas rectas.
- Con el campo abierto y vacío se muestra el total («173 series»).

## No verificado
- Lector de pantalla real (solo atributos ARIA comprobados) y `prefers-reduced-motion` (solo CSS revisado).
- Modo día en 1280 y noche en 390 (probados 1280 noche y 390 día, como se pidió); temas de marca (`body.t-*`) no revisados uno a uno.
- Pestaña en inglés: traducciones comprobadas con i18n-check, no vistas en pantalla.
- No se ha hecho `next build` ni `npm test`.

## Fuentes
Ninguna externa.
