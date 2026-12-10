# Comunidad ligera: entrega

Fecha: 2026-12-10 · Productor · Encargo del gestor (9 dic): publicaciones, comentarios, «me gusta» y feed en /novedades.

## Qué hay

- **Publicaciones** de hasta 500 caracteres. Pueden llevar una foto y un coche: del garaje propio (desplegable) o del catálogo (se pega el enlace de su ficha). Cada uno borra las suyas, y con ellas se van su foto, sus comentarios y sus «me gusta».
- **Comentarios** de hasta 300 caracteres. Cada uno borra los suyos. Quien está bloqueado por el autor no puede comentar.
- **«Me gusta»:** uno por persona (clave primaria). Se pone y se quita con el mismo botón.
- **Seguir:** se reutiliza `toggleFollow` de `app/social-actions.ts`, con un botón nuevo en la página de cada publicación.
- **/novedades es el feed**, con tres pestañas:
  - «Todo» es la pestaña por defecto.
  - «Siguiendo» muestra las publicaciones de la gente que sigues y las tuyas. Sin sesión, invita a entrar.
  - «Lanzamientos» es la página de lanzamientos de antes, sin cambios.
  - Con `?anio=` sin `ver`, se abre «Lanzamientos», así que los enlaces antiguos siguen funcionando.
  - El feed se pagina de 20 en 20 (`?pag=`). Los estados vacíos no se inventan publicaciones.
- **Detalle** en /novedades/[id]: la publicación, el botón de seguir, los comentarios (con ancla `#c<id>`) y el formulario para comentar.
- **Perfil** /u/[name]: pestaña «Publicaciones», paginada con `?ppag=`. Sale si la persona ha publicado algo, o siempre en tu propio perfil.
- **Seguridad**
  - Hace falta sesión para publicar, comentar y dar «me gusta», como en el resto de la web. No hace falta tener el correo verificado.
  - Topes por usuario:
    - publicaciones: 10 por hora y 30 al día;
    - comentarios: 30 por hora y 150 al día, y 500 como máximo por publicación;
    - «me gusta»: 300 por hora.
  - El texto lo escapa React. Además, `cleanText` quita caracteres de control y saltos de línea de más.
  - La foto sigue el camino de las de los anuncios:
    - `readPhoto` comprueba el tamaño (900 KB y 2000 px como máximo) y el tipo real;
    - después, la nueva `stripMeta` quita EXIF, XMP, comentarios y textos de JPEG, PNG y WebP;
    - se guarda en `data/uploads/post-<id>.webp`;
    - la sirve `/foto/post/[id]` solo si el autor sigue activo.
- **Denuncias**
  - Se pueden denunciar publicaciones y comentarios (tipos `post` y `comment`) desde `/denunciar`. Lo propio no se puede denunciar.
  - En `/admin/denuncias` se ve el contenido denunciado, con un enlace «Ver» y un botón «Retirar la publicación» o «Retirar el comentario» (acción `removepost`, que pide motivo). Al retirar, se cierran las demás denuncias abiertas sobre lo mismo.
  - «Limpiar el perfil» también borra lo que esa persona publicó en la comunidad.
- **Borrar la cuenta** borra sus publicaciones, con sus comentarios, sus «me gusta» y sus fotos del disco. Borra también los comentarios y «me gusta» que dejó en publicaciones de otros. Las claves foráneas no actúan porque el borrado es lógico, así que se borra a mano en la misma transacción.
- **Sin avisos nuevos:** comentar no envía nada. No se usa `lib/notify.ts`, para que no salga nada nuevo.
- **Datos de ejemplo:** `scripts/seed-demo.mjs` crea 4 publicaciones, 5 comentarios y 8 «me gusta» de las cuentas de demostración. Los textos son genéricos, sin precios ni datos de nadie, y el coche sale del garaje de demostración de cada cuenta. El seed es repetible: borra lo anterior de esas cuentas antes de volver a crearlo. `scripts/base-produccion.mjs` comprueba ahora que `posts`, `post_comments` y `post_likes` salen vacías.

## Archivos

Archivos nuevos:
- `lib/posts.ts`: consultas del feed, del perfil, del detalle y de los comentarios; topes de longitud; limpieza del texto.
- `app/post-actions.ts`: acciones `createPost`, `deletePost`, `addComment`, `deleteComment` y `toggleLike`.
- `app/foto/post/[id]/route.ts`
- `app/novedades/[id]/page.tsx`
- `components/Comunidad.tsx`: pestañas, avisos, formulario, tarjeta de publicación, comentarios e invitación a entrar.
- `app/novedades/comunidad.css`: clases `cm-*`, solo con variables del tema.
- `lib/i18n/en/comunidad.ts`
- `pruebas/auto/comunidad.test.mjs`

Archivos modificados:
- `lib/dbcore.mjs`: migración v4.
- `lib/photo.mjs`: `stripMeta`; `readPhoto` devuelve la foto ya limpia, así que también se limpian las de los anuncios.
- `lib/moderation.ts`
- `app/account-actions.ts`: denuncias, limpieza del perfil y borrado de la cuenta.
- `app/admin/denuncias/page.tsx`
- `app/novedades/page.tsx`
- `app/u/[name]/page.tsx`
- `components/client.tsx`: `PhotoField` acepta textos propios.
- `app/page.tsx` y `app/descubrir/page.tsx`: los enlaces a lanzamientos apuntan ahora a `?ver=lanzamientos`.
- `lib/i18n/en.ts`
- `scripts/import-catalog.mjs`: no retira coches enlazados desde publicaciones.
- `scripts/seed-demo.mjs`
- `scripts/base-produccion.mjs`

## Esquema v4 (`lib/dbcore.mjs`)

```
posts(id PK, user_id → users, body TEXT NOT NULL, car_id → cars NULL, garage_id → garage NULL, photo TEXT NULL (versión), created_at)
post_comments(id PK, post_id → posts, user_id → users, body TEXT NOT NULL, created_at)
post_likes(post_id → posts, user_id → users, created_at, PRIMARY KEY (post_id, user_id))
Índices: posts_recent(created_at DESC, id DESC) · posts_user(user_id, created_at DESC, id DESC)
         post_comments_post(post_id, created_at, id) · post_comments_user(user_id) · post_likes_user(user_id)
```
Solo he tocado la v4. La v5 que hay ahora en el archivo es de otra tarea.

## Cómo lo he comprobado (10 dic)

- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 0 frases sin traducir a las 00:03. En la última pasada salen 2 sin traducir en `app/marcas/page.tsx`, que es de otra tarea que se está haciendo ahora; todas las frases de la comunidad están traducidas.
- `npx next build`: correcto. Salen las rutas `/novedades`, `/novedades/[id]` y `/foto/post/[id]`, y el CSS importado desde el componente compila.
- `pruebas/auto/comunidad.test.mjs` (9 pruebas, servidor propio en los puertos 3292 y 3293 sobre una base vacía) cubre:
  - `stripMeta` con JPEG, PNG y WebP;
  - el feed vacío, las tres pestañas y `?anio=`;
  - publicar sin sesión, vacío, demasiado largo o con un coche que no existe;
  - el escapado de `<script>`;
  - el coche del catálogo;
  - la foto buena, la falsa y la gigante, la ruta de la foto y la cuenta suspendida;
  - comentar, poner y quitar «me gusta», la pestaña Siguiendo y comentar estando bloqueado;
  - no poder borrar lo ajeno con un formulario manipulado, y sí lo propio, en cascada;
  - denunciar, no poder denunciar lo propio, retirar desde el panel con motivo obligatorio, y que quien no es moderador no vea el panel;
  - la pestaña del perfil y la paginación del feed (25 publicaciones dan 2 páginas);
  - borrar la cuenta: sin publicaciones, comentarios, «me gusta» ni huérfanos, con la foto borrada del disco y lo de los demás intacto.
- `npm test` (todas las pruebas del proyecto, tras volver a compilar a las 00:05): 85 de 85 bien. En una pasada anterior fallaron las 19 de `web.test.mjs` porque el puerto 3290 estaba ocupado por otra ejecución en paralelo; al repetir, todo pasó. Antes hubo que recompilar dos veces, porque otra tarea cambió `lib/dbcore.mjs` (v6), `lib/marcas.mjs` y `lib/queries.ts` mientras yo compilaba.
- Seed de demostración ejecutado dos veces sobre una base temporal: da lo mismo las dos veces (4 publicaciones, 5 comentarios, 8 «me gusta»).
- `node scripts/base-produccion.mjs` sobre una carpeta temporal: sale bien, con 0 usuarios y las tablas de la comunidad vacías.

## Lo que no está comprobado o queda pendiente

- **No lo he visto en el navegador.** No he probado el diseño en móvil ni en los temas de `components/estilos/`, ni he hecho capturas.
- **Enlaces que no he podido tocar.** Los enlaces «Novedades» de `components/estilos/*` (chrome, data, homes, Mercado, TabBar, temas-a) se refieren a lanzamientos y ahora caen en «Todo». No los he tocado porque son de otro productor. Si deben ir a lanzamientos, cambiad `/novedades` por `/novedades?ver=lanzamientos`. Tampoco he añadido enlaces al menú.
- **Lectura del encargo:** he puesto «Todo» como pestaña por defecto de /novedades. «Lanzamientos» sigue igual detrás de su pestaña.
- **Registro de errores:** las acciones nuevas no escriben nada en él. La prueba solo comprueba que la salida del servidor no contiene textos de publicaciones; no he provocado errores reales.
- **Fotos reales:** no he probado `stripMeta` con fotos de cámara reales, solo con archivos construidos que tienen la misma estructura.
- **Archivo suelto fuera del proyecto:** en una sesión anterior se creó `C:/Users/Miguel/AppData/Local/Temp/claude/s/817038904781/scratchpad/dup.mjs`, un script para buscar claves de traducción duplicadas. La guardia no deja borrarlo. No tiene datos.

## Fuentes

No he consultado ninguna web. Todo sale del código del proyecto.

## Ronda 2 (2026-12-10): correcciones de la revisión

Aplico los hallazgos 1 a 6 de `trabajo/comunidad/revision.md` y la observación sobre la caché de las fotos.

1. **Ids reutilizados (obligatorio).**
   - `lib/moderation.ts`, `reportsList`: la publicación o el comentario solo se une a la denuncia si sigue siendo del autor denunciado (`user_id = about_user_id`). Si no, el panel dice «El contenido ya no existe.» y no ofrece «Retirar».
   - `app/account-actions.ts`, `resolveReport`: «Retirar» borra con `id = ? AND user_id = about_user_id`, también si alguien fuerza la acción. Las demás denuncias abiertas se cierran solo si son sobre el mismo autor.
   - **AUTOINCREMENT: no lo he puesto.** Las bases locales ya están en v4 o más, así que cambiar el bloque v4 no les llegaría. Hacerlo exige rehacer las tablas en una migración nueva, y `lib/dbcore.mjs` lo está editando otro productor (v5 y v6). Con la comprobación del autor, reutilizar un id ya no puede afectar a otra persona. No he tocado `lib/dbcore.mjs` en esta ronda.
2. **`/denunciar` enseñaba lo escondido (obligatorio).** `reportTarget` aplica las mismas condiciones que el feed:
   - para `post`, autor activo y no bloqueado por quien mira;
   - para `comment`, lo mismo para el autor del comentario y para el de la publicación.
   - Si no se cumplen, la página da 404 sin texto ni @usuario. La acción de denunciar usa la misma función, así que tampoco se puede enviar.
3. **Bloqueo y «me gusta».** `toggleLike` comprueba `blocks` igual que `addComment`. Quien está bloqueado vuelve a la publicación con el aviso «No puedes dar «me gusta» a esta publicación.», y el «me gusta» no se guarda.
4. **«Me gusta» de cuentas suspendidas.** El recuento de `lib/posts.ts` solo cuenta cuentas activas, igual que los comentarios.
5. **Prueba de metadatos.** La prueba de la foto sube un JPEG con EXIF (`GPS-40.4168,-3.7038`) y un comentario («Camara de Bea»). Lee `data/uploads/post-<id>.webp` y comprueba que no tiene ni «Exif», ni el GPS, ni el comentario, y que sigue siendo un JPEG de 1200×900. Comprueba también lo que sirve la ruta.
   - Topes probados: 10 publicaciones por hora y 30 al día; 500 comentarios por publicación; 30 comentarios por hora; 300 «me gusta» por hora. El de 10 por hora se prueba publicando de verdad. Los demás se prueban apuntando uso previo en `throttle` o 500 comentarios directamente en la base. No he probado el de 150 comentarios al día.
6. **Avisos de los comentarios.** Hay dos códigos nuevos, con texto en castellano (`components/Comunidad.tsx`) y en inglés (`lib/i18n/en/comunidad.ts`):
   - `lleno`: «Esta publicación ya tiene el máximo de comentarios.»
   - `limite_comentarios`: «Has comentado mucho en poco tiempo…»
   - «Has publicado mucho…» queda solo para las publicaciones.
- **Caché de la foto.** `app/foto/post/[id]/route.ts` envía `Cache-Control: private, no-cache`. Ni un proxy ni el navegador siguen enseñando una foto retirada.

### Pruebas nuevas en `pruebas/auto/comunidad.test.mjs` (de 9 a 13)
- **Hallazgo 1.** Ana publica, Bea la denuncia y Ana la borra. Bea publica y le toca el mismo número. Se repite con un comentario. Se comprueba que:
  - el panel no enseña el texto nuevo ni el botón «Retirar»;
  - forzar `removepost` no borra nada de Bea ni de Ana.
- **Hallazgo 2.** Sin sesión, `/denunciar` de una publicación de una cuenta suspendida y de un comentario en ella da 404 y no muestra el texto ni el usuario. Pasa lo mismo cuando el suspendido es el autor del comentario, y cuando quien mira ha bloqueado a la autora. Al levantar la suspensión o el bloqueo vuelve a verse.
- **Hallazgos 3 y 4.** Un bloqueado no puede dar «me gusta». El «me gusta» de una cuenta suspendida deja de contar y vuelve a contar al levantarla.
- **Topes**, como se describe en el punto 5.

### Cómo lo he comprobado
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 1432 frases, 0 sin traducir.
- `npx next build`: bien.
- `node --test pruebas/auto/comunidad.test.mjs`: 13 de 13 bien.
- `npm test`: ver la línea final.

**Sin verificar:** no he vuelto a compilar con el código anterior para ver que las dos pruebas nuevas fallan sin el arreglo. Que lo cubren lo he razonado: con el código viejo, el panel enseñaba «Inocente de…» y `removepost` borraba la publicación de Bea.
- `npm test` (00:19): 99 de 100. Solo falla «propio con el usuario «demo» en la base: marcado como datos de ejemplo», de `pruebas/auto/precios.test.mjs:396`. Es una prueba de otro productor sobre los precios, y espera `datosDeEjemplo === true` pero recibe `undefined`. No la he tocado. Las 13 de la comunidad y el resto pasan.
