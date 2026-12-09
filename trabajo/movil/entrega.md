# Prototipo navegable de la app móvil (/m) · entrega

Fecha: 2026-12-09 · Agente: productor · Para: Miguel y Nacho, que lo abren en el móvil por la red de casa (`http://<IP del PC>:3210/m`, con `npm run dev`).

## Qué se entrega
Una app móvil dentro de la web, en `/m`, con su propio esqueleto: sin la cabecera ni el pie de la web, una barra inferior fija de 5 botones (Inicio, Mercado, **Escanear** en el centro en un círculo rojo, Garaje, Tratos), márgenes de zona segura (`env(safe-area-inset-*)`) y zonas de toque de 44 px como mínimo. Para los botones se ha medido; el resto se revisó en el código.

Pantallas (todas enlazadas desde `/m/mapa`):

| Ruta | Pantalla |
|---|---|
| `/m/bienvenida` | Bienvenida y permiso de cámara: para qué se usa, que la foto no guarda la ubicación y que es un prototipo |
| `/m` | Inicio. La primera vez manda a la bienvenida |
| `/m/escanear` | Escáner: visor en directo (getUserMedia) o, si no hay, disparador que abre la cámara del teléfono (`input capture=environment`). Marco guía, modos Suelto y Blíster (código del cartón opcional), galería, interruptor «colección entera» |
| `/m/escanear/resultado` | «¿Es este?»: tu foto, 5 candidatos y «Ninguno: buscar a mano» y «Repetir la foto» |
| `/m/escanear/coleccion` | Escaneo continuo: contador, lista, quitar, vaciar y «Añadir todo al garaje» |
| `/m/coche/[id]` | Ficha: precio desde los anuncios y las ventas reales de la web, añadir al garaje, «Vender el mío», datos y anuncios activos |
| `/m/mercado` | Mercado: buscador, orden y tarjetas ShopCard con paginación |
| `/m/vender` | Vender desde la foto: la foto del escaneo pasa al anuncio, la presentación sale del modo y el precio se propone a partir de las ventas o anuncios reales |
| `/m/garaje` | Garaje: Vitrina con las mejores piezas, recuento y lista |
| `/m/chat`, `/m/chat/[id]` | Tratos y conversación, con caja para escribir |
| `/m/mapa` | Índice de todas las pantallas, con ejemplos reales |

El reconocimiento por foto **no existe todavía**. Los candidatos salen del catálogo real: por código del cartón si se escribe (búsqueda real por `toy_number`), por texto si se busca a mano y, si no, de las novedades del catálogo. Así lo dicen los avisos «DEMO» de inicio, bienvenida, escáner, resultado, vender y chat. No hay datos inventados ni `est_price`, y no se llama a ninguna IA ni servicio externo.

## Archivos
- Nuevos:
  - `app/m/` (layout y 12 páginas);
  - `components/movil/` (`Nav.tsx`, `partes.tsx`, `cliente.tsx`, `foto.ts`);
  - `lib/movil.ts` (candidatos, precio propuesto y utilidades);
  - `app/estilos/movil.css` (todo con prefijo `.mv-`; solo se carga desde `app/m/layout.tsx`);
  - `lib/i18n/en/movil.ts` (inglés y plurales `tn` a mano).
- Modificados:
  - `lib/i18n/en.ts` (importa el diccionario `MOVIL`);
  - `next.config.mjs` (`allowedDevOrigins` para la red de casa y `Permissions-Policy: camera=(self)` solo en `/m`).
- Sin tocar: la web pública, las pruebas y las acciones de servidor (se reutilizan `quickAdd`, `createListing`, `sendMessage` y `loginDemo` tal cual).

## Decisiones de diseño
- Mismo tema t-ferrari, con modo noche por variables. Se reutilizan ShopCard, Vitrina, CarImage, TierBadge, `t()` y `tn()`.
- La foto se reduce y se vuelve a codificar en un canvas antes de guardarla (sessionStorage) o subirla. Así se pierden EXIF y GPS.
- `/m` responde 404 en producción salvo con `PRUEBA_LOCAL`: es un prototipo para enseñar, no una parte publicada.
- El precio de «vender» es una propuesta con la fuente a la vista: la media de N ventas en la web o el anuncio más barato. Si no hay ninguno de los dos, el campo queda vacío.

## Cómo se ha comprobado (2026-12-09)
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 1262 frases, 0 sin traducir. Se quitaron 4 claves repetidas de `movil.ts` que ya estaban, con el mismo texto, en `catalog.ts` y `social.ts`.
- `npx next build`: correcto, las 12 rutas `/m` compiladas (`build.log`). Se compiló en `.next` con el servidor de desarrollo en marcha en 3210, que usa `.next/dev`, y no chocaron.
- `npm test`: 28 de 28 (`test.log`). Las pruebas no cubren `/m`, porque compilan para producción y ahí `/m` es 404.
- curl contra el servidor de desarrollo (3210):
  - sin sesión, 200 en las 18 URLs de pantalla, incluidas variantes de modo, código HRR75, búsqueda, colección de demostración, orden y página 2 del mercado;
  - 404 en un coche inexistente, como se esperaba;
  - con sesión demo, 200 sin errores de render en inicio, garaje, chat, conversación 92, vender (con y sin coche), mercado y ficha;
  - `curl -I /m` devuelve `Permissions-Policy: camera=(self)`.
- Chrome sin ventana a 390×844 (`capturas/inicio.png`, `escaner.png`, `es-este.png`). Al mirarlas aparecieron fallos, ya arreglados en `movil.css`:
  - un hueco blanco de 84 px arriba (la regla del tema en `paginas.css` ganaba);
  - títulos a tamaño de la web (`skin.css` ganaba);
  - el aviso «sin visor» pisaba la pista del marco;
  - la etiqueta de gama cortada a «P»;
  - los botones Suelto y Blíster medían 40 px; ahora 44.
- Medido con el navegador en 7 pantallas: no hay desbordamiento horizontal (`scrollWidth` 390) y ningún botón ni enlace baja de 44 px.
- Scripts de apoyo, fuera de git: `trabajo/_pruebas/capturas-movil.mjs` y `medir-movil.mjs`.

## Fuentes (consultadas el 2026-12-09)
- Código y base de datos del propio proyecto (`lib/queries.ts`, `lib/format.ts`, `lib/auth.ts`, `app/actions.ts`, `data/app.db`).
- `docs/plan-de-accion.md` §0 (plan de la app móvil) y la investigación de reconocimiento por foto ya hecha en `trabajo/foto/`.
- Sin fuentes externas.

## Sin verificar o pendiente
- **No se ha probado en un teléfono real.** El visor en directo necesita HTTPS: por `http://192.168.x.x:3210` el navegador no deja usar getUserMedia y se usa el disparador que abre la cámara del sistema, como explica la pantalla. Para ver el visor en directo hará falta HTTPS en local (p. ej. `next dev --experimental-https`) o un túnel, y ninguno de los dos se ha probado.
- Puede que el cortafuegos de Windows bloquee el puerto 3210 en la red de casa. No se ha comprobado.
- Publicar un anuncio y enviar un mensaje usan las acciones de la web sin cambiarlas: al terminar llevan a la web (`/ventas?ok=pub`, `/tratos/<id>`), no se quedan en `/m`.
- Abrir un trato en `/m/chat/[id]` no lo marca como leído: eso solo lo hace la página de la web.
- El reconocimiento real está pendiente del plan (§0) y de las fotos de prueba (T-5010) y la clave (T-5011).
- Para comprobar las pantallas con sesión se creó una sesión del usuario `demo` en la base de desarrollo local (`data/app.db`, fuera de git). Es lo mismo que pulsar «Entrar como demo».
- La carpeta sin seguimiento `public/hero3d/` no es de esta tarea.
