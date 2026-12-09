# Cambio de nombre a «Mini Car Collection» (2026-12-09)

Decisión de Miguel: la empresa y la web pasan de «Paddock» / «Garaje 1:64» a **Mini Car Collection**.

## Qué se ha hecho
- **Web**: `lib/site.ts` (nombre y nuevo `shortName: 'MiniCar'`), `app/manifest.ts` (`short_name` = MiniCar), `app/layout.tsx` (título al añadir a inicio = MiniCar), `lib/mail.ts` (comentario de `MAIL_FROM`; el remitente por defecto ya usaba `SITE.name`), `app/m/page.tsx` (marca «Mini Car Collection»), `app/m/bienvenida/page.tsx` y su traducción inglesa en `lib/i18n/en/movil.ts` (clave y texto cambiados en los dos lados), `lib/copias.mjs` (mensaje de error; la marca `HWB1` sigue igual), `components/estilos/Trio.tsx` (el cartón del blíster enseñaba «PADDOCK»: ahora `SITE.shortName` en mayúsculas, porque el nombre entero no cabe en el cartón). Legales y correos ya tomaban el nombre de `SITE.name`.
- **Nombres reservados** (`app/actions.ts`): `paddock` sustituido por `minicar` y `mini_car` (prefijos).
- **App**: nombre visible en `strings.xml` (`app_name`, `title_activity_main`), `Info.plist` (`CFBundleDisplayName` y los dos textos de permisos), `capacitor.config.ts` (`appName`), `movil/www/index.html` y `error.html`. Identificador `com.minicarcollection.app` en `capacitor.config.ts`, `build.gradle` (`namespace`, `applicationId`), `strings.xml`, `MainActivity.java` (movido con `git mv` a `java/com/minicarcollection/app/`), `project.pbxproj` (2 sitios), `Info.plist`, `codemagic.yaml`, `app/.well-known/` (assetlinks y apple-app-site-association, valor por defecto de `APP_ID`) y `docs/plan-de-accion.md` §6. Esquema de enlaces `minicarcollection://` en `AndroidManifest.xml`, `Info.plist` y `components/movil/nativo.ts`. Marca de la app en el agente de usuario: `Garaje164App` pasa a `MiniCarCollectionApp` (`lib/codigo.mjs`, `capacitor.config.ts`, `pruebas/auto/escaner.test.mjs`). Host de enlaces por defecto de Android: `minicarcollection.invalid`.
- **Servidor**: `git mv` de `garaje164@.service`, `garaje164-copia@.service`, `garaje164-copia@.timer` y `garaje164.conf.example` a `minicarcollection*`. En `deploy/*` y `docs/publicar.md`: rutas (`/srv`, `/etc`, `/var/lib`, `/var/backups`), unidades, usuario y grupo del sistema (`garaje` → `minicarcollection`), `Caddyfile` (`minicarcollection.example`), nombre del servicio, carpeta remota `minicarcollection-<instancia>`, `MAIL_FROM` de ejemplo. `package.json` y `package-lock.json` (`name`): `mini-car-collection`.
- **Documentos**: títulos/nombre en `README.md`, `CLAUDE.md` (solo la primera línea), `proyecto.yaml` (`nombre`), `ACTIVAR.md`, `docs/arquitectura.md`, `docs/hoja-de-ruta.md` (Paso 1.1), `docs/plan-de-accion.md` (§6, identificador), y además `investigacion.md` y `docs/guion-demo.md` (título/frase de presentación).

## Nombre corto en el móvil
El nombre entero (19 caracteres) puede cortarse bajo el icono en algunos lanzadores. Nombre corto previsto: **«MiniCar»**. Ya se usa en el manifiesto de la PWA, en el título de «añadir a inicio» y en el cartón del blíster. En Android e iOS el nombre visible sigue siendo «Mini Car Collection»: si en un móvil real se corta, basta cambiar `app_name` (strings.xml) y `CFBundleDisplayName` (Info.plist) a «MiniCar».

## Cómo se ha comprobado
- `npx tsc --noEmit`: sin errores.
- `node tools/i18n-check.mjs`: 1289 frases traducidas, 0 sin traducir.
- `npm test`: 58/58 (incluida `web.test.mjs`).
- `bash -n` sobre `deploy/*.sh`: sin errores.
- `git grep -n -i -a -e paddock -e "garaje 1:64" -e com.garaje164 -e garaje164`: solo queda lo de abajo.
- No se ha parado el servidor del 3210 ni se ha ejecutado `next build`. No se ha mirado la web en el navegador (los nombres salen de `SITE`).

## Lo que queda con el nombre antiguo, a propósito
- `.claude/launch.json` (nombres `garaje164` y `garaje164-prod`) y su mención en `CLAUDE.md` línea 35 y `docs/guion-demo.md` línea 37.
- Identificador de línea `garaje164`: `ACTIVAR.md` línea 46 (`## garaje164`), `estado/*.csv`, `proyecto.yaml` (`id`/líneas), `estado/decisiones*`, `estado/lineas.csv`.
- Historia: filas antiguas de `estado/actividad.csv`, `informes/`, `trabajo/` (otras entregas), `_archivo/`, §7 de `docs/plan-de-accion.md`.
- Dudosos, no tocados (documentos fechados de análisis): `docs/auditoria-diseno.md` y `docs/auditoria-ux.md` (títulos «… — Garaje 1:64») y `docs/investigacion-diseno-analisis.md` línea 66 («modelo de Paddock»).
- Sin cambiar por ser internos o no pedidos: cookies `g164_*`, claves locales `g164-cutouts` y `g164-push-token`, `PUSH_UA = 'G164Push'` (marca interna de la app con Firebase), marca `HWB1`, y `project_id: 'garaje-prueba'` de un caso de prueba de avisos.

## Sin verificar / para Miguel
- El nombre «Mini Car Collection» no está comprobado como marca ni dominio (el dominio de ejemplo `minicarcollection.example` es solo un hueco).
- Lo que dependa del identificador antiguo fuera de la carpeta (proyecto de Firebase, cuenta de Codemagic, huella SHA-256 de assetlinks) no existe aún, pero T-5013 (visto bueno del identificador) debe hacerse con `com.minicarcollection.app`.
- No he leído `.env.local` ni `.env.example` (la guardia lo bloquea); `git grep` no encuentra el nombre antiguo en el segundo.
- Las tareas de `android/` e `ios/` no se han compilado (no hay JDK/SDK/Mac en el equipo): el renombrado del paquete Java se ha comprobado solo por coherencia de rutas y de la línea `package`.
- `estado/decisiones.md` figuraba como modificado en git por otro proceso antes de mi cambio; no lo he tocado.
