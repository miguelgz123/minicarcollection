# App móvil con el escáner (para salir en pruebas el martes 15)

Productor · 2026-12-09 · Sin commit, como pedía el encargo.

## Qué he hecho

### 1. Proyecto Capacitor que abre la web
- `capacitor.config.ts`:
  - La app carga la web desde el servidor y arranca en `/m` (`server.url` + `appStartPath`).
  - La dirección sale de `CAP_SERVER_URL`. Sin ella vale `http://10.0.2.2:3210`, que es el `npm run dev` de este ordenador visto desde el emulador de Android.
  - Con `CAP_ENV=production` se niega a compilar si la dirección no es https.
  - Sin conexión enseña `movil/www/error.html` (en español, o en inglés según el teléfono, con el botón «Volver a probar»).
  - La app se identifica con `Garaje164App` en el agente; añade `G164Push` si lleva Firebase.
- Android: hecho con `npx cap add android` (minSdk 26, compila con 37).
  - Permisos: cámara (no obligatoria) y avisos.
  - ML Kit (lector de texto) se descarga con la app.
  - Canal de avisos «mensajes» con su icono `ic_stat_aviso`.
  - La versión sale de `BUILD_NUMBER`; la firma de la versión final, de las variables `CM_KEYSTORE_*` de Codemagic.
- iOS: hecho con `npx cap add ios`. Queda listo para Codemagic, pero no se ha compilado (no hay Mac).
  - `Info.plist`: idioma base español, textos de cámara y fotos en español, avisos en segundo plano, esquema `garaje164:`, aviso de que no usa cifrado propio y red local solo para pruebas.
  - `App.entitlements` con avisos (`aps-environment`). El Podfile lleva `FirebaseMessaging`.
  - `AppDelegate.swift` cambia el token de Apple por el de FCM, y solo si existe `GoogleService-Info.plist`.
- `codemagic.yaml`, con dos flujos:
  - `ios-pruebas`: Mac mini M2, firma automática, sube a TestFlight y nunca manda a revisión.
  - `android-pruebas`: Linux, Java 21, saca el APK de pruebas y el AAB firmado.
  - Los dos escriben los archivos de Firebase desde variables en base64.
  - Las variables y los nombres de integración que hay que crear están en la cabecera del archivo.
- Icono y pantalla de arranque:
  - `movil/recursos/dibujar.py` dibuja el logo de `app/icon.svg` (fondo #181818, tres barras).
  - `npx @capacitor/assets generate` ha creado 74 archivos para Android y 7 para iOS. Los he visto en pequeño: correctos.
- Enlaces que abren la app:
  - Android App Links para `/m` y `/tratos/`; el dominio va en `APP_LINK_HOST` al compilar.
  - Universal Links de iOS (Codemagic añade `applinks:` si hay `APP_LINK_HOST`).
  - Esquema `garaje164://`.
  - El servidor publica `/.well-known/assetlinks.json` (con `ANDROID_CERT_SHA256` y `APP_ID`) y `/.well-known/apple-app-site-association` (con `APPLE_TEAM_ID`).
  - Dentro de la app, `/tratos/N` abre `/m/chat/N`.
- **JDK y SDK de Android: no hay en este ordenador**. No hay `java`, ni `ANDROID_HOME`, ni Android Studio, así que **no he podido sacar el APK de pruebas**. Para sacarlo aquí hace falta:
  - JDK 21 (o el que trae Android Studio).
  - Android SDK con la plataforma 37 y sus build-tools.
  - `ANDROID_HOME` apuntando al SDK.
  - Luego: `npx cap sync android` y `cd android && gradlew assembleDebug`.
  - Alternativa sin instalar nada: el flujo `android-pruebas` de Codemagic.

### 2. Escáner (sale del prototipo `/m`)
- **Blíster**:
  - En la app, ML Kit lee el texto de la foto **en el teléfono** (`components/movil/nativo.ts`); la foto no sale de él.
  - `lib/codigo.mjs > codesFromText` saca los códigos: corrige las confusiones del lector (O/0, S/5, I/1…), quita el sufijo del lote (`HYY03-N521` → `HYY03`) y descarta el año y las palabras.
  - El catálogo decide cuál de esos códigos es el del coche: el del surtido de las Silver Series no está en el catálogo, así que queda fuera solo.
  - Si no encuentra nada en modo blíster, avisa de que en las Silver Series vale el código de atrás.
  - Fuera de la app se escribe el código a mano (lo que ya había).
- **Coche suelto**:
  - El teléfono redibuja la foto a 1.000 px. Al redibujarla se quedan solo los píxeles, sin ubicación.
  - La foto va a `POST /escaner/foto`. El servidor vuelve a quitar EXIF, XMP y comentarios (`cleanJpeg`): no acepta más de 1,5 MB ni más de 1.600 px.
  - Después llama a Claude Haiku (`claude-haiku-5-5`) igual que `tools/foto/probar.py`: herramienta `report` obligatoria, el mismo prompt y el mismo esquema.
  - Los 5 candidatos se ordenan con la misma fórmula de `probar.py` (`rankCars`): si lee un código del catálogo, manda el código; si no, se busca el nombre en el índice y entran como mucho 2 coches del mismo modelo.
  - La foto no se guarda. En el registro solo quedan las fichas usadas.
- **Topes guardados en la base**: 20 fotos al día y 120 al mes por persona, y 500 al día en toda la web.
  - Se pueden cambiar con `FOTO_DIA_USUARIO`, `FOTO_MES_USUARIO` y `FOTO_DIA_WEB`.
  - Se cuentan en una transacción. Si Claude no llega a contestar, la foto se devuelve al tope.
- Sin `ANTHROPIC_API_KEY`, la ruta contesta `sin_clave` y la app dice «El reconocimiento por foto aún no está activado en este servidor. Busca el coche a mano.». No se rompe nada.
- Orden de las barreras de la ruta: solo desde la app → mismo origen → clave → sesión → tipo y tamaño → tope.
- **La web normal no ofrece el escáner**: `app/m/layout.tsx` devuelve 404 en producción si el agente no es el de la app. En desarrollo, o con `PRUEBA_LOCAL`, se ve desde el navegador para probar.
  - Ninguna página fuera de `/m` enlaza al escáner.
- Ya no hay avisos de «demostración» en las pantallas con datos reales (código, foto y búsqueda). En las de muestra siguen.

### 3. Avisos al teléfono (E1)
- Tabla `push_devices` y ruta `POST /avisos/movil`, que guarda el token: con sesión, 20 al día y como mucho 10 teléfonos por persona. `DELETE` lo borra al salir de la cuenta.
- La app pide permiso solo con la sesión iniciada, registra el teléfono y, al tocar el aviso, abre `/m/chat/N`.
- Cuando llega un mensaje o un paso de un trato, `app/actions.ts` llama a `pushDeal` (en `after()`, sin frenar el envío), justo después de los tres `notifyDeal` que ya había.
  - El aviso va en el idioma de quien lo recibe y respeta `notify_msgs`, las cuentas suspendidas o borradas y el que esté mirando el trato en ese momento.
  - Límites: 30 al día de una persona a otra y 100 al día por persona.
  - Mientras el trato está abierto no enseña el texto del mensaje.
- FCM HTTP v1 (`lib/avisos-movil.mjs`): firma el JWT con la cuenta de servicio y guarda el permiso en memoria. Borra un token solo cuando FCM dice que ese token no vale (404, `UNREGISTERED`). Nunca lanza.
- **Archivos y claves que faltan** (el código ya está listo para cuando existan):
  - `android/app/google-services.json` (o su base64 en Codemagic).
  - `ios/App/App/GoogleService-Info.plist` (ídem).
  - Cuenta de servicio de Firebase en un JSON fuera del repositorio, con su ruta en `FCM_SERVICE_ACCOUNT`.
  - Clave APNs `.p8` subida a la consola de Firebase.
  - Los cuatro archivos están en `.gitignore`, igual que los `.keystore`, `.jks`, `.p8`, `.p12` y `.mobileprovision`.

## Para el gestor
- **Tablas nuevas**: `scan_usage` y `push_devices` (con el índice `push_devices_user`) ya están en la migración 3 de `lib/dbcore.mjs` (2026-12-09); los módulos ya no las crean.
- **Dependencias nuevas en `package.json`**:
  - `@capacitor/core`, `android` e `ios` 9.1.1.
  - `@capacitor/app`, `splash-screen` y `push-notifications` 9.0.2.
  - `@pantrist/capacitor-plugin-ml-kit-text-recognition` 9.0.0.
  - En desarrollo: `@capacitor/cli` y `@capacitor/assets`.
  - Instaladas con `--legacy-peer-deps` porque `three` y `@google/model-viewer` ya chocaban antes. Codemagic usa `npm ci --legacy-peer-deps`.
- He arrancado `npm run dev` para probar y **se ha quedado encendido en el 3210** (tarea en segundo plano `bt6yziic0`). No me han dejado pararlo: hay que pararlo a mano.
- Next 16 ha creado **`AGENTS.md`** en la raíz al arrancar (`✓ Generated AGENTS.md for AI agents`). No lo he tocado. Decide si se queda, si se mueve a `_archivo/` o si se pone `agentRules: false` en `next.config.mjs`.
- `tsc --noEmit` solo da errores en `trabajo/_pruebas/servidor/queries-head.ts`, un borrador de otro agente que no es mío. Quitando esa ruta, cero errores.
- `next build` no lo he ejecutado, como pedía el encargo.
- El ranking por foto tarda unos 160 ms con el catálogo real. Si hace falta, hay margen para cachear el índice.

## Cómo lo he comprobado
- `node --test --test-concurrency=1 pruebas/auto/escaner.test.mjs` → **18 de 18**:
  - Lectura de códigos, lote, año y Silver Series.
  - Topes de día, mes y web, y devolución de la foto.
  - JPEG sintético con GPS y comentario, que sale limpio, y una foto real del usuario que pierde el EXIF.
  - Claude simulado: petición correcta y cada error con su código, sin que aparezca la clave.
  - Ranking en una base temporal.
  - Teléfonos: validación, máximo de 10 y paso a otra cuenta.
  - JWT de FCM verificado con una clave RSA generada en la prueba.
  - Envío con fetch simulado: solo se borran los tokens muertos y el permiso se reutiliza.
- `pruebas/auto/unidad.test.mjs` sigue pasando (9 de 9).
- `node tools/i18n-check.mjs` → 1.289 frases traducidas, 0 sin traducir. El inglés nuevo está en `lib/i18n/en/escaner.ts`.
- **3 llamadas reales a Haiku**, con fotos del usuario de `trabajo/foto/muestra` reducidas a 1.000 px. Mismo camino que la ruta (`trabajo/app/probar-haiku.mjs`); resultado en `trabajo/app/prueba-haiku.json`:

  | Foto | Lo que ha leído | 1.º candidato | Fichas (entrada/salida) | Tiempo |
  |---|---|---|---|---|
  | IMG_9242 (suelto) | Porsche 911 GT3 RS, rosa | `porsche-911-gt3-rs-2016-2025-jbb35-pink` | 1.779 / 231 | 1,8 s |
  | IMG_9243 (cartón) | código JBB35 | el mismo (sale por el código) | 1.779 / 369 | 2,3 s |
  | IMG_9245 (cartón) | código JDY67, que no está en el catálogo; Panamera | `porsche-panamera-turbo-s-e-hybrid-sport-turismo-2025-jcb79-metalflake-blue` | 1.779 / 269 | 1,7 s |

  Coincide con la última pasada de `probar.py` (`trabajo/_pruebas/foto/ultimo-claude-haiku-5-5.json`). No sé si los primeros candidatos son los coches de las fotos: eso lo tiene que confirmar Miguel.
- Servidor de desarrollo:
  - `/m`, `/m/escanear` y el resultado: 200.
  - Resultado con `codigo=JBB35-N521`: «llevan el código JBB35».
  - Un código inexistente: «Ningún coche…» más el aviso de Silver Series.
  - Con `ids` y `ve`: «Por la foto parece: …».
  - `POST /escaner/foto` sin sesión → `login`; desde otro origen → `origen`.
  - `/.well-known/assetlinks.json` → `[]` sin certificado configurado.
- La web normal no enlaza a `/m` ni menciona el escáner fuera de `app/m` y `components/movil` (búsqueda en el código).

## Cómo probarlo
1. `npm run dev` (puerto 3210). En el navegador, `/m/escanear`: el blíster pide el código a mano y la foto de un coche suelto va a Haiku si hay sesión.
2. Emulador de Android (cuando haya Android Studio): `npx cap sync android`, abrir la carpeta `android/` en Android Studio y Run. La app abre `http://10.0.2.2:3210/m`.
3. Teléfono real en la misma red: `CAP_SERVER_URL=http://<IP-del-PC>:3210 npx cap sync android`. Fuera de producción se permite http.
4. Producción: `CAP_ENV=production CAP_SERVER_URL=https://<dominio> npx cap sync`, o el flujo de Codemagic.

## Lo que tiene que hacer Miguel (nada de esto lo he hecho)
- **Firebase**: crear el proyecto; registrar la app Android y la iOS con el id `com.garaje164.app`; bajar `google-services.json` y `GoogleService-Info.plist`; generar el JSON de la cuenta de servicio (va al servidor, en `FCM_SERVICE_ACCOUNT`); subir la clave APNs `.p8`.
- **Apple Developer** (99 $/año): App ID con Push Notifications y Associated Domains, y clave de API de App Store Connect para Codemagic.
- **Codemagic**: cuenta, conectar el repositorio y crear los grupos `garaje_app` y `garaje_firebase`, la integración `garaje_asc` y la llave `garaje_upload`.
- **Llave de firma de Android** (keystore): se genera una vez y se guarda bien, porque si se pierde no se puede actualizar la app.
- **Google Play Console** (25 $, pago único) para las pruebas internas.
- **Dominio**: va en `CAP_SERVER_URL` y `APP_LINK_HOST`. Además, en el servidor, `ANDROID_CERT_SHA256` (huella de la llave de firma, o la de Play App Signing) y `APPLE_TEAM_ID`.
- `ANTHROPIC_API_KEY` en el servidor de producción.
- **Decisiones**:
  - El id `com.garaje164.app` no se puede cambiar una vez publicada la app.
  - El tope de toda la web: 500 fotos al día; se cambia con `FOTO_DIA_WEB`. Cada foto gasta unas 1.800 fichas de entrada y 230–370 de salida (medido). El coste en euros sale de la tarifa vigente de Haiku, que no he consultado.

## Lectura que he elegido
- «Links que abran la app» = App Links, Universal Links y el esquema propio, con los archivos `.well-known` servidos por la web. Sin dominio no se pueden verificar.
- «La web normal no debe ofrecer el escáner» = todo `/m` da 404 fuera de la app en producción, no solo la pantalla del escáner.
- El blíster no manda la foto a Haiku: si ML Kit no lee el código, se pide escribirlo o se pasa a «suelto». Así se cumple que la foto del blíster no sale del teléfono.

## Qué queda sin verificar
- **Compilación de Android y de iOS**: aquí no hay JDK ni SDK, y no hay Mac. `codemagic.yaml` no se ha validado: no hay un lector de YAML en esta máquina. Hay que lanzarlo una vez en Codemagic.
- Que `appStartPath` con `server.url` arranque en `/m` en iOS. En Android lo he comprobado leyendo el código de `Bridge.java`.
- ML Kit en un teléfono real: lectura del cartón, giro de la foto y tiempos.
- Avisos de punta a punta: hacen falta Firebase y un teléfono.
- App Links y Universal Links: hace falta el dominio.
- La pantalla del escáner con sesión en la app (la cámara de verdad); en el navegador solo he probado la ruta y el resultado.

## Fuentes (consultadas el 2026-12-09)
- Código de Capacitor 9.1.1 instalado en `node_modules/@capacitor/*` (`Bridge.java`, `CapConfig`, plantillas de `cap add`).
- Plugin `@pantrist/capacitor-plugin-ml-kit-text-recognition` 9.0.0 (`node_modules/…/dist/esm/definitions.d.ts`).
- `@capacitor/push-notifications` 9.0.2 (definiciones y README instalados).
- `tools/foto/probar.py` del proyecto (prompt, esquema y fórmula del ranking).
- API de Anthropic Messages: formato tal y como lo usa `probar.py`, confirmado por las 3 llamadas reales.
- FCM HTTP v1 (`projects.messages.send`, errores `UNREGISTERED` e `INVALID_ARGUMENT`): de memoria, sin consultar la web en esta tarea. **Sin verificar** hasta el primer envío real.
