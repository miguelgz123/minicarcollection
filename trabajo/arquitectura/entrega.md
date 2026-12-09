# B1 · Documento de arquitectura · entrega

Fecha: 2026-12-09 · Agente: productor · Resultado: `docs/arquitectura.md` (unas 250 líneas), para que lo aprueben Miguel y Nacho.

## Qué se ha hecho
Documento en español llano. Cubre las 12 piezas del encargo: web, app, servidor, base de datos, fotos, reconocimiento, avisos, correo, pagos, copias, errores y configuración. De cada una dice qué se usa, por qué, cuánto cuesta y qué pasa si falla. Lleva además:
- un esquema en texto y una tabla de dónde vive cada dato;
- el coste del primer mes y el de 1.000 usuarios activos;
- 12 decisiones con su recomendación;
- los riesgos y las fuentes con fecha.

Lectura elegida: el objetivo de fechas es el del encargo del 9 dic (apps en prueba el 15 y web pública el 17), aunque el §0 del plan todavía diga otras.

## Comprobado en el código
- `lib/config.mjs` e `instrumentation.ts`: estas son las variables obligatorias y los dos bloqueos al arrancar (catálogo vacío y cuentas de ejemplo). `PRUEBA_LOCAL` se salta la comprobación.
- `lib/dbcore.mjs`: SQLite con `node:sqlite` en modo WAL. El esquema se crea al arrancar y las columnas nuevas se añaden con `ALTER` sueltos, sin migraciones numeradas.
  - Las sesiones se guardan como resumen y las contraseñas con scrypt (`lib/auth.ts`).
  - La tabla `devices` sirve para los topes de intentos, no para avisos.
- Base local: 56.404 fichas, 46.970 con `toy_number`, 58 MB.
- `lib/paths.mjs`: todo cuelga de `DATA_DIR`.
- Fotos: `lib/photo.mjs` (900 KB y 2.000 px como máximo, y comprueba el tipo real) y `app/foto/*` (privadas salvo garaje público). Se guardan en `uploads/<gid>.webp` y `uploads/anuncio-<id>.webp`.
- `lib/mail.ts`: SMTP con nodemailer, o `outbox/` si no hay `SMTP_URL`.
- `lib/notify.ts`: tope de 250 avisos al día (`MAIL_ALERTS_PER_DAY`), repartido 35/45/20, más topes por usuario.
- `scripts/backup.mjs` y `restore.mjs`: copia con `VACUUM INTO`, `uploads` y `3d/models`, comprobación de integridad y las 14 últimas. Al restaurar se borran sesiones y enlaces.
- `lib/startup.ts`: los plazos de los tratos se repasan cada hora.
- `app/salud/route.ts`: solo hace `SELECT 1`.
- Ningún servicio de fuera integrado: no hay rastro de Stripe, Sentry, Firebase, Anthropic ni Capacitor en `lib/`, `app/` ni `components/`.
  - No hay proyecto Capacitor (ni `android/`, ni `ios/`, ni `capacitor.config`).
  - El prototipo `/m` existe. `lib/movil.ts` ya busca por código del cartón.
- `next.config.mjs`: política de seguridad cerrada a `self` y a la wiki (Stripe necesitará abrirla). La cámara solo se permite en `/m`.
- `public/sw.js`: solo la página «Sin conexión».
- `pruebas/auto/web.test.mjs`: 27 pruebas.

## Fuentes de fuera
Todas consultadas el 2026-12-09. Las URL están en el §8 del documento.
- Hetzner CX23 y Storage Box BX11: resúmenes de búsqueda.
- Codemagic: documentación oficial.
- Brevo: la oficial para el plan gratis; terceros para el de pago.
- Stripe: leído en la propia página, `/es/pricing` y `/es/connect/pricing`.
- Sentry: solo terceros.
- Claude: la investigación del 8 dic.

## Dudas y sin verificar
- **Hetzner CX23:** resuelto en la ronda 2 (ver abajo). Sigue sin comprobar está comprobado cómo factura Hetzner el IVA a un particular español: se ha supuesto el 21 %.
- **Firebase Cloud Messaging gratis:** sin comprobar hoy.
- **Condiciones de Anthropic** para fotos de usuarios: sin leer.
- **Créditos de Claude Max:** no está claro que valgan para una app comercial. Por eso la recomendación es usarlos solo con probadores.
- **Caddy:** limitar peticiones por IP probablemente necesita un módulo aparte, sin verificar. `docs/publicar.md` deja elegir entre Caddy y nginx.
- **Restaurar el servidor en una o dos horas:** es una estimación. No se ha ensayado (B4).
- **Que un CX23 aguante 1.000 usuarios activos:** sin medir.
- **Conversión de dólares a euros:** no se ha hecho. «Quedan unos 50 €» parte de los 140 € que estima el plan.
- **Topes de fotos propuestos** (20 al día y 120 al mes): los he calculado para cumplir 5 céntimos por usuario al mes con 0,39 $ por cada 1.000 fotos. Con ellos, una colección de 300 coches sueltos no entra en un mes; los de blíster no cuentan, porque los lee el móvil. Lo deciden Miguel y Nacho.
- **El tope de correo de 250 avisos** no cuenta los de contraseña ni los de verificación. Con mucho uso se podría pasar de los 300 diarios gratis de Brevo.
- **`/salud` no mira el disco:** queda como riesgo en el §7.

## Ronda 2 (9 dic, cambios del revisor, `revision.md`)
- §4.6: el 10/10 de Haiku es con 10 coches en blíster; faltan los sueltos y la prueba del plan (>70 % con 100–200 fotos) no está hecha.
- Hetzner (§3, §4.3, §5, §6.1, §8): CX23 a 5,99 € con IPv4 incluida; el 9 dic, CX, CAX y CPX salen «currently unavailable» en hetzner.com/cloud/cost-optimized y /regular-performance (consultadas el 9 dic). Plan B: OVHcloud VPS-1, desde 3,81 € + IVA (4,61 € con IVA), 2 núcleos, 4 GB y 40 GB, IP incluida (ovhcloud.com/es-es/vps y blog.ovhcloud.com/vps-2027, consultadas el 9 dic). El CPX22 (16,99/19,99 €) no se pone de plan B porque tampoco se puede contratar. Efecto: primer mes unos 20 € con OVHcloud y unos 36 € con el CPX22, frente a unos 23 €. Decisión n.º 1 para Miguel, antes del 11. Fuente rota de docs.hetzner.com y bitdoze, sustituidas.
- Marcado **(por hacer)**: el reinicio automático (hoy `npx next start` a mano), el vigilante de `/salud`, el cifrado de las copias y el límite por IP (Caddy con un módulo aparte, sin verificar).
- §7: TestFlight externo con revisión beta de Apple; requisitos de Google Play antes de la prueba cerrada; RGPD (encargados y envíos a EE. UU.); SSH solo con llave, cortafuegos y actualizaciones.
- Decisión 5: los créditos de Max dependen de leer sus condiciones antes del 15; si no, prepago de 5 $ desde el principio.
- §5: los «unos 50 €» no cuentan al abogado (T-5005), obligatorio antes del 16; puede no caber.
- §8: enlace de Brevo cambiado a help.brevo.com/hc/en-us/articles/208580669 (no lo he abierto; lo da el revisor). Codemagic: quitado «1 compilación a la vez» y añadido que los 500 minutos no valen para cuentas de equipo (dato del revisor, no comprobado por mí).
- Fechas: coinciden con el §0 del plan (apps el 15, web el 17).
- Para quedar en 249 líneas, junté en una frase dos listas cortas (§4.4 y §4.12), sin cambiar el contenido.
- Sin verificar: si el «desde» de OVHcloud exige permanencia y si deja elegir un centro de datos de la UE; si el CX23 vuelve a estar disponible antes del 11.
