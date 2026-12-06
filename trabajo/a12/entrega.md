# A12 · Guion de demostración

**Entrego** `docs/guion-demo.md`: un recorrido de 5 minutos por la web y la app, con la preparación, los pasos (URL, qué enseñar y qué contar), lo que es de demostración, las cuentas de ejemplo y qué hacer si algo falla. **Se comprueba** con que cada ruta e id que cita existe en `app/` y en `data/app.db` (base generada por `scripts/seed-demo.mjs`).

Fecha: 2026-12-06. Hecho por: productor.

## Frente al «Hecho cuando»

«Documento corto en `docs/` con los pasos y las cuentas de ejemplo»: **cumplido**. Son unas 1.300 palabras (dos páginas), con 10 pasos cronometrados y una tabla con las 6 cuentas, sin contraseñas (se dice dónde están: `README.md` y `DEMO_PASSWORD` en `scripts/seed-demo.mjs`).

## Cómo lo he comprobado

- **Rutas**: cada ruta citada tiene su `page.tsx` en `app/`: `/`, `/catalogo`, `/coche/[id]`, `/mercado`, `/garaje` (con `ver=series|deseos`, en `app/garaje/page.tsx`), `/lista/[id]`, `/tratos` y `/tratos/[id]`, `/ventas`, `/anuncio/[id]`, `/u/[name]`, `/login`, `/estilos`, `/admin/…` y `/tendencias`.
- **Ids**: consultas de solo lectura a `data/app.db` (`node:sqlite` con `readOnly`, script en el scratchpad, fuera del proyecto). Todo coincide con `trabajo/a10/entrega.md`: tratos 85 a 96 con la fase, el precio y las personas citadas; anuncios 4, 11, 24, 34, 37 (activos de demo) y 40 (reservado); listas 2 y 3 (de demo) y 4 (pública, de redline_rafa); la ficha `ferrari-f50-2025-jbk56-rosso-barchetta` con 4 vendedores activos y 9 ventas; demo con 61 coches, 1.613 € pagados y 8 deseos; 303 versiones con «Skyline» en el nombre.
- **Textos de botones y pantallas**, mirados en el código: «Entrar con la cuenta demo» (solo con `NODE_ENV` distinto de producción, `app/login/page.tsx`), «He pagado», «Lo he recibido», «Lo he enviado», «Aceptar y reservar», «Ver el trato abierto», el buscador de la cabecera (`Buscador.tsx`: se abre con «Buscar», sugiere modelos y con Intro va a `/catalogo?q=`), el selector de idioma y moneda en el pie (`PrefsSwitch`), el botón de modo noche en la cabecera, las 5 secciones de la barra inferior (`TabBar.tsx`) y el texto de `public/offline.html`.
- **Lo que pedía matizar el código**:
  - El service worker solo se registra en producción (`TabBar.tsx`). Por eso el guion dice que instalar y «sin conexión» se enseñan con `next build` + `next start -p 3211`, como en A7, y que allí no sale el botón de la cuenta demo.
  - El 3D no se carga a 860 px o menos, con ahorro de datos, red lenta, sin WebGL 2 o con «movimiento reducido» (`Expositor.tsx`).
  - Sin `SMTP_URL`, los correos se guardan en `data/outbox/` (`lib/mail.ts`). No hay `.env` en el proyecto.
  - Las valoraciones solo se pueden dejar con el trato en «recibido» (`app/actions.ts`).
  - `public/hero3d/` no está en git (`git status`: sin seguimiento). Por eso aparece en «Si algo sale mal».
- **Autorrevisión** (skill `autorrevision`): hace lo pedido y nada más. No inventa datos: cada cifra sale de la base o del código. No hay datos de fuera. No toca los CSV de estado salvo para añadir la línea de actividad. No hay copias. No sale nada.
- **No ejecutado, como se pidió**: ni servidor, ni `next build`, ni el seed. Tampoco he tocado código ni hecho commit.

## Lecturas razonables

- «Qué no enseñar» incluye `/estilos`, `/admin`, `/dev`, `/tendencias`, el valor de la colección, las ofertas, el enlace a eBay y el generador 3D desde una foto. Son cosas sin acabar o decisiones de «oculto hasta tener datos reales» (hoja de ruta §2; A10, puntos 2 y 3).
- Para el móvil, la opción principal es la vista móvil del navegador. En un móvil de verdad no se puede instalar sin la web publicada con https (A7: «falta instalarla en un móvil de verdad»).
- No he anotado A12 en el §7 del plan ni en `estado/tareas.md`: eso lo lleva el gestor.

## Fuentes

Ninguna externa. Todo es del proyecto, consultado el 2026-12-06: `trabajo/a10/entrega.md`, `README.md`, `docs/hoja-de-ruta.md` (§2, §3 y §5), `docs/plan-de-accion.md` (§1, §6 y §7), `app/` (login, garaje, tratos, anuncio, coche, catálogo, mercado, ventas, perfil y layout), `components/estilos/` (`chrome.tsx`, `homes.tsx`, `Expositor.tsx`, `TabBar.tsx`, `Buscador.tsx`, `Modo.tsx`), `components/i18n.tsx`, `lib/mail.ts`, `lib/pricing.mjs`, `lib/ebay.ts`, `package.json`, `.claude/launch.json`, `scripts/seed-demo.mjs` y `data/app.db` (solo lectura).

## Sin verificar

- **En el navegador**: no lo he abierto (no podía arrancar el servidor). Falta recorrer el guion con el reloj para ajustar los tiempos.
- **Que `next build` conviva con `npm run dev`**: por eso el guion pide parar el servidor de desarrollo antes de compilar.
- **El botón de modo noche en la vista móvil**: en el código está en la cabecera, pero no he comprobado que el CSS lo enseñe a 375 px. Por eso el guion lo hace en escritorio.
- **La sesión de `demo` en `localhost:3211`**: no sé si se comparte con la de 3210. El guion dice que se entre con usuario y contraseña.
- Otro productor está tocando CSS y componentes (A11). Si cambia un texto de botón o la barra inferior, hay que repasar el guion.
