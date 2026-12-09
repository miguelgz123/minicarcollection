# Servidor y datos para publicar el 17 (B3, B15, salud, copias cifradas, guía)

Productor, 9 de diciembre de 2026. Encargo del gestor en seis puntos. Comprobación pedida: `npx tsc --noEmit` y `npm test`, sin `next build` (lo hace el gestor).

## Qué se ha hecho
1. **B3 · Migraciones numeradas** (`lib/dbcore.mjs`): lista `MIGRATIONS` con `PRAGMA user_version`. v1 es el esquema base y v2 añade los índices `cars_kind_casting` y `cars_kind_order`. `openDb()` migra sola y no arranca con una base más nueva que el código. `scripts/migrar.mjs` (y `--ver`).
   - `data/` está en la v2 sin perder nada. Antes se hizo una copia con `scripts/backup.mjs` en `trabajo/_pruebas/servidor/copia-antes-b3/`, y se comparó la huella antes y después.
   - Una base vacía se crea sola hasta la v2.
   - Búsqueda (`lib/queries.ts`):
     - el color va por FTS;
     - «en venta», «tengo», «me falta» y «deseo» filtran por `rid` con el índice cubriente. «En venta» ha bajado de 39–66 ms a 5,5 ms.
     - `trabajo/_pruebas/servidor/equiv.mjs` comprueba que los resultados son idénticos a los de antes (6 usuarios × 4 filtros).
2. **`/salud`** (`app/salud/route.ts`, `lib/salud.mjs`): `ok`, o `aviso` con una línea por problema:
   - disco de `DATA_DIR` por encima del 80 %;
   - última copia de más de 26 h o sin cifrar;
   - último envío fuera de más de 26 h (solo si ya se envió alguna vez).

   La respuesta es `error` con 503 si la base no contesta, y 503 también con avisos si se pide `?estricto=1`. No lleva datos personales.
3. **Copias cifradas** (`lib/copias.mjs`, `scripts/backup.mjs`, `scripts/restore.mjs`):
   - AES-256-GCM con scrypt y gzip, solo `node:crypto`, en un fichero `.hwb` (0600).
   - La copia se abre y se compara fichero a fichero antes de borrar la carpeta en claro.
   - `restore.mjs` acepta carpeta o `.hwb`, no pisa nada y retira lo creado si falla.
   - `lib/config.mjs > warnings()` avisa al arrancar si falta `BACKUP_KEY` o tiene menos de 20 caracteres.
4. **B15 · Registro de errores** (`lib/errlog.mjs`): `DATA_DIR/registro/errores.log`, 1 MiB × 5 ficheros, con carpeta 0700 y ficheros 0600.
   - Limpia antes de escribir: correos, contraseñas en URL, Bearer/Basic, `clave=…`/`token:…`, IPv4 e IPv6 (recortadas), fichas largas y rutas personales.
   - Se engancha en `instrumentation.ts` (`onRequestError`), en `lib/startup.ts` (arranque y plazos) y en `lib/mail.ts`.
5. **Guía del servidor**: `docs/publicar.md`, reescrita conservando el §1 y la tabla de plazos. Los ficheros de despliegue están en `deploy/`:
   - `instalar.sh`: Ubuntu 24.04. Crea un usuario de administración con las llaves de root o de `ubuntu`, sin las opciones `command=`. SSH solo con llave y sin root. `ufw` con 22, 80 y 443. `unattended-upgrades` con reinicio a las 04:30. Node 24 de NodeSource, Caddy oficial, usuario `garaje` sin shell y sus carpetas, y la llave para la Storage Box. Instala las unidades y el Caddyfile con el dominio; si no se pasa `PRUEBAS_HASH`, quita el bloque de pruebas.
   - `garaje164@.service`: la web, con `Restart=always` y endurecimiento. Solo escribe en sus datos, sus copias y `.next`.
   - `garaje164-copia@.service` y `.timer`: copia a las 03:30 y envío.
   - `enviar-copia.sh`: rsync por el puerto 23. Solo envía `.hwb`, nunca borra fuera y deja la marca `ultimo-envio` que mira `/salud`.
   - `Caddyfile`: https automático, `www` redirige al dominio y `pruebas.` va con `basic_auth` y `noindex`. Sin registro de accesos.
   - `actualizar.sh`: copia, pull, parada, `npm ci`, build, migraciones, arranque y espera a `/salud`. Imprime cómo volver al commit anterior.
   - `con-conf.sh`: ejecuta una orden como `garaje` con la configuración cargada.
   - `garaje164.conf.example`: todas las variables que lee el código, con huecos `<...>`.
6. **Base de producción vacía**: `node scripts/base-produccion.mjs <DATA_DIR>`.
   - Se niega si ya hay base.
   - Importa el catálogo y comprueba: versión 2, 1.000 coches o más, FTS completo, 0 usuarios, sesiones, anuncios y tratos, e integridad.

También: en `.gitignore` se han añadido `data-copias/` y `data/registro/`. `pruebas/auto/servidor.test.mjs` es nuevo y tiene 8 pruebas: migraciones, cifrado, copia y restauración por proceso, salud, limpieza y rotación del registro, y avisos.

## Cómo se ha comprobado
- `npx tsc --noEmit`: sin errores, a las 20:25.
- `npm test`: 54 de 54, código de salida 0, a las 20:27. Salida en `trabajo/_pruebas/servidor/npm-test-2.txt`; hay más pruebas porque otros agentes añadieron las suyas. La prueba de la web arranca la compilación que hay en `.next`, que es la del 9 dic a las 17:45: hay que repetirla tras el `next build`.
- Búsqueda (`node trabajo/servidor/medir-busqueda.mjs`):
  - en `data/`, el peor caso es de 41,6 ms (falta: 23 ms; en venta: 5,5 ms);
  - en la base de producción nueva (`trabajo/_pruebas/servidor/prod-vacia`), 118 ms. Esa medida se tomó con la máquina cargada y antes del cambio a `rid`. Todo por debajo de 150 ms.
- Copia y restauración de verdad, sobre `data/`:
  - `cifrada-1/2026-12-09T19-12-45.hwb`: 21,1 MB, 8 ficheros, 6,6 s.
  - Restaurada en `restaurada-1/` en 2 s. La huella es igual a la original salvo las sesiones (4 → 0, a propósito), y los 7 ficheros subidos coinciden por sha256.
  - Con una clave mala da error y no deja carpeta. El `.hwb` no contiene texto en claro («CREATE TABLE»).
- `bash -n` pasa en `instalar.sh`, `actualizar.sh`, `enviar-copia.sh` y `con-conf.sh`. Los finales de línea son LF.
- `enviar-copia.sh` se ha probado en este equipo en sus cuatro caminos:
  - sin `STORAGE_BOX`: sale con 0;
  - última copia sin cifrar: 1;
  - sin copias: 1;
  - cifrada pero sin rsync: falla y no escribe la marca.
- Caddyfile: se generó con y sin `PRUEBAS_HASH` (sed y awk de `instalar.sh`) y se comprobó la salida. La expresión regular del hash bcrypt acepta el ejemplo de la documentación de Caddy. La extracción de llaves quita el prefijo `command="…Please login as ubuntu…"`.
- Autorrevisión (skill `autorrevision`): pedido, funciona, datos, sin copias y nada sale. No he tocado `estado/` salvo `actividad.csv`, porque el plan lo lleva el gestor.

## Fuentes (consultadas el 9 de diciembre de 2026)
- https://caddyserver.com/docs/install: repositorio apt de Caddy.
- https://caddyserver.com/docs/caddyfile/directives/basic_auth: `basic_auth` (antes de la v2.8.0 se llamaba `basicauth`) y `caddy hash-password`.
- https://docs.hetzner.com/storage/storage-box/access/access-ssh-rsync-borg/: puerto 23, `uXXXXX@uXXXXX.your-storagebox.de`, activar SSH y External Reachability.
- https://docs.hetzner.com/storage/storage-box/ssh-keys/add-ssh-keys: `install-ssh-key`.
- https://ubuntu.com/server/docs/how-to/software/automatic-updates/: `20auto-upgrades` y `Automatic-Reboot`.
- https://raw.githubusercontent.com/nodesource/distributions/master/DEV_README.md y `https://deb.nodesource.com/setup_24.x` (HEAD 200): Node 24 en Ubuntu 24.04.

## Lo que queda (sin verificar o fuera de mi alcance)
- **Gestor:**
  - `next build`;
  - volver a pasar `npm test` para que la prueba web use la compilación nueva;
  - recorrido de `/salud` en el navegador.
- **En el servidor** (depende de T-5003):
  - validar las unidades (`systemd-analyze verify`) y el Caddyfile (`caddy validate`, que también hace `instalar.sh`);
  - ejecutar `instalar.sh` de verdad;
  - comprobar que el endurecimiento de systemd no impide nada a Next (`.next` es escribible) ni a ssh/rsync;
  - comprobar que la Storage Box acepta el rsync tal cual.
- **Sin verificar:**
  - que la imagen de OVHcloud traiga el usuario `ubuntu`;
  - cuántas instantáneas da cada plan de Storage Box;
  - que el `rsync` remoto de Hetzner cree la carpeta de un nivel (es el comportamiento normal de rsync).
- **`.env.example`:** no he podido editarlo (está bloqueado para mí). Le faltan `BACKUP_KEY`, `STORAGE_BOX` y `STORAGE_BOX_DIR`. La referencia para el servidor es `deploy/garaje164.conf.example`.
- **Decisión para Miguel:** cuánto tiempo se guardan las copias en la Storage Box. El envío no borra nada fuera y las copias antiguas guardan cuentas ya borradas.
- **Altas en servicios (Miguel):** la deploy key de GitHub para que el servidor baje el código y el vigilante externo de `/salud?estricto=1`.
- **Límite de peticiones por IP:** Caddy no lo trae de serie. No lo he añadido.
- **Datos personales en `trabajo/_pruebas/servidor/`:** `copia-antes-b3/`, `cifrada-1/`, `restaurada-1/` y otras contienen copias de `data/`. Están fuera de git (`trabajo/_pruebas` está ignorada), pero hay que tratarlas como datos personales. `queries-head.ts` se ha renombrado a `.txt` para que `tsc` no la compile.
