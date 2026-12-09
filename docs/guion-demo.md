# Guion de demostración (5 minutos)

Para enseñar Mini Car Collection en local, en escritorio y en móvil. Lo puede seguir Miguel o Nacho sin preparación.
Todo lo que se ve son **datos de ejemplo**: dilo al empezar.

## 1. Antes de empezar (1 minuto)

1. En la carpeta del proyecto, regenera los datos de ejemplo: `npm run db:seed`. Tarda un segundo y deja los
   mismos ids de siempre (los de este guion).
2. Arranca la web: `npm run dev` y abre `http://localhost:3210`.
3. Entra en `/login` y pulsa **«Entrar con la cuenta demo»**. El botón solo sale en local.
4. Ten dos ventanas abiertas: una de escritorio y otra en vista móvil (F12 → icono del móvil, unos 375 px de
   ancho). Vale también un móvil de verdad, pero ahí todavía no se puede instalar (ver el paso 10).

Ojo: abrir un trato lo marca como leído, y pulsar sus botones cambia los datos. Al terminar, `npm run db:seed`
lo deja todo como estaba.

## 2. El recorrido

Todas las rutas van detrás de `http://localhost:3210`.

| Tiempo | Dónde | Qué enseñar | Qué contar |
|---|---|---|---|
| 0:00 – 0:30 | `/` | El expositor de portada: el Ferrari F50 gira solo y se puede girar con el ratón. Debajo, más coches destacados, novedades y mercado | «Es la vitrina: cada coche tiene su sitio. El 3D es un piloto.» |
| 0:30 – 1:00 | `/catalogo?q=skyline` | Pulsa «Buscar» en la cabecera y escribe «skyline»: salen modelos mientras escribes; Intro lleva a esta página. Luego los filtros (tipo, serie, año, color) | «Está todo el catálogo de Hot Wheels, buscable por modelo, serie o color.» |
| 1:00 – 1:30 | `/coche/ferrari-f50-2025-jbk56-rosso-barchetta` | La ficha: foto, datos, 4 vendedores con su precio y su nota, y las últimas ventas | «Como en Cardmarket: un coche y debajo todos los que lo venden.» |
| 1:30 – 1:50 | `/mercado` | Los anuncios y el desplegable de filtros (precio, tipo, embalaje) | «Aquí solo está lo que tiene vendedor.» |
| 1:50 – 2:30 | `/garaje` → `/garaje?ver=series` → `/garaje?ver=deseos` → `/lista/2` | 61 coches y lo que se pagó por ellos; las series a medias; los 8 deseos (4 están a la venta); la lista «Clásicos japoneses» | «Tu colección, lo que te falta de cada serie y lo que buscas, con lo que ya está a la venta.» |
| 2:30 – 3:15 | `/tratos` → `/tratos/86` → `/tratos/88` → `/tratos/89` | Comprar, por fases: reservado (botón «He pagado»), enviado (botón «Lo he recibido» y mensajes sin leer), recibido y valorado (5 estrellas) | «El trato va paso a paso con su chat. El dinero se paga fuera, por Bizum o PayPal; la web solo apunta cada paso.» |
| 3:15 – 3:50 | `/ventas` → `/anuncio/4` → `/tratos/92` → `/tratos/94` | Vender: 5 anuncios, 1 reservado, 2 vendidos. En el anuncio, «Ver el trato abierto»: una compradora pregunta por el envío. En el 94 el comprador ha pagado y toca «Lo he enviado» | «El vendedor ve sus anuncios y habla con cada comprador desde el mismo sitio.» |
| 3:50 – 4:10 | `/u/redline_rafa` | El perfil de un vendedor: valoraciones, anuncios y su lista pública | «La confianza sale de tratos cerrados: solo valora quien ha comprado o vendido.» |
| 4:10 – 4:30 | Pie de página y cabecera | En el pie, el selector de idioma → «English» (y la moneda a dólares). En la cabecera, el botón del sol y la luna: modo noche | «Está en español e inglés, en euros y en dólares, de día y de noche.» |
| 4:30 – 5:00 | Vista móvil | La barra inferior: Explorar, Mercado, Vender, Garaje y Chat (con el número de mensajes sin leer). Al escribir en el chat, la barra se aparta. En la portada se ve la foto del coche, no el 3D | «En el móvil funciona como una app y se puede instalar.» |

**Instalar como app y la pantalla sin conexión** solo funcionan con la versión de producción (en `npm run dev`
no hay service worker). Si los quieres enseñar, prepáralo antes, porque tarda unos minutos: con `npm run dev`
parado, lanza `npx next build`; después, `npx next start -p 3211` (configuración `garaje164-prod`) y otra vez
`npm run dev`. Abre `http://localhost:3211` en otra pestaña. En producción
no sale el botón de la cuenta demo: entra con el usuario `demo` y la contraseña de `README.md`. Para instalar,
usa el icono de instalar de la barra de direcciones de Chrome. Para la pantalla sin conexión, abre F12 → Red →
«Sin conexión» (o para el servidor) y navega a otra página: sale «Sin conexión · Offline». En un móvil de
verdad todavía no se puede instalar: hace falta la web publicada con https.

## 3. Qué es de demostración (dilo) y qué no enseñar

Hay que decirlo:

- **Usuarios, anuncios, tratos, chats y valoraciones** son inventados (`scripts/seed-demo.mjs`). No son
  personas ni tiendas reales.
- **Los precios** de los anuncios de ejemplo salen del modelo de demostración (`lib/pricing.mjs`), no del
  mercado. Por eso las «últimas ventas» y el precio medio de la ficha también son de ejemplo. El modelo no
  tiene en cuenta el estado: algún Redline en blíster sale barato.
- **No hay pago real**: «He pagado» y «Lo he enviado» son solo marcas. No hay pasarela ni envío.
- **El 3D es un piloto**: solo está en la portada, en escritorio, y se va a mejorar.
- **Las fotos** se enlazan desde Hot Wheels Wiki (CC BY-SA). El proyecto no tiene relación con Mattel.
- **Los correos de aviso** no salen: sin proveedor de correo se guardan en `data/outbox/`.

Mejor no enseñar todavía:

- `/estilos` (diseños de prueba), `/admin/…` y las páginas de `/dev/`.
- `/tendencias`: está oculta hasta tener ventas reales (sin parámetros da 404 a propósito).
- El valor de la colección: el garaje solo enseña lo que pagaste, a propósito, hasta tener ventas reales.
- Ofertas de precio: no existen; la rebaja de `/tratos/93` es solo conversación.
- El enlace «Buscar en eBay» de la ficha: sale de la web y aún no es de afiliado.
- El generador 3D a partir de una foto del garaje: es un piloto que necesita el programa local de `tools/3d/`.

## 4. Cuentas de ejemplo

Todas usan la misma contraseña. No se copia aquí: está en `README.md` y en `scripts/seed-demo.mjs`
(`DEMO_PASSWORD`). En local basta con el botón de `/login`.

| Usuario | Para qué sirve |
|---|---|
| `demo` (Madrid) | La cuenta para enseñar. 61 coches, 3 series a medias, 8 deseos, 2 listas, 5 anuncios y tratos en todas las fases como comprador y como vendedor. Su garaje es privado |
| `redline_rafa` (Valencia) | Vendedor de Redlines. Le vendió el Torero a demo (`/tratos/89`) y tiene la lista pública `/lista/4` |
| `sth_hunter` (Barcelona) | Le compra a demo el Unimog (`/tratos/94`) y le vende el Breezy Bridgit (`/tratos/87`) |
| `garaje_lola` (Sevilla) | Le reserva a demo el Mercedes 540K (`/tratos/86`) y pregunta por su Nissan (`/tratos/92`) |
| `jdm_iker` (Bilbao) | Tiene el Fiat 500D que demo quiere (`/tratos/85`) y le pide rebaja por el Power Pad (`/tratos/93`) |
| `vintage_paco` (Zaragoza) | Le ha enviado a demo el Studebaker Champ (`/tratos/88`) y le compró el Lamborghini Diablo (`/tratos/95`) |

## 5. Si algo sale mal

- **Datos raros, ids que no coinciden o un trato ya movido**: `npm run db:seed` y recarga. Imprime los ids vigentes al terminar.
- **El puerto 3210 está ocupado**: si es la web, ya está en marcha (abre `http://localhost:3210`); si es otro programa, ciérralo y vuelve a lanzar `npm run dev`.
- **No se ve el 3D**: en el móvil se ve la foto a propósito, y también con ahorro de datos, red lenta o «movimiento reducido». En escritorio, comprueba que existe la carpeta `public/hero3d/`, que hoy no está en git.
