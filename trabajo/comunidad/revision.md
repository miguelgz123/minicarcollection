# Comunidad ligera: revisión

## Ronda 1 · 2026-12-10 · revisor

**Veredicto: `cambios` (apto con cambios).** Hay que corregir los hallazgos 1 y 2 antes de abrir al público el 17. Los demás son menores: se pueden dejar apuntados.

### Qué he comprobado

- He leído el código de la entrega: `lib/posts.ts`, `app/post-actions.ts`, `components/Comunidad.tsx`, `app/novedades/page.tsx`, `app/novedades/[id]/page.tsx`, `app/foto/post/[id]/route.ts`, la v4 de `lib/dbcore.mjs`, `lib/photo.mjs`, `lib/moderation.ts`, `app/denunciar/page.tsx`, `app/admin/denuncias/page.tsx`, `app/account-actions.ts`, `app/u/[name]/page.tsx`, `scripts/seed-demo.mjs`, `scripts/base-produccion.mjs`, `scripts/import-catalog.mjs` (la parte de `posts`) y `pruebas/auto/comunidad.test.mjs`.
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 24 frases sin traducir, todas en `app/descubrir`, `app/marcas` y `app/coche` (la tarea del catálogo que está en marcha). Ninguna es de la comunidad. Las frases que se traducen a través de variables (`ERR`, `OK`, `TAB_LABEL`, `KIND_NAME`, `DECISION`) están en `lib/i18n/en/comunidad.ts`.
- `EXPLAIN QUERY PLAN` del feed «Todo», de «Siguiendo», del perfil, de los comentarios y del recuento, sobre una base en memoria migrada con `migrate()` (script en el scratchpad, sin tocar la base del proyecto). Todos usan índice: `posts_recent`, `posts_user`, `post_comments_post` y la clave primaria de `post_likes`. El recuento total recorre `posts_user` entero, que no es problema con el volumen de salida.
- Reutilización de ids: lo he reproducido en la misma base en memoria (hallazgo 1). También he comprobado que `foreign_keys` está activo (1).
- **No** he ejecutado `next build` ni `npm test`, como pedía el encargo. Las pruebas de la entrega no las he visto pasar.

### Lo que está bien

- **Autorización.** Borrar una publicación o un comentario filtra por `user_id` en la comprobación y en el `DELETE` (`post-actions.ts:71,76,105,107`). Todas las acciones empiezan por `requireUser`, y `currentUser` excluye las cuentas suspendidas y las borradas. Si se manipula `back`, `safePath` lo limpia, así que no hay redirección abierta. `garage` se comprueba contra el garaje del propio usuario (`:46`). Quien no es moderador no puede retirar nada (`isAdmin`).
- **XSS.** Todo el texto se pinta como texto de React. `car_id` y la versión de la foto van con `encodeURIComponent`. Los avisos solo admiten códigos conocidos (`Object.hasOwn`).
- **Fotos.** El tamaño y las dimensiones se comprueban leyendo la cabecera real. El archivo se guarda con un nombre fijo (`post-<id>.webp`), así que la ruta no se puede manipular. La ruta que lo sirve manda `nosniff` y un `Content-Type` que sale de la cabecera, y solo lo sirve si el autor está activo. `stripMeta` quita APP1/COM/APP3-15 en JPEG, tEXt/zTXt/iTXt/eXIf/tIME en PNG y EXIF/XMP en WebP.
- **Borrado de cuenta y limpieza de perfil.** Se borran las publicaciones (con sus comentarios, sus «me gusta» y sus fotos), los comentarios propios y los «me gusta» propios, todo dentro de la transacción. Las fotos se borran después.
- **Demo y producción.** `base-produccion.mjs` exige que las tres tablas salgan vacías. Si en producción hay cuentas demo, el aviso de `lib/config.mjs` ya lo detecta, y los datos de ejemplo de la comunidad cuelgan de esas cuentas. Los textos del seed son genéricos y no llevan precios.

### Hallazgos

**1. Media: los ids de las publicaciones y los comentarios se reutilizan, y la moderación puede retirar el contenido de otra persona.**
- **Dónde:** `lib/dbcore.mjs:263` y `:272` (`id INTEGER PRIMARY KEY` sin `AUTOINCREMENT`), `lib/moderation.ts:41`, `app/account-actions.ts:99-100` y `:124`.
- **Cómo se reproduce:**
  1. X publica algo ofensivo y es la publicación más reciente (id N).
  2. Alguien la denuncia; la denuncia queda abierta con `target_id = N` y `about_user_id = X`.
  3. X borra su publicación.
  4. Y publica algo inocente y SQLite le da otra vez el id N (comprobado: se borra la 1 y la siguiente vuelve a ser la 1).
  5. En `/admin/denuncias` sale «Contenido denunciado: «texto de Y»» con «Sobre: @X», y «Ver» lleva a la de Y. Si el moderador pulsa «Retirar la publicación», se borra la de Y.
  
  Con los comentarios pasa lo mismo.
- **Arreglo propuesto:** cualquiera de estas dos opciones.
  - (a) Que el contenido denunciado sea de quien dice la denuncia: en `reportsList`, `LEFT JOIN posts p ON r.kind = 'post' AND p.id = r.target_id AND p.user_id = r.about_user_id` (y lo mismo para `pc`), y en `resolveReport` borrar con `... WHERE id = ? AND user_id = ?` usando `r.about_user_id`.
  - (b) `AUTOINCREMENT` en `posts` y `post_comments`. Como la v4 aún no está en ninguna base de producción, se puede cambiar dentro de la v4; si ya está aplicada en alguna base, hace falta una migración nueva que rehaga la tabla.
  
  La (a) basta y no toca el esquema. Añadir una prueba: denuncia, el autor borra, otro publica, y la denuncia sale como «ya no existe».

**2. Media-baja: lo de las cuentas suspendidas se puede leer en `/denunciar`.**
- **Dónde:** `lib/moderation.ts:63-68` (`reportTarget` solo mira `deleted_at`) y `app/denunciar/page.tsx:34-39`.
- **Cómo se reproduce:** sin sesión, abrir `/denunciar?tipo=post&id=N` o `/denunciar?tipo=comment&id=N` con el id de algo de una cuenta suspendida. La página enseña los primeros 80 caracteres y el @usuario. Probando ids seguidos se recorre todo lo que el feed y el detalle ya esconden. Pasa también con los comentarios de una publicación cuyo autor está suspendido o la tiene bloqueada quien mira.
- **Arreglo propuesto:** en `reportTarget`, para `post` usar las mismas condiciones que el feed: `getPost(id, viewerId)`, o añadir `AND u.suspended = 0`. Para `comment`, exigir que el autor del comentario y el de la publicación estén activos (`JOIN posts p ... JOIN users pu ... pu.suspended = 0 AND pu.deleted_at IS NULL`).

**3. Baja: quien está bloqueado por el autor puede seguir dando «me gusta».**
- **Dónde:** `app/post-actions.ts:112-121`.
- **Cómo se reproduce:** A bloquea a B. B pulsa ♡ en una publicación de A y el «me gusta» se guarda y cuenta. Comentar sí está impedido (`:91`).
- **Arreglo propuesto:** la misma comprobación de `blocks` que en `addComment`. Entra en lo que se espera de «bloquear», aunque la entrega no lo prometía.

**4. Baja: los «me gusta» de cuentas suspendidas siguen contando.**
- **Dónde:** `lib/posts.ts:21`.
- **Cómo se reproduce:** se suspende una cuenta que había dado «me gusta». El número sigue igual, mientras que sus comentarios sí dejan de contarse (`:22`). Es una incoherencia menor y no enseña datos.
- **Arreglo propuesto:** `JOIN users` con el mismo filtro que en los comentarios, o dejarlo así a sabiendas.

**5. Baja: una prueba dice más de lo que comprueba.**
- **Dónde:** `pruebas/auto/comunidad.test.mjs:154`.
- **Qué pasa:** se llama «la buena se guarda sin metadatos», pero la foto que sube (`jpg()`, `:58`) no lleva metadatos y no se lee el archivo guardado. Lo de quitar metadatos solo lo cubre la prueba unitaria de `stripMeta`, que sí es buena.
- **Arreglo propuesto:** subir un JPEG con un APP1 «Exif…GPS» y comprobar que `data/uploads/post-<id>.webp` no contiene el texto.
- **Además:** los topes (10 por hora, 30 al día, 500 comentarios por publicación, 300 «me gusta» por hora) no tienen ninguna prueba. La entrega no dice que estén probados, pero conviene saberlo. He leído el código y los topes se aplican después de validar, así que un intento fallido no gasta cupo. Ventana y limpieza coinciden: `cleanThrottle` borra a 1 día y el tope diario es de 86 400 s.

**6. Baja: el aviso de «límite» no corresponde al caso de los comentarios.**
- **Dónde:** `components/Comunidad.tsx:36` y `app/post-actions.ts:95-96`.
- **Qué pasa:** al llegar a 500 comentarios en una publicación, o al tope de comentarios, sale «Has publicado mucho en poco tiempo». Es confuso pero no es incorrecto en lo que importa. Se puede dejar.

**Observación (no es un fallo de la entrega).** La foto se sirve con `Cache-Control: public, max-age=300`. Si delante hay un proxy o una CDN con caché, una foto retirada se puede seguir viendo hasta 5 minutos. No hace falta cambiarlo si el servidor no tiene caché compartida. Tampoco es un fallo, sino una decisión del gestor: los enlaces «Novedades» de `components/estilos/*` ahora llevan al feed y no a los lanzamientos, como avisa la entrega.

### Para la ronda 2

El productor corrige el 1 y el 2, con una prueba de cada uno en `comunidad.test.mjs`. El 3 y el 5 son recomendables. El 4 y el 6 son opcionales.
