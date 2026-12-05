# Entrega: A3 (tipografía) y A6 (limpieza), 2026-12-05

Entrego la web con la tipografía unificada (Instrument Sans, sin restos de fuentes anteriores) y sin CSS ni componentes sin uso. Se comprueba con `tsc --noEmit`, `next build`, `node tools/i18n-check.mjs` y con `python trabajo/a3-a6/clases-sin-uso.py app/globals.css app/estilos/skin.css`, que no debe devolver ninguna clase «SIN USO».

## A3: tipografía

Cómo lo he leído: la «fuente anterior» del diseño Ferrari era Archivo (ancho 125 %, mayúsculas, peso 700; commit d8562dd). Esos ajustes ya no quedaban en `skin.css` ni en la parte Ferrari de `chrome.css`/`a.css`. Lo que sí quedaba era de un diseño todavía más antiguo (Inter + Barlow Condensed, commit 4778c0e): variables `--font-body` y `--font-mono` que ya no existen, y `'Segoe UI'` escrito a mano en dos reglas.

Cambios:
- `app/globals.css`, `:root`: `--sans` pasa de `var(--font-body), 'Segoe UI'…` (variable de Inter, ya sin definir) a `var(--f-instrument, 'Helvetica Neue'), Arial, sans-serif`. `--mono` pasa de `var(--font-mono)…` (sin definir) a `var(--sans)`. Es solo el valor de respaldo, porque cada diseño lo redefine en `<body>`. Añadido un comentario con la escala de tamaños y pesos.
- `'Segoe UI'` sustituida por `var(--sans)` en `.group-h span` (contador junto al título de grupo en «Mi garaje») y en `.beta` (etiqueta «beta» del modelo 3D en «Mi coche»). Antes se veían en Segoe UI en lugar de Instrument Sans.
- Pesos: los 15 casos de 700/800 en `globals.css` pasan a 600 (insignias, contadores, `.dot`, series del garaje, «Saltar al contenido», resumen de `details.panel`, contador de filtros). En `chrome.css` (parte Ferrari), los contadores rojos de la cabecera (`.fe-top nav a b`) y de la barra inferior (`.tabbar b`) también pasan a 600. Escala que queda: 400 texto, 500 titulares y rótulos, 600 énfasis.
- Tamaños: 34 valores sueltos en `globals.css` agrupados en la escala .66 · .72 · .78 · .82 · .86 · .9 · 1 · 1.1 rem (diferencias de 0,02 rem como mucho, unos 0,3 px; no se ven). Ejemplos: .64/.68 → .66, .7/.74 → .72, .76 → .78, .8/.84 → .82, .85/.88 → .86, .92/.93 → .9, .98/1.02 → 1, 1.08 → 1.1. Los demás tamaños (titulares con clamp, cifras grandes) no cambian.
- Comentarios de `globals.css` que describían titulares condensados en mayúsculas y una mono para los datos, actualizados.
- `public/offline.html`: la pila pasa de `system-ui` a `'Instrument Sans', 'Helvetica Neue', Arial, sans-serif`, la misma de respaldo que la web. `public/sw.js`: caché `offline-v1` → `offline-v2`, para que las apps ya instaladas recojan el aviso nuevo.
- Correos: `lib/mail.ts` y `lib/notify.ts` solo mandan texto plano (`text`, sin `html`). No hay tipografía que unificar. No he añadido HTML a los correos porque eso sería rediseñarlos.
- Estilos en línea de los `.tsx`: no hay ningún `fontFamily`, `fontWeight`, `fontSize` ni `letterSpacing` en `app/` ni en `components/`.
- Sin tocar, a propósito: `a.css`, `b.css` y las fuentes de los estilos de ejemplo (Archivo sigue cargada porque la usa el ejemplo Koenigsegg).

## A6: limpieza

- `components/client.tsx`: quitados `NavLinks` (la navegación antigua, sin uso desde que llegó la cabecera Ferrari), su tabla `ICONS` y el `import Link` que solo usaba ella.
- `components/ui.tsx`: quitado `Trend` (sin uso). `OfferLine` deja de exportarse porque solo se usa dentro del archivo.
- `components/estilos/parts.tsx`: quitado el `import Link`, que no se usaba. `components/estilos/temas-b.tsx`: quitado el `TIER_LABEL` importado sin uso.
- `app/globals.css`: quitadas las reglas de clases que no usa ningún componente: `.logo`, `.nav` (escritorio y barra inferior antigua, más su `body { padding-bottom: 68px }`), `.account`, `.up`/`.down`, `.trend`, `.filters .narrow`, `.g-chart`, `.home …`, `.brands`/`.brand`, `.split`, `.ticks`, `.tiers`/`.tier`, `.foot`/`.legal`, `.panel.soft`, `.explore`. También las variables `--case` y `--gold`, que no se usan.
- `app/estilos/skin.css`: quitados de las listas `:is(...)` `.brand-img`, `.tier-img`, `.figures`, `.nav-login`, `.explore` y `.panel.soft`, más `--gold`, en todos los diseños.
- Clases construidas en el código que se conservan porque sí se usan: `tier-${tier}` (sth, th, rlc, convention, redline, premium, vintage) y `pill st-${status}` (accepted, paid, shipped, received, cancelled, declined). He comprobado que esos valores existen en `lib/format.ts` y `lib/deals.ts`.
- Guiones: no muevo ninguno. `scripts/import-catalog.mjs`, `seed-demo.mjs` y `catalog/*` son re-ejecutables según el README. `make-sample.mjs` genera `data/sample/`, que `import-catalog.mjs` usa como respaldo, así que sigue en uso. `tools/i18n-check.mjs` es la comprobación de idioma. `tools/3d/` queda sin tocar.
- No he movido nada a `_archivo/`: no sobraba ningún archivo entero.
- `app/dev/`: ya está protegida. `app/dev/layout.tsx` llama a `notFound()` con `NODE_ENV=production` y `app/dev/save-hero/route.ts` devuelve 404 en producción. En el build, las tres rutas `/dev/*` salen como dinámicas (ƒ), así que el 404 se decide en cada petición. Queda para B16: `public/dev/` (fuera de git) se serviría tal cual si se copia al servidor. Propuesta: desplegar desde git, o sacar `public/dev/` de `public/` antes de publicar.

## Cómo lo he comprobado
- `npx tsc --noEmit`: sin salida, código 0.
- `node tools/i18n-check.mjs`: «Frases traducidas: 928 · sin traducir: 0».
- `npx next build`: compilado sin errores ni avisos, 34 páginas estáticas generadas, código 0. El registro completo está en `trabajo/a3-a6/build.log`.
- `npx tsc --noEmit --noUnusedLocals --noUnusedParameters`: no queda nada sin uso en `components/`. Solo avisa de `app/sugerir/page.tsx:48` (parámetro `k` sin leer en un `filter`), que está fuera del alcance de A6.
- `python trabajo/a3-a6/clases-sin-uso.py app/globals.css app/estilos/skin.css`: ninguna clase «SIN USO»; solo las dinámicas citadas.
- No he abierto las pantallas en el navegador, porque lo hace Miguel (no se arranca el servidor de desarrollo).

## Fuentes
Solo el propio repositorio, consultado el 2026-12-05: `git show d8562dd` y `git show 628cee1`. Ninguna fuente externa.

## Sin verificar
- Vista a ojo de las pantallas afectadas, en escritorio y móvil, de día y de noche: «Mi garaje» (colección agrupada, pestaña Series, vitrina con insignias), «Mi coche» con 3D (`/garaje/[gid]`), lista de Chat (`/tratos`, contadores) y detalle de un trato, catálogo con filtros activos (contador del desplegable) y con contexto de serie, mercado, ficha de coche (vendedores) y anuncio, perfil y lista (`details.panel`), cuenta, entrar, registro, vender, sugerir, denunciar, «Mis ventas», `/tendencias`, `/admin/denuncias`, la cabecera con mensajes sin leer y la barra inferior del móvil. También la pantalla sin conexión, cortando la red con la app instalada.
- En los estilos de ejemplo que se prueban en toda la web (`/estilos`), en móvil ya no queda el hueco de 68 px al final de la página que dejaba la barra inferior antigua.

## Guiones de esta carpeta
- `clases-sin-uso.py`: comprobación re-ejecutable.
- `_quitar-clases.py`: el guion de un solo uso con el que se quitaron las reglas.
- `_contextos.py`: ayuda de revisión que enseña en qué texto aparece cada clase.
