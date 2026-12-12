# Arquitectura de Mini Car Collection

Para que Miguel y Nacho la aprueben (tarea B1 del plan y paso 3 del §0). Escrita el 9 de diciembre de 2026.
Describe lo que ya existe en el código tal cual es y lo que falta montar. Lo que falta va marcado **(por hacer)**.

## 1. Para qué tiene que servir

| Fecha | Qué |
|---|---|
| Martes 15 dic | App de Android en prueba cerrada de Google Play y app de iPhone en TestFlight |
| Jueves 17 dic | La web se abre al público en su dominio |
| Enero | Tiendas públicas. Google exige a una cuenta personal nueva 12 probadores durante 14 días seguidos |

- **Los cobros solo funcionan en modo de pruebas.** Para cobrar de verdad hace falta un titular con alta fiscal (T-5005, T-5006).
- **El trato se cierra entre usuarios**, con el dinero fuera de la web, como en la hoja de ruta §5 (decisión T-5008, pendiente de Miguel).
- Lo que se monta ahora no puede cerrar la puerta a lo que viene después: cobros reales, más usuarios y más fotos.

## 2. La idea en una frase

**Un solo servidor con un solo programa** atiende la web y las dos apps. Las apps son la misma web metida en un
envoltorio nativo (Capacitor) que añade la cámara, el lector del cartón y los avisos. Todo vive en un disco de
ese servidor: la base de datos, en un único archivo SQLite, y las fotos, en una carpeta. Cada noche se saca una
copia y se lleva a otro sitio. Los servicios de fuera son pocos y todos se pueden sustituir.

## 3. Esquema: cómo se hablan las piezas

```
  Navegador (web)        App Android / iPhone (Capacitor)
        │                  │  · lee el código del cartón en el propio móvil (no sale nada)
        │                  │  · recibe avisos de Firebase (Google)
        └───────┬──────────┘
                │ https
        ┌───────▼─────────────────────────────── servidor en la UE ───────┐
        │  Caddy o nginx: https (límite por IP, por hacer)                 │
        │        │                                                         │
        │  Next.js (un proceso, puerto 3210, solo dentro del servidor)     │
        │        │                                                         │
        │  Disco persistente (DATA_DIR)                                    │
        │    app.db ……… cuentas, garajes, anuncios, tratos, chat, catálogo │
        │    uploads/ … fotos de garaje y de anuncios                      │
        │  Copia nocturna (npm run backup) ─────────────► copia fuera      │
        └──┬──────────┬──────────────┬──────────────┬─────────────────────┘
           │          │              │              │
     Claude Haiku   Correo (SMTP)  Firebase        Stripe (modo pruebas)
     (foto suelta)  Brevo          avisos al móvil  (por hacer)
     (por hacer)                   (por hacer)

  Imágenes del catálogo: el navegador las pide directamente a Hot Wheels Wiki. No pasan por nuestro servidor.
```

### Dónde vive cada dato

| Dato | Dónde | Notas |
|---|---|---|
| Catálogo (56.404 fichas; 46.970 con código del cartón) | `app.db`, tabla `cars`, cargado de `data/catalog/` con `npm run db:import` | Se puede volver a cargar sin tocar garajes ni anuncios |
| Fotos del catálogo | Hot Wheels Wiki (CC BY-SA), solo enlazadas | No se guardan (hoja de ruta §9) |
| Cuentas, garajes, anuncios, tratos, chat, valoraciones, listas, denuncias | `app.db` | Las contraseñas, con scrypt; las sesiones, solo como resumen (`h:…`) |
| Fotos que suben los usuarios | `DATA_DIR/uploads/` (`<n>.webp` del garaje, `anuncio-<n>.webp`) | Máx. 900 KB y 2.000 px; el navegador las reduce antes de subirlas |
| Recortes de fondo de las fotos | En el propio dispositivo | Los hace el navegador con U²-Net (`public/models/`) |
| Foto del escáner | En el móvil; si el coche va suelto, viaja al servidor y de ahí a Claude | Se propone no guardarla **(por hacer)** |
| Códigos de los avisos al móvil | `app.db`, tabla nueva **(por hacer)** | La tabla `devices` que ya existe es para los topes de intentos, no para avisos |
| Datos de tarjeta | Solo en Stripe, nunca en nuestro servidor **(por hacer)** | Nosotros guardamos solo los identificadores |
| Claves y configuración | `.env.production.local` en el servidor | Fuera de git |
| Errores | Registro del sistema del servidor | Sin datos personales (B15) |
| Copias | `BACKUP_DIR` en el servidor (las 14 últimas) y una copia fuera **(por hacer)** | Llevan datos personales: hay que cifrarlas **(por hacer)**: `backup.mjs` no cifra |

## 4. Las piezas, una por una

Precios sin IVA salvo que se diga otra cosa. Las fuentes, con su fecha, están en el §8.

### 4.1 Web
- **Qué:** Next.js 16 y React 19. Las páginas se preparan en el servidor y las acciones (registrarse, anunciar, escribir en el chat) van en `app/actions.ts`. Web instalable con un *service worker* mínimo que solo enseña «Sin conexión» (`public/sw.js`). En español y en inglés.
- **Por qué:** ya está hecha y probada (`next build`, 27 pruebas automáticas de la web en `pruebas/auto/`).
- **Coste:** 0 €. Va dentro del servidor.
- **Si falla:** si se cae el programa, la web y las apps dejan de responder a la vez. Se nota porque `/salud` deja de contestar `ok`; el vigilante que avise está **(por hacer)**. Que el sistema lo vuelva a arrancar solo también está **(por hacer)**: hoy `docs/publicar.md` lo arranca a mano con `npx next start`. Si un cambio rompe algo, se vuelve a la versión anterior desde git.
- **Si falla la wiki:** las fichas salen sin foto (`CarImage` lo resuelve) y el resto funciona.

### 4.2 App móvil (Android y iPhone)
- **Qué:** un proyecto Capacitor **(por hacer, I4 e I5)** que abre la web del dominio y añade lo nativo: cámara, lectura del código del cartón en el móvil (ML Kit), avisos y enlaces que abren la app. Las pantallas de la app ya existen como prototipo en `/m` (escáner, «¿es este?», colección, ficha, mercado, vender, garaje y chat).
- **Mismo servidor y mismas cuentas:** la app usa la misma sesión que la web. No se programa dos veces.
- **Compilar:** Android, en el PC de Miguel con Android Studio (gratis). iPhone, en la nube con Codemagic, porque no hay Mac: 500 minutos gratis al mes en máquinas Apple M2 para cuentas personales (no valen para cuentas de equipo).
- **Coste:** Capacitor es gratis. Cuentas de tienda: Google 25 $ una vez y Apple 99 $ al año (plan, T-5007). Codemagic, 0 $ dentro de los 500 minutos; después, 0,095 $ por minuto.
- **Por qué:** Apple rechaza las apps que son solo la web dentro de un marco. Por eso el escáner y los avisos van dentro de la app y son lo principal.
- **Si falla:** si se cae el servidor, la app enseña «Sin conexión», igual que la web. Si Apple la rechaza, la web sigue abierta y Android en prueba; se corrige lo que pida Apple y se vuelve a enviar. Si se gastan los minutos de Codemagic, se espera al mes siguiente o se pagan los minutos de más.

### 4.3 Servidor y alojamiento
- **Qué:** un servidor virtual con Node 24, disco persistente y un solo proceso (`docs/publicar.md`). Delante, Caddy o nginx, que pone el https. El límite de peticiones por IP está **(por hacer)**: en Caddy necesita un módulo aparte (sin verificar); nginx lo trae de serie. El puerto 3210 no se abre a internet. La web, además, lleva sus propios topes de intentos (registro, entrada, correo, denuncias).
- **Recomendado:** Hetzner Cloud CX23 (2 núcleos, 4 GB de memoria y 40 GB de disco), en Alemania o Finlandia, dentro de la UE: **5,99 € al mes más IVA, con la IP incluida**. **Problema:** el 9 dic la web de Hetzner lo marca «no disponible», y también todos los CPX.
- **Plan B:** OVHcloud VPS-1 (empresa francesa; 2 núcleos, 4 GB y 40 GB), **desde 3,81 € al mes más IVA** (4,61 € con IVA), con la IP incluida. Falta comprobar si ese «desde» exige permanencia y si se puede elegir un centro de datos de la UE. El CPX22 de Hetzner (2 núcleos, 4 GB, 80 GB; 16,99 € en Finlandia y 19,99 € en Alemania) no sirve de plan B: hoy tampoco se puede contratar.
- **Qué cambia el coste:** con OVHcloud, unos 2,60 € menos al mes; con el CPX22, si vuelve, unos 13 € más al mes (unos 20,56 € con IVA en vez de 7,25 €). Decisión para Miguel antes del 11 (§6, n.º 1).
- **No vale** un alojamiento sin disco, como Vercel: la base es un archivo.
- **Copia de pruebas (I1):** en el mismo servidor, con otro `DATA_DIR`, otro puerto y un subdominio. 0 € de más.
- **Si falla:** se cae todo a la vez. Así:
  - Si se cuelga el programa, hoy hay que volver a arrancarlo a mano. Que lo haga el sistema solo está **(por hacer)**.
  - Si se pierde el servidor entero, se crea otro, se instala (`docs/publicar.md` §2), se restaura la última copia (`scripts/restore.mjs`) y se cambia el dominio a la IP nueva. Estimado: entre una y dos horas, y se pierde lo hecho desde la última copia (como mucho, un día).
- **Si se llena el disco**, la base deja de guardar. Hay que vigilarlo (§7).

### 4.4 Base de datos
- **Qué:** SQLite, el que viene dentro de Node 24 (`node:sqlite`, sin nada que instalar), en un solo archivo, `DATA_DIR/app.db`. Va en modo WAL, para que se pueda leer mientras alguien escribe. La base local de hoy ocupa unos 58 MB, casi todo catálogo. El esquema se crea solo al arrancar (`lib/dbcore.mjs`). Las tablas nuevas se añaden con cambios sueltos, no con migraciones numeradas (B3, pendiente).
- **Por qué:** para un servidor y la beta, sobra. No cuesta nada, no hay otro servicio que se pueda caer y la copia es un archivo.
- **Coste:** 0 €.
- **Si falla:** si el archivo se estropea, la web no arranca o `/salud` da error. Se restaura la última copia: el guion comprueba la integridad antes de darla por buena.
- **Cuándo se pasaría a PostgreSQL:** cuando haga falta más de un servidor a la vez: para no cortar el servicio en cada actualización, para repartir la carga o si las escrituras empiezan a hacer cola (muchos chats y tratos a la vez). Mientras un servidor aguante, no se cambia. Las consultas están juntas en `lib/`, lo que facilita el paso. Antes conviene hacer B3: migraciones numeradas.

### 4.5 Ficheros y fotos de usuarios
- **Qué:** las fotos del garaje y de los anuncios están en `DATA_DIR/uploads/`. El servidor comprueba el tipo real y el tamaño (`lib/photo.mjs`). La foto del garaje la ven su dueño y, si el garaje es público, los demás. Los modelos 3D de usuarios están apagados (`FEATURE_3D`).
- **Por qué:** es lo más simple. En 40 GB caben unas 44.000 fotos aunque todas tuvieran el tamaño máximo.
- **Coste:** 0 €. Van en el disco del servidor.
- **Después:** B5 pone las fotos tras una sola capa, para pasar a un almacenamiento externo cambiando una variable. Se hará cuando el disco pase de la mitad o cuando haya varias fotos por anuncio (B6).
- **Si falla:** si se pierde una foto, el anuncio sale sin ella. Se recupera de la copia, que guarda `uploads/` junto con la base.

### 4.6 Reconocimiento por foto (solo en la app) **(por hacer)**
1. **Si va en blíster:** el móvil lee el código del cartón (cinco letras y números, p. ej. HKC43) y lo busca en el catálogo. Es gratis y la foto no sale del teléfono. Esa búsqueda ya existe (`lib/movil.ts`). En nuestro catálogo, el código deja 5 coches o menos en el 82 % de los casos.
2. **Si va suelto:** la foto va a nuestro servidor y de ahí a **Claude Haiku 5.5**. Haiku devuelve el nombre, el color y el texto que ve; el servidor busca en el catálogo y enseña 5 opciones. La persona elige o busca a mano.
3. **Solo se manda la foto.** El móvil la vuelve a dibujar en un lienzo antes de enviarla y así se pierden el EXIF y el GPS (ya es así en el prototipo). El servidor no envía nada más: ni usuario ni ubicación. La foto no se guarda. Las fotos de la wiki no se envían (T-5005).

- **Por qué Haiku:** en la primera prueba con 20 fotos de Miguel (9 dic), los 10 coches **en blíster** salen entre las 5 opciones en 10 de 10 fotos de delante y en 10 de 10 de detrás. **Faltan los coches sueltos**, que es justo lo que se le pide: la prueba del plan (más del 70 % con 100–200 fotos) no está hecha. Tarda unos 2 segundos. El Qwen local no lee bien el código de detrás y necesitaría el PC de casa siempre encendido.
- **Coste:** unos 0,0003 $ por foto (medido el 9 dic) y unos 0,39 $ por cada 1.000 (estimado el 8 dic).
- **Tope de 5 céntimos por foto:** el servidor reduce la foto a 1.000 px como mucho y limita la respuesta. Así, una foto no puede pasar de unas décimas de céntimo.
- **Topes que se proponen:**
  - **20 fotos al día y 120 al mes por usuario**: así nadie pasa de unos 5 céntimos al mes;
  - un tope diario para toda la web;
  - **saldo de prepago sin recarga automática**: si se gasta, se para y no se cobra más.
- **Repaso con Sonnet:** fuera al principio. Con él, una foto dudosa cuesta unos 0,8 céntimos y se rompería el tope mensual por usuario.
- **Si falla** (Claude caído, saldo agotado o tope del usuario alcanzado): la app dice «Ahora no puedo reconocerlo» y ofrece buscar a mano. La lectura del cartón sigue funcionando. Se recupera sola al volver el servicio o al recargar el saldo.
- **Privacidad:** Anthropic está en EE. UU. y la política de privacidad tiene que decirlo. Sus condiciones para fotos de usuarios están sin verificar: hay que leerlas antes del 15.

### 4.7 Avisos en el móvil **(por hacer)**
- **Qué:** el complemento oficial de avisos de Capacitor, con Firebase Cloud Messaging para Android y para iPhone (Firebase los pasa al servicio de Apple). El servidor guarda el código de cada móvil y avisa de lo mismo que hoy va por correo: mensajes, pasos del trato y deseos a la venta. Las preferencias de aviso de «Mi cuenta» (`notify_msgs`, `notify_wish`) ya existen.
- **Por qué:** Apple lo valora y lo pide el plan (fase 3, punto 1). Una sola vía para los dos sistemas.
- **Coste:** 0 € (Firebase Cloud Messaging se anuncia gratis; sin verificar hoy).
- **Si falla:** el aviso no llega, pero el mensaje sigue en la web y el correo sale igual. Se arregla solo cuando vuelve el servicio. Si Google retira un código, se borra.

### 4.8 Correo
- **Qué:** envío por SMTP con nodemailer (`lib/mail.ts`). Vale cualquier proveedor: basta con cambiar `SMTP_URL`. Sale el texto plano para verificar el correo, recuperar la contraseña, los avisos de tratos y deseos y los cierres por plazo. Sin `SMTP_URL`, los correos se guardan como archivos en `outbox/` (solo en local).
- **Topes que ya existen:** 250 avisos al día para toda la web (`MAIL_ALERTS_PER_DAY`), repartidos por tipo, y topes por usuario y por dirección.
- **Recomendado:** Brevo (empresa de la UE), plan gratis de **300 correos al día** para siempre. Encaja con el tope de 250 avisos. Los de contraseña y verificación van aparte. El plan de pago empieza en unos 9 $ al mes (fuente de terceros).
- **Hace falta:** SPF, DKIM y DMARC en el dominio (I2) y un buzón para recibir el correo de contacto (`LEGAL_EMAIL`).
- **Si falla:** el correo no sale, pero la acción del usuario sigue adelante y queda `[mail] no se pudo enviar` en el registro. Se cambia de proveedor cambiando `SMTP_URL`.

### 4.9 Pagos
- **Hoy:** no hay pasarela. El trato se cierra entre usuarios con el dinero fuera. Cada parte marca su paso (pagado, enviado y recibido) y hay plazos automáticos que el servidor repasa cada hora (`lib/dealcore.mjs`, tabla en `docs/publicar.md`). El carrito y la caja (§4.14) abren esos mismos tratos, ya reservados, sin cobrar.
- **Por hacer (fase 3, punto 3):** Stripe Connect **en modo de pruebas**, sin dinero de verdad, hasta que haya titular. Los datos de tarjeta solo los ve Stripe. Hará falta abrir la política de seguridad de la web a Stripe.
- **Coste en pruebas:** 0 €.
- **Coste real**, cuando lo haya:
  - tarjeta europea, 1,5 % + 0,25 € por pago;
  - con Connect, 2 € al mes por vendedor activo y 0,25 % + 0,10 € por transferencia si las tarifas las pone la plataforma, o nada de eso si las pone Stripe.

  Se recomienda la segunda: con 100 vendedores activos, la primera serían 200 € al mes fijos.
- **Si falla:** el botón de pagar da error y el trato puede seguir como hoy, con el dinero fuera. No se pierde nada.
- **Para no cerrar la puerta:** el trato ya tiene sus pasos y su estado. El pago será un paso más, no otro sistema.

### 4.10 Copias de seguridad
- **Qué hay:** `npm run backup`. Saca una foto coherente de la base aunque se esté usando (`VACUUM INTO`), copia `uploads/` y los modelos 3D, comprueba la integridad y guarda las 14 últimas. `scripts/restore.mjs` restaura en una carpeta nueva y borra las sesiones y los enlaces antiguos.
- **Por hacer (I3, B4):**
  - que se ejecute cada noche;
  - que la copia se lleve, cifrada, **fuera del servidor**;
  - una restauración hecha de verdad.
- **Recomendado:** Hetzner Storage Box BX11, 1 TB por 3,20 € al mes, sin permanencia. La copia tiene que cifrarse antes de salir **(por hacer)**: hoy `backup.mjs` no cifra.
- **Si falla:** si una noche no hay copia, el aviso tiene que llegar por correo **(por hacer)**. Tras una restauración, las cuentas borradas después de la copia hay que volver a borrarlas (`docs/publicar.md` §3).

### 4.11 Registro de errores
- **Qué hay:** los errores salen en el registro del sistema con una etiqueta (`[arranque]`, `[mail]`, `[plazos]`). `/salud` responde `ok` si el programa y la base contestan.
- **Recomendado para el 17 (por hacer):** el registro del sistema y un vigilante externo gratuito que mire `/salud` cada pocos minutos y avise por correo. Sentry tiene un plan gratis de unos 5.000 errores al mes (fuentes de terceros): se añade si los registros se quedan cortos.
- **Coste:** 0 €.
- **Si falla:** si el vigilante no avisa, nos enteramos por los usuarios. Por eso conviene un vigilante de fuera, no dentro del mismo servidor.

### 4.12 Configuración por entorno
- **Qué hay:** una sola lista en `lib/config.mjs`, que se comprueba al arrancar en producción (`instrumentation.ts`).
  - Si falta `SITE_URL` (con https), `SMTP_URL`, `MAIL_FROM`, `DATA_DIR` o los cinco datos legales `LEGAL_*`, la web no arranca y dice qué falta.
  - Tampoco arranca si el catálogo está vacío o si la base tiene las cuentas de ejemplo.
  - Opcionales: `ADMIN_USER_IDS`, `MAIL_ALERTS_PER_DAY`, `TRUSTED_PROXIES`, `BACKUP_DIR`, `FEATURE_3D` y `EBAY_CAMPAIGN_ID`.
  - Precios de eBay (opcionales, `lib/precios-core.mjs`): `EBAY_CLIENT_ID`, `EBAY_CLIENT_SECRET`, `PRECIOS_EBAY_AGREGADOS` (apagado por defecto; solo `1` con permiso escrito de eBay), `PRECIOS_EBAY_TOPE_DIA` (500 por defecto, máximo 4500) y `PRECIOS_EBAY_MERCADO` (`EBAY_ES` por defecto), `PRECIOS_EBAY_RESERVA_FICHAS` (llamadas del tope diario que el refresco programado deja para las fichas; por defecto la mitad del tope, nunca más que el tope) y `PRECIOS_EBAY_HISTORICO` (apagado por defecto; con `1` exacto guarda una foto diaria del resumen y la ficha enseña el mínimo y máximo de los últimos 30 días). Ver `trabajo/precios/entrega.md` y `entrega-2.md`.
  - **Cómo se actualizan los precios de eBay:**
    - Al abrir una ficha, si la caché del coche tiene más de 6 h (15 min si falló o fue parcial), se pide de nuevo a eBay. Es la única llamada que hace la web, y gasta del tope diario.
    - Los listados (Descubrir, mercado) nunca llaman a eBay: leen la caché válida de toda la página en una sola consulta (`preciosTarjetas`) y, si no hay, la mediana propia. Sin dato, la tarjeta no enseña precio.
    - Refresco programado: `npm run precios:refrescar` (`scripts/refrescar-precios.mjs`, lógica en `lib/refresco-precios.mjs`), con `--dry-run` (cuenta y no llama ni escribe) y `--limite=N`. En el servidor lo lanza `deploy/minicarcollection-precios@.timer` a las 07:00; no lo instala `instalar.sh` y no se activa hasta tener permiso de eBay y claves.
    - Cola por prioridad: coches con anuncios activos, en garajes, en deseos, en listas y el resto. Los cuatro primeros grupos se refrescan cada día; el resto, cada 7 días si la última vez hubo muestra y cada 30 si no. Lo nunca refrescado entra siempre. El estado vive en la tabla `price_refresh`.
    - Una búsqueda sirve para todas las versiones con el mismo texto de búsqueda (marca + nombre): la consulta es idéntica y el resumen se calcula aparte para cada versión, así que no se pierde precisión.
    - Gasta como mucho `tope − reserva` llamadas al día y para al llegar, tras 3 errores seguidos o si no hay tasas del BCE. Sin claves sale con código 1; con el interruptor apagado no llama y borra la caché de eBay.
    - Histórico: tabla `price_history` (un resumen por coche, mercado y día: mínimo, mediana, máximo y número de anuncios, nunca anuncios). Se borra lo que pasa de 30 días; si se apaga `PRECIOS_EBAY_HISTORICO`, se borra todo y la ficha no lo enseña. Hacen falta al menos 2 días con dato.
    - Las dos tablas llegan con la migración v8 de `lib/dbcore.mjs`.
- **Tres entornos:** local (carpeta `data/` y correos en `outbox/`), pruebas (el mismo servidor con otro `DATA_DIR`) y producción.
- **Por hacer (B2):** añadir las claves nuevas a la misma lista: Claude, los topes de fotos, Firebase y Stripe. La web no arrancará con una clave de Stripe real mientras no haya titular.
- **Si falla:** la web no se abre con una configuración incompleta y el registro dice qué falta. Es mejor eso que abrir a medias.

### 4.13 Historial de ventas por modelo
- **Qué:** `/coche/[id]/historial` (web) y `/m/coche/[id]/historial` (app), con el mismo componente `components/HistorialVentas.tsx`. Foto y nombre, resumen (ventas, último precio, mínimo, mediana y máximo), gráfico y tabla de ventas (fecha, precio, estado y formato).
- **Datos:** solo ventas cerradas en la web: `listings` con `status = 'sold'` y `sold_at`. Son las mismas filas que la cinta «Últimas ventas» (`lib/market.ts › sales`), filtradas por modelo en `lib/historial-ventas.mjs › ventasDeModelo`. No usa eBay (son precios pedidos), no estima nada y no rellena huecos. Si el vendedor o el comprador es una cuenta de la semilla (`USUARIOS_DE_EJEMPLO`), la página avisa de que son datos de ejemplo. Sin ventas, solo dice «Aún no hay ventas registradas de este modelo», sin gráfico.
- **Gráfico:** SVG propio pintado en el servidor, sin librería, igual que `PriceChart` de la ficha. Tiene dos vistas por enlace (`?vista=linea|velas`) y cuatro rangos (`?rango=30d|90d|1a|todo`; por defecto, todo).
  - Línea: un punto por venta, sobre un eje de fechas real.
  - Velas: apertura, máximo, mínimo y cierre por día (30 días), semana desde el lunes (90 días) o mes (1 año y todo). Un periodo sin ventas no lleva vela y una sola venta es una raya.
  - El valor sale al pasar el ratón o al tocar, con `components/ChartTip.tsx`, el único trozo de cliente.
  - Hay dos tamaños de SVG, ancho y estrecho, que se cambian por CSS a 640 px. Estilos en `app/estilos/historial.css`. La tabla es la alternativa accesible.
- **Entradas:** enlace en la sección «Historial de ventas» de la ficha web y en la ficha de la app. Cada elemento de la cinta «Últimas ventas» de la portada lleva al historial de su modelo (antes llevaba a la ficha).
- **Pruebas:** `pruebas/auto/historial.test.mjs` (consulta, línea, velas por día, semana y mes, una sola venta, sin ventas, rangos y eje). Capturas y entrega: `trabajo/historial/`.
- **Mercado de valores (`/tendencias`, icono de la gráfica en la barra):** la puerta a todos esos historiales. Misma estructura que Descubrir y `/mercado` (cabecera, buscador, filtros de Descubrir a la izquierda, rejilla de 48, orden y paginación) sobre **todo el catálogo**. Cada tarjeta enlaza a `/coche/[id]/historial` y lleva nº de ventas, último precio y fecha, con minigráfico (`components/Minigrafico.tsx`) desde 2 ventas, o «Sin ventas todavía».
  - Órdenes: «Recién vendidos» (por defecto), «Más ventas», «Más baratos» y «Más caros» (por el último precio de venta) y «Por nombre». Los cuatro primeros ponen primero los modelos con ventas y después el resto del catálogo en el orden de Descubrir. Filtro extra: «Solo con ventas».
  - Bloque «Últimas ventas» (8 tarjetas, solo en la página 1) y pestaña `?ver=ventas` con la tabla de las 50 últimas: cada fila lleva al historial del modelo y al anuncio. Es la tabla que tenía antes la página.
  - Datos: `lib/mercado-valores.mjs`. El agregado por modelo (`AGREGADO`: n, última fecha y último precio) es una sola lectura por el índice parcial `listings_vendidas(car_id, sold_at, price) WHERE status = 'sold' AND sold_at IS NOT NULL`, y la página va en dos tramos: los modelos con ventas, ordenados desde el agregado, y el resto por el índice del catálogo, quitándolos por rid. Así no hay que ordenar 81.000 filas a mano. Las ventas de las 48 tarjetas salen de una sola consulta (`ventasDePagina`). Consultas medidas sobre 91.994 fichas: 3–4 ms por página en los órdenes de venta y 16 ms por nombre. El índice lo crea `asegurarIndice()` en la primera visita (`CREATE INDEX IF NOT EXISTS`); está pendiente pasarlo a una migración numerada de `lib/dbcore.mjs`.
  - Mismo criterio que el historial: solo ventas cerradas en la web, con aviso de datos de ejemplo si alguna es de una cuenta de la semilla. Una base de producción (`scripts/base-produccion.mjs`, `docs/publicar.md`) nace con 0 anuncios, así que nace sin ventas: todo sale «Sin ventas todavía» y no aparece el bloque de últimas ventas. Se apaga con `FEATURE_TENDENCIAS=0`. La app (`/m`) no tiene esta página.
  - Pruebas: `pruebas/auto/mercado-valores.test.mjs` (agregado e índice, cinco órdenes, paso entre tramos al paginar, «Solo con ventas», alcance, ventas de una página, últimas ventas y minigráfico).

### 4.14 Carrito y caja del mercado
- **Qué:** el comprador aparta anuncios en un carrito (`/carrito`, icono con contador en la barra) y pasa por caja (`/carrito/caja`). «Comprar» en un anuncio suelto lleva a la misma caja con ese anuncio solo (`/carrito/caja?l=ID`). Cada anuncio, en tarjeta (`/mercado`, `/m/mercado`, «Más anuncios»), en su página y en las ofertas de la ficha, tiene «Comprar», «Añadir al carrito» y «Contactar con el vendedor» (el formulario de siempre que abre el trato y el chat, ahora en `/anuncio/ID#contactar`).
- **Sin pasarela:** la caja no cobra. Reserva los anuncios y abre un trato por anuncio que nace en «reservado» (`accepted`, como si el vendedor ya hubiera aceptado), con el aviso `#buynow` en el chat y el correo y el aviso al móvil de siempre (`notifyDeal`, `pushDeal`). Después, pago, envío y recepción siguen los pasos y plazos del trato (§4.9). En pantalla se dice que es una demostración sin pago.
- **Datos:** tabla `cart_items(user_id, listing_id, created_at)` (migración 9 de `lib/dbcore.mjs`). Lógica sin Next en `lib/carrito.mjs` (`cartAdd`, `cartRows`, `checkout`); acciones en `app/carrito-actions.ts`; botón en `components/Carrito.tsx`; filas en `components/CarritoFilas.tsx`; estilos al final de `app/estilos/mercado.css`. El carrito no reserva: un anuncio vendido, reservado o retirado sigue en él, aparte y marcado, hasta que se quita.
- **Reglas:** ni lo propio, ni lo vendido o reservado, ni de un vendedor que te bloqueó, ni con dos tratos previos por el mismo anuncio (las mismas que «Lo quiero»). Máximo 50 anuncios. Sin sesión, el botón lleva a entrar y vuelve a la página.
- **Carrera:** la caja va en una transacción `BEGIN IMMEDIATE` y reserva con `UPDATE … WHERE status = 'active'`. Si dos compradores confirman a la vez, gana uno; el otro vuelve a la caja con el aviso y el anuncio queda marcado en su carrito. Es todo o nada: si un anuncio ya no está o el total cambió, no se reserva ninguno.
- **Pedidos:** uno por anuncio, agrupados por vendedor en pantalla. Cada vendedor ve solo su trato y el envío se acuerda con él.
- **Cuentas:** borrar la cuenta vacía su carrito y quita sus anuncios de los carritos ajenos. La exportación de datos incluye el carrito.
- **Pruebas:** `pruebas/auto/carrito.test.mjs` (añadir y quitar, lo propio y lo vendido, caja, total cambiado, todo o nada, trato abierto que pasa a reservado y carrera con dos hilos). Entrega y capturas: `trabajo/carrito/`.

### 4.15 Lotes, tiendas y particulares
- **Qué:** un anuncio puede ser un lote de varios coches y un vendedor puede vender como tienda (profesional) o como particular. La portada tiene pestañas «Lotes», «Tiendas» y «Particulares» en el escaparate, y el mercado filtra por ellos (`/mercado?tipo=lote|suelto`, `?vende=tienda|particular`; en móvil, fila de chips en `/m/mercado`). Las cartas llevan la insignia «Lote» o «Tienda».
- **Datos:** migración 10 de `lib/dbcore.mjs`: `listings.is_lot INTEGER NOT NULL DEFAULT 0` y `users.seller_type TEXT NOT NULL DEFAULT 'particular'`. Lo que ya existía queda como pieza suelta y particular: no se reclasifica nada. Lo marca el propio usuario: casilla «Es un lote de varios coches» al vender (`createListing`) y «Cómo vendes» en `/cuenta#vendo` (`setSellerType`).
- **Consultas:** `lib/market.ts` (raíles `lote`, `tienda`, `particular`; facetas `tipo` y `vende`).
- **Demo:** solo la semilla (`scripts/seed-demo.mjs`) pone ejemplos: una cuenta de demo como tienda y cuatro anuncios de demo como lotes.

### 4.16 Fotos del catálogo: en su blíster primero
- **Qué:** cada modelo puede tener varias fotos. La principal es la del coche en su blíster, cartón o caja, si pasa el filtro de calidad; si no, la suelta. La ficha (`/coche/[id]` y `/m/coche/[id]`) enseña las dos con pestañas «En su blíster» / «Fuera» (accesibles por teclado), y cada foto lleva su crédito. Las tarjetas usan la principal. Las fotos verticales se ven con `object-fit: contain` y sin recorte de fondo.
- **Sin guardar imágenes:** se siguen enlazando desde las wikis de Fandom (CC BY-SA) y se guarda solo la URL, el autor (el que subió el archivo) y la página del archivo. Fandom no declara una licencia por archivo, así que `licence` queda vacía. Wikimedia Commons está permitido como fuente, pero en este lote no se ha usado.
- **Datos:** migración 11 de `lib/dbcore.mjs`:
  - `car_photos`: una fila por foto. Campos: `kind` (blister, suelto u otro), url, archivo, fuente, página, autor, licencia, medidas, orden, `ok`, `why` (por qué se descartó) y `origin` (cómo se reconoció).
  - `photo_pages`: control de páginas hechas, para poder reanudar.
  - `cars.image_wiki`: la imagen original del importador.
  - `cars.image_kind`: el tipo de la principal.
  - `cars.image_url` sigue siendo lo que se pinta. Sin filas nuevas, el modelo conserva su imagen de antes. Para volver atrás: `UPDATE cars SET image_url = image_wiki`.
  - Reimportar el catálogo (`scripts/import-catalog.mjs`) no pisa la principal.
- **Proceso:** `scripts/fotos-catalogo.mjs`, por lotes y reanudable. Opciones: `--marca`, `--limite`, `--desde`, `--mezcla`, `--rehacer`, `--seco` y `--contar`.
  - Lee el wikitexto ya guardado del catálogo y pide a la API de MediaWiki solo `imageinfo` (medidas y autor), de 50 en 50 archivos, con 400 ms entre peticiones y caché en `data/catalog/<marca>/raw/fotos-info.json`.
  - El clasificador y el filtro están en `lib/fotos.mjs` y explican su decisión.
  - Lo que el filtro no ve: si el blíster está tapado, roto o tiene reflejos, o si la foto es de otro coche.
- **Pruebas:** `pruebas/auto/fotos.test.mjs`. Entrega, cifras y capturas: `trabajo/fotos/`.

## 5. Coste

**Primer mes** (diciembre):

| Pieza | Coste |
|---|---|
| Dominio | unos 12 € al año (plan: 10–15 €) |
| Servidor: Hetzner CX23 (o plan B, OVHcloud VPS-1) | 5,99 € + IVA (OVHcloud: desde 3,81 € + IVA) |
| Copias fuera (Storage Box BX11) | 3,20 € + IVA |
| Cuentas de tienda | 25 $ (Google, una vez) + 99 $ (Apple, un año) |
| Claude Haiku | 0 $ con los créditos de Claude Max, o 5 $ de compra mínima de prepago |
| Correo, avisos, compilación del iPhone, errores y pagos en pruebas | 0 € |
| **Total** | **unos 23 € con el 21 % de IVA + 124–129 $** (unos 20 € con OVHcloud; unos 36 € con el CPX22) |

El plan ya contaba con unos 140 € para tiendas, dominio y servidor. Esto añade unos 4 € de copias y, como mucho, 5 $ de IA. De los 200 € quedan unos 50, según el cambio del dólar (estimado). **Ojo:** esa cuenta no incluye al abogado (T-5005), obligatorio antes del 16 para abrir al público. Su precio no se conoce y puede no caber en esos 50 €.

**Al mes, con 1.000 usuarios activos:**

| Pieza | Coste al mes |
|---|---|
| Servidor | 7,25 € si basta el CX23 (probable con un proceso y SQLite; sin medir); 4,61 € con OVHcloud VPS-1; 20,56 € con el CPX22. Si no basta, el siguiente tamaño: CX33, 8,99 € + IVA (hoy no disponible), u OVHcloud VPS-2, desde 7,21 € + IVA |
| Copias | 3,87 € |
| Dominio y Apple, repartidos por meses | unos 1 € + 8,25 $ |
| Claude Haiku (20.000 fotos, 20 por usuario) | 6–8 $; con los topes, como mucho unos 47 $ |
| Correo | 0 $ si no pasa de 300 al día; si pasa, unos 9 $ |
| Avisos, compilación y errores | 0 $ (dentro de los planes gratis) |
| Pagos | 0 € fijos con «Stripe pone las tarifas»; las comisiones salen de cada venta |
| **Total** | **unos 12 € + 14–25 $; en el peor caso, unos 12 € + 64 $** (con OVHcloud, unos 10 €; con el CPX22, unos 25 €, más lo mismo en $) |

## 6. Decisiones para Miguel y Nacho

| # | Decisión | Recomendación |
|---|---|---|
| 1 | Alojamiento (T-5003). **Antes del 11** | Hetzner Cloud CX23 en la UE si el panel deja contratarlo. Si no, OVHcloud VPS-1 (antes, comprobar permanencia y centro de datos en la UE). No esperar al CPX22: hoy tampoco está disponible y cuesta unos 13 € más al mes |
| 2 | Dominio y registrador (T-5003) | Uno que deje editar el DNS (para el correo) y, si puede ser, reenviar el correo de contacto. Comprobar que el nombre está libre en `.com` y `.es` |
| 3 | Correo (T-5004) | Brevo gratis (300 al día). Pasar al de pago solo si se llena |
| 4 | Copias fuera | Hetzner Storage Box BX11, con la copia cifrada (cifrado por hacer) |
| 5 | Saldo de Claude | Depende de leer las condiciones de los créditos de Claude Max (T-5011) **antes del 15**. Hablan de «tus propias aplicaciones», pero no dicen nada claro del uso comercial ni del contrato de encargado para fotos de probadores reales. Si no queda claro, desde el principio una cuenta de API de prepago (5 $) sin recarga automática |
| 6 | Topes de fotos | 20 al día y 120 al mes por usuario, más un tope diario para toda la web. Sin repaso de Sonnet al principio |
| 7 | Avisos | Firebase Cloud Messaging para Android y iPhone |
| 8 | Compilar el iPhone | Codemagic gratis, con la cuenta de Apple (T-5007) |
| 9 | Registro de errores | Registro del servidor y un vigilante externo gratuito de `/salud` (por hacer). Sentry, solo si hace falta |
| 10 | Cierre del trato (T-5008) | Trato guiado dentro de la web con el dinero fuera (hoja de ruta §5), ya programado. Stripe en pruebas para la beta |
| 11 | Tarifas de Stripe Connect | Que las ponga Stripe (sin cuota por vendedor), al menos al principio |
| 12 | Copia de pruebas | En el mismo servidor, en un subdominio, sin coste |

## 7. Riesgos y lo que falta para el 15 y el 17

- **Un solo servidor:** si se cae, se cae todo. Se acepta para la beta. La salida es la copia diaria más una restauración ensayada.
- **Disco lleno:** `/salud` no lo mira hoy. Hay que añadir un aviso cuando el disco pase del 80 %.
- **Apple puede rechazar la app** aunque lleve el escáner y los avisos. No afecta a la web ni a Android.
- **Google:** 12 probadores durante 14 días (T-5012). Si se consiguen el 15, los 14 días acaban el 29 y queda la revisión de Google: la tienda pública, en enero.
- **Privacidad:** antes de abrir, la política tiene que nombrar a Hetzner, Brevo, Anthropic, Google (Firebase) y, cuando llegue, Stripe. Hacen falta además los datos del titular (T-5005).
- **Sin titular no hay web pública:** la web no arranca en producción sin los cinco datos legales `LEGAL_*`.
- **TestFlight:** los probadores externos necesitan la revisión beta de Apple, que puede no llegar el 15. Los internos (de la cuenta de App Store Connect) no la necesitan.
- **Google Play:** antes de la prueba cerrada pide una dirección web con la política de privacidad, el formulario de seguridad de los datos y la verificación de identidad de la cuenta.
- **RGPD:** contratos de encargado del tratamiento con Hetzner (u OVHcloud), Brevo, Anthropic y Google, y garantías para enviar datos a EE. UU. (Anthropic y Firebase).
- **Servidor:** entrada solo con llave SSH (sin contraseña), cortafuegos con solo los puertos de la web y SSH abiertos, y actualizaciones automáticas de seguridad **(por hacer)**.

## 8. Fuentes

Precios de fuera consultados el 9 de diciembre de 2026, salvo que se indique otra cosa:
- **Hetzner CX23** (5,99 € con IPv4, «no disponible») y CX33 (8,99 €): https://www.hetzner.com/cloud/cost-optimized
- **Hetzner CPX22** (16,99 € en Finlandia, 19,99 € en Alemania, «no disponible»): https://www.hetzner.com/cloud/regular-performance
- **OVHcloud VPS-1** (desde 3,81 € + IVA, 4,61 € con IVA) y VPS-2 (desde 7,21 € + IVA): https://www.ovhcloud.com/es-es/vps/ y https://blog.ovhcloud.com/vps-2027/ (IP incluida). Permanencia y centros de datos: sin verificar.
- **Hetzner Storage Box BX11**, 3,20 €: https://www.hetzner.com/storage/storage-box/bx11/ (resumen de búsqueda).
- **Codemagic**, 500 minutos gratis en M2 (no en cuentas de equipo) y 0,095 $ por minuto: https://docs.codemagic.io/billing/pricing/
- **Brevo**, 300 al día gratis: https://help.brevo.com/hc/en-us/articles/208580669. Starter desde 9 $: fuentes de terceros (confianza media).
- **Stripe**, tarifas leídas en la propia página: https://stripe.com/es/pricing y https://stripe.com/es/connect/pricing
- **Sentry**, plan gratis de unos 5.000 errores al mes: fuentes de terceros, como https://last9.io/blog/sentry-pricing/ (confianza media).
- **Claude Haiku y los créditos de Claude Max**: `trabajo/investigacion/reconocer-por-foto-2026-12-08.md` (consultado el 8 de diciembre; medición del 9 de diciembre).
- **Cuentas de tienda (25 $ y 99 $), dominio y servidor previstos**: `docs/plan-de-accion.md` (sin verificar hoy).
- **Firebase Cloud Messaging gratis**: sin verificar.
