# Revisión: servidor (trabajo/servidor) y app (trabajo/app) para publicar el 17

## Ronda 1 · 2026-12-09 · revisor

**Veredicto: vale con cambios** (en los términos del revisor: `cambios`). No hay nada que bloquee la publicación, pero los puntos 1 a 4 tienen que estar corregidos antes del 17.

Lo que he comprobado yo mismo:
- `npx tsc --noEmit` termina sin errores (código 0).
- `npm test` pasa 54 de 54, también escaner.test.mjs y servidor.test.mjs.
- Migración probada en una carpeta temporal con el `dbcore` de HEAD:
  - Una base v0 con un usuario pasa a v2 sin perder tablas, índices ni el usuario, y gana `cars_kind_casting` y `cars_kind_order`.
  - Una base vacía también pasa a v2.
- `data/app.db` ya está en la v2.
- No he hecho `next build` ni he arrancado el servidor, como pidió el gestor.

Lo que está bien:
- **Topes de Haiku**: los de 20 al día, 120 al mes y 500 al día para toda la web están dentro de una transacción `BEGIN IMMEDIATE`. `giveBack` devuelve el uso si falla la red, si el servicio está ocupado, si falla la clave o si se acaba el saldo.
- **Clave**: solo la usa el servidor y no aparece en los registros.
- **Rutas del escáner**: comprueban el origen (`sameOrigin`) y la sesión.
- **/salud**: no lleva datos personales.
- **Registro de errores**: `lib/errlog.mjs` limpia correos, IP, claves y fichas.
- **Copias**: AES-256-GCM, IV aleatorio, la cabecera va como AAD y la clave sale de scrypt.
- **systemd**: usuario propio, `ProtectSystem=strict`, `UMask 0077` y escritura limitada con `ReadWritePaths`.
- **Cabeceras de seguridad**: están en `next.config.mjs:28-42`.
- **Escáner**:
  - El sufijo del lote se corta bien.
  - Un código de las Silver Series que no está en el catálogo se descarta y sale un aviso.
  - Ninguna página de la web enlaza a /m.
  - /m da 404 fuera de la app en producción y en desarrollo sigue abriendo.
- **Secretos**: `.gitignore` excluye los ficheros de Firebase y las claves de firma.

## Cambios (antes del 17)

1. **Faltan migraciones para dos tablas nuevas.**
   - `lib/escaner.mjs:23` crea `scan_usage` y `lib/avisos-movil.mjs:21` crea `push_devices`, las dos con `CREATE TABLE IF NOT EXISTS` y fuera de `MIGRATIONS`.
   - Va contra la regla de `lib/dbcore.mjs`.
   - Hay que añadir una migración v3 con las dos tablas y sus índices. Hoy `data/app.db` no tiene ninguna de las dos.
2. **Al borrar la cuenta se queda guardado el token del teléfono.**
   - `app/account-actions.ts:154-157` borra `sessions` y `devices`, pero no `push_devices`.
   - La cuenta se borra de forma lógica (`deleted_at`), así que `ON DELETE CASCADE` nunca llega a actuar.
   - Hay que añadir `DELETE FROM push_devices WHERE user_id = ?`.
3. **El nombre de la variable de Android no coincide.**
   - `deploy/garaje164.conf.example:57` dice `ANDROID_CERT_SHA`, pero `app/.well-known/assetlinks.json/route.ts:7` lee `ANDROID_CERT_SHA256`.
   - Con el ejemplo tal cual, assetlinks sale vacío y los enlaces de la web no abren la app.
4. **El escáner no encuentra los coches que tienen dos códigos en el catálogo.**
   - Hay 197 coches con dos códigos en `toy_number` (por ejemplo «JBJ76 JDR18»).
   - `upper(replace(replace(toy_number,'-',''),' ',''))` los junta en «JBJ76JDR18», que nunca coincide con un código escaneado.
   - Pasa en `lib/escaner.mjs:215` (`rankCars`) y en `lib/movil.ts:32` (`candidates`). El fallo ya estaba antes, pero ahora afecta al escáner.
   - Hay que separar por espacio o coma y comparar cada código por separado.

## Menores (conviene, no bloquea)

5. **La limpieza de la foto deja pasar lo que va detrás del primer SOS.**
   - `lib/escaner.mjs:94` copia todo a partir del primer SOS. Los segmentos APPn que vengan después (en un JPEG progresivo manipulado) o los datos tras EOI no se quitan.
   - La primera barrera es el lienzo del móvil, pero la foto suelta pasa solo por aquí.
6. **El tamaño de la foto se comprueba tarde si falta la cabecera.**
   - En `app/escaner/foto/route.ts:29-31`, si no llega `content-length`, `arrayBuffer()` lee el cuerpo entero antes de comprobar el tamaño.
   - Hoy lo frena `request_body max_size 8MB` de `deploy/Caddyfile`, pero conviene cortar leyendo por partes.
7. **`npm ci` se lanza con la web en marcha.**
   - `deploy/actualizar.sh:35` ejecuta `npm ci` antes de parar el servicio, que se para en la línea 38.
   - Reemplazar `node_modules` con el proceso vivo puede romper las peticiones de esos segundos. Hay que parar antes o instalar en otra carpeta.
8. **La baja del token al salir de la cuenta no es inmediata.**
   - El token del teléfono solo se da de baja cuando se vuelve a montar `AppNativa` (`components/movil/nativo.ts`).
   - Mientras tanto, ese teléfono puede recibir avisos de la cuenta anterior.
   - Además, el `DELETE` de `app/avisos/movil/route.ts:34` no pide sesión. Los tokens no se pueden adivinar, pero lo correcto es exigirla.
9. **`android:allowBackup="true"`** en `android/app/src/main/AndroidManifest.xml:5` deja que la copia de seguridad de Android se lleve las cookies de sesión del WebView. Conviene ponerlo en `false`.

## Lo que la entrega da por hecho y no lo está

10. **Comprobación de la copia.** `trabajo/servidor/entrega.md` dice que la copia se compara fichero a fichero. `scripts/backup.mjs:52` solo compara el número de ficheros y el total de bytes; la integridad la garantiza la etiqueta GCM. Hay que corregir el texto o la comprobación.
11. **Pendientes que no están cerrados**, y la entrega lo reconoce:
    - No se ha hecho `next build`.
    - systemd y Caddy no se han probado en un servidor.
    - Falta `.env.example`.
    - No hay APK y la app de iOS no se ha compilado.

## Correcciones (2026-12-09)

Corregido por el productor. Comprobado al final: `npx tsc --noEmit` limpio, `node tools/i18n-check.mjs` con 0 sin traducir y `npm test` con 39 de 39 fuera de `web.test.mjs` (ver el punto 11).

1. **Migración v3** (`lib/dbcore.mjs`): crea `scan_usage`, `push_devices` y el índice `push_devices_user`. Quitados `ensureScanTables` y `ensurePushTables` de los módulos y de las rutas. Comprobado con `node scripts/migrar.mjs` sobre una copia de `data/` (pasa a v3 sin perder filas) y sobre una base vacía (llega a v3). Prueba nueva en `pruebas/auto/escaner.test.mjs`. La `data/app.db` real no se ha migrado a propósito: se migra al abrirla la app.
2. **Baja de cuenta** (`app/account-actions.ts`): elimina las filas de `push_devices` del usuario en la misma transacción. `scan_usage` no se toca: solo guarda contadores por `u:<id>`, sin datos personales ni fotos. Queda anotado en un comentario.
3. **`ANDROID_CERT_SHA256`** en `deploy/garaje164.conf.example`. El resto de variables del ejemplo se han cruzado con el código y todas se usan.
4. **Coches con dos códigos** (197 casos): el formato real de `toy_number` mezcla `JBJ76 JDR18`, `G7187, G7189`, `7218 / 9202` y `7267 (Single Pack) 5600 (3 Pack)`. Nueva `toyCodeMatch` en `lib/codigo.mjs`, usada por `rankCars` (`lib/escaner.mjs`) y por `candidates` (`lib/movil.ts`). Prueba nueva con seis coches y una guarda contra inyección SQL. Comprobado sobre el catálogo real en solo lectura: `rankCars('JDR18')` devuelve los cinco `jbj76-jdr18`. Se quitó `PMZ-001` de la lista de pruebas porque `normCode` ya corta en el guion (comportamiento previo, no tocado).
5. **`cleanJpeg`**: tras cada SOS copia solo los datos entrópicos hasta el siguiente marcador real, descarta APP1-15 y COM también entre pasadas progresivas, corta en EOI y exige que exista, y rechaza un segundo SOF, un SOI o un marcador 0x00. Pruebas con JPEG progresivo, datos tras EOI, sin EOI y doble SOF.
6. **Tope de tamaño sin `content-length`**: nueva `readLimited` en `lib/escaner.mjs` lee por trozos y corta al pasar el tope; la usa `app/escaner/foto/route.ts` (413 si se pasa). Prueba con un flujo infinito.
7. **`deploy/actualizar.sh`**: orden ahora copia, `git pull`, parar, `npm ci`, build, migraciones, arrancar y esperar a `/salud`. El `trap` de fallo vuelve a arrancar. `docs/publicar.md` actualizado (parada de unos 2 o 3 minutos). No se ha ejecutado en un servidor.
8. **DELETE `/avisos/movil`**: exige sesión (401 si no) y quita solo los tokens del usuario (`dropDevice(db, token, userId)`). Como la baja desde el cliente tras cerrar sesión ya no tiene sesión, el POST deja una cookie httpOnly `g164_push` y `endSession()` (en `lib/auth.ts`) quita ese token y la cookie al cerrar sesión o dar de baja la cuenta. `bajaAvisos()` en `components/movil/nativo.ts` solo limpia el token local. Prueba de `dropDevice` con dueño.
9. **`android:allowBackup="false"`** en `android/app/src/main/AndroidManifest.xml`.
10. **`scripts/backup.mjs`**: tras cifrar, descifra a una carpeta temporal y compara sha256 fichero a fichero con la copia en claro; si algo difiere, falla. La carpeta temporal se retira en `finally`. El texto de la cabecera ya es cierto.
11. **Pendiente que no se puede cerrar aquí**: `pruebas/auto/web.test.mjs` falla con «La base está en la versión 3 del esquema y este programa solo conoce hasta la 2», porque arranca `next start` sobre el `.next` antiguo (dbcore v2). Pasará tras el siguiente `npm run build`, que no se ha ejecutado por encargo.
