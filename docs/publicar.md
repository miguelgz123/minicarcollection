# Publicar la web

Revisad primero la [guía del marketplace](marketplace.md), incluidas las comprobaciones de Stripe, correo, fotos y permisos. Estos scripts de actualización esperan un repositorio git con la entrega integrada. El ZIP de revisión se puede ejecutar por separado con los pasos del README.

Guía para abrir la web (tarea B16). Vale cualquier servidor con **Node 24, disco persistente y un solo proceso**. No vale un alojamiento sin disco (Vercel, por ejemplo): la base es un archivo SQLite.

Lo que sigue está pensado para un servidor **Hetzner CX23 u OVHcloud con Ubuntu 24.04** y usa los ficheros de `deploy/`:

| Fichero | Para qué |
|---|---|
| `deploy/instalar.sh` | Prepara el servidor una vez: usuarios, SSH, cortafuegos, actualizaciones, Node, Caddy, carpetas, unidades |
| `deploy/minicarcollection@.service` | La web como servicio de systemd; vuelve a arrancar sola si se cae. Una instancia por copia: `produccion` y `pruebas` |
| `deploy/minicarcollection-copia@.service` y `.timer` | Copia diaria cifrada a las 03:30 y envío a la Storage Box |
| `deploy/enviar-copia.sh` | El envío por rsync (solo copias cifradas; nunca borra nada fuera) |
| `deploy/Caddyfile` | https automático, `www` → dominio, subdominio `pruebas` con contraseña |
| `deploy/minicarcollection.conf.example` | Plantilla de la configuración de cada instancia |
| `deploy/con-conf.sh` | Ejecuta una orden como `minicarcollection` con la configuración cargada |
| `deploy/actualizar.sh` | Publica una versión nueva: copia, código, compilación, migraciones, arranque y `/salud` |

Nada de esto se ha ejecutado todavía en un servidor de verdad: los guiones pasan `bash -n` y el envío se ha probado en este equipo, pero las unidades de systemd y el Caddyfile se validan en el servidor (`systemd-analyze verify` y `caddy validate`).

## 1. Lo que tiene que estar decidido antes
- Titular (nombre, NIF, domicilio, correo) y revisión de los textos por un abogado (T-5005).
- Nombre y dominio (T-5003), alojamiento (T-5003) y correo (T-5004).
- Si el alojamiento está fuera de la UE, la política de privacidad tiene que decir con qué garantía se envían los datos.
- Storage Box de Hetzner para las copias (va con el alojamiento, T-5003). Sin ella, las copias se quedan solo en el servidor.

## 2. Preparar el servidor
1. **Crear el servidor** en el panel con Ubuntu 24.04, en un centro de datos de la UE, y con **tu llave SSH pública** (sin contraseña de root). En Hetzner se entra como `root`; en OVHcloud la imagen suele traer el usuario `ubuntu` (sin verificar: mirar el correo de alta).
2. **DNS**: registros A (y AAAA si hay IPv6) de `dominio`, `www.dominio` y `pruebas.dominio` a la IP del servidor. Caddy pide los certificados en cuanto apuntan bien.
3. **Subir `deploy/` y ejecutar la instalación**, desde tu equipo:
   ```
   scp -r deploy root@IP:/root/minicarcollection-deploy
   ssh root@IP
   bash /root/minicarcollection-deploy/instalar.sh tudominio.com tunombre
   ```
   (OVHcloud: `scp` y `ssh` como `ubuntu@IP`, y `sudo bash ...`.) Pide una contraseña para tu usuario: solo sirve para `sudo`.
   Al terminar, **antes de cerrar la sesión**, abre otra y comprueba `ssh tunombre@IP` y `sudo -v`: root ya no puede entrar.

Qué deja hecho `instalar.sh`:
- Sistema al día; tu usuario con `sudo` y las mismas llaves que root.
- SSH solo con llave, sin contraseñas y sin root (`/etc/ssh/sshd_config.d/10-minicarcollection.conf`).
- Cortafuegos `ufw`: entra solo 22, 80 y 443 (443/udp para HTTP/3). Los puertos de la web (3210 y 3211) solo escuchan en 127.0.0.1.
- Actualizaciones de seguridad automáticas (`unattended-upgrades`) con reinicio a las 04:30 si alguna lo pide. Node y Caddy vienen de sus propios repositorios y **no** se actualizan solos: `sudo apt update && sudo apt upgrade` una vez al mes, y después `sudo systemctl restart minicarcollection@produccion`.
- Node 24 (NodeSource) y Caddy (repositorio oficial).
- Usuario de servicio `minicarcollection`, sin contraseña, sin shell y sin `sudo`. Carpetas:
  - `/srv/minicarcollection/<instancia>`: el código;
  - `/var/lib/minicarcollection/<instancia>`: la base, las fotos y el registro de errores (`DATA_DIR`);
  - `/var/backups/minicarcollection/<instancia>`: las copias (`BACKUP_DIR`);
  - `/etc/minicarcollection/<instancia>.conf`: la configuración (root:minicarcollection, 0640).
- Llave SSH para la Storage Box en `/var/lib/minicarcollection/.ssh/storagebox`.
- Unidades de systemd instaladas (sin activar) y `/etc/caddy/Caddyfile` con tu dominio (el original queda en `Caddyfile.original`).

## 3. Instalar la web (instancia `produccion`)
1. **Código**. El repositorio es privado: lo más sencillo es una *deploy key* de solo lectura en GitHub (es dar de alta algo en un servicio: lo hace Miguel).
   ```
   sudo -u minicarcollection ssh-keygen -t ed25519 -N "" -C minicarcollection-codigo -f /var/lib/minicarcollection/.ssh/codigo
   sudo cat /var/lib/minicarcollection/.ssh/codigo.pub      # pegar en GitHub > Settings > Deploy keys (sin escritura)
   sudo -u minicarcollection env GIT_SSH_COMMAND="ssh -i /var/lib/minicarcollection/.ssh/codigo" \
     git clone --branch <rama-con-la-entrega-integrada> git@github.com:<cuenta>/<repositorio>.git /srv/minicarcollection/produccion
   sudo -u minicarcollection git -C /srv/minicarcollection/produccion config core.sshCommand "ssh -i /var/lib/minicarcollection/.ssh/codigo"
   ```
   `public/dev/` y las bases locales no van en git: no hay que subirlas. El catálogo (`data/catalog/versions.ndjson`) sí va.
2. **Configuración**:
   ```
   sudo install -m 640 -o root -g minicarcollection /srv/minicarcollection/produccion/deploy/minicarcollection.conf.example /etc/minicarcollection/produccion.conf
   sudo nano /etc/minicarcollection/produccion.conf
   ```
   Rellenar todos los `<...>`. La clave de las copias se genera con `openssl rand -base64 32` y se guarda **también fuera del servidor** (gestor de contraseñas de Miguel y Nacho): sin ella, ninguna copia se puede abrir.
3. **Dependencias y compilación** (como `minicarcollection`, con la configuración cargada):
   ```
   cd /srv/minicarcollection/produccion
   sudo bash deploy/con-conf.sh produccion npm ci --no-audit --no-fund
   sudo bash deploy/con-conf.sh produccion npm run build
   ```
4. **Base vacía con el catálogo**, sin cuentas de ejemplo:
   ```
   sudo bash deploy/con-conf.sh produccion bash -c 'node scripts/base-produccion.mjs "$DATA_DIR"'
   ```
   Crea el esquema en la última versión, importa el catálogo y comprueba: versión, 1.000 coches o más, buscador completo, 0 usuarios, 0 anuncios e integridad. Se niega si ya hay una base. **Nunca** `npm run db:seed` ni `npm run db:setup`: crean cuentas con contraseña conocida y la web se niega a arrancar si las encuentra.
5. **Arrancar** y activar la copia diaria:
   ```
   sudo systemctl enable --now minicarcollection@produccion minicarcollection-copia@produccion.timer
   curl http://127.0.0.1:3210/salud
   sudo systemctl start minicarcollection-copia@produccion     # primera copia, para que /salud no avise
   ```
   Si falta algo obligatorio en la configuración, la web no arranca y lo dice en `journalctl -u minicarcollection@produccion`. `PRUEBA_LOCAL=1` se salta esa comprobación: solo en el equipo de desarrollo, nunca en el servidor.
6. **Administradores**: registrarse en la web, mirar el número de usuario y ponerlo en `ADMIN_USER_IDS`:
   ```
   sudo bash deploy/con-conf.sh produccion node -e 'const {DatabaseSync}=require("node:sqlite");const db=new DatabaseSync(process.env.DATA_DIR+"/app.db",{readOnly:true});console.table(db.prepare("SELECT id, username FROM users ORDER BY id").all())'
   sudo nano /etc/minicarcollection/produccion.conf && sudo systemctl restart minicarcollection@produccion
   ```

Límite de peticiones: Caddy no lo trae de serie (haría falta un módulo aparte). La búsqueda del catálogo más lenta tarda unos 42 ms en el equipo de desarrollo (`trabajo/servidor/medir-busqueda.mjs`), así que con un solo proceso se deja para cuando haga falta.

## 4. Actualizar
```
sudo bash /srv/minicarcollection/produccion/deploy/actualizar.sh produccion
```
Hace una copia, `git pull --ff-only`, para la web, instala (`npm ci`), compila, aplica las migraciones (`node scripts/migrar.mjs`), arranca y espera a que `/salud` conteste. **La web está parada mientras instala y compila** (unos 2 o 3 minutos). Al empezar imprime el commit en el que estaba; si algo falla, dice cómo volver a él. Una migración ya aplicada no se deshace sola: para eso está la copia del principio.

Migraciones: la lista numerada está en `lib/dbcore.mjs` (`PRAGMA user_version`). La web también migra sola al arrancar; `node scripts/migrar.mjs --ver` solo dice en qué versión está la base. Si la base es más nueva que el código (se volvió a una versión anterior), la web no arranca y lo dice.

Probar antes en `pruebas` (apartado 7): `actualizar.sh pruebas` con la rama nueva, y solo después en `produccion`.

## 5. Copias
- **Cada noche a las 03:30** (`minicarcollection-copia@produccion.timer`) se hace una copia de la base (`VACUUM INTO`), de las fotos subidas y de los modelos 3D, se comprueba su integridad y se **cifra** con `BACKUP_KEY` (AES-256-GCM, solo `node:crypto`) en un único fichero `AAAA-MM-DDTHH-MM-SS.hwb`. Antes de borrar la carpeta en claro se abre el cifrado y se compara fichero a fichero. Se guardan las 14 últimas (`BACKUP_KEEP`).
- Sin `BACKUP_KEY`, la copia se guarda sin cifrar, la web avisa al arrancar y **el envío se niega**: una copia sin cifrar no sale del servidor.
- Las copias contienen datos personales. Una copia antigua trae de vuelta cuentas que se borraron después: al restaurar hay que volver a borrarlas.
- Hacer una copia a mano: `sudo systemctl start minicarcollection-copia@produccion` (o `npm run backup` con `con-conf.sh`). Ver qué pasó: `journalctl -u minicarcollection-copia@produccion`.

### Envío a la Storage Box
Una vez, cuando exista la Storage Box (T-5003):
1. En la consola de Hetzner, en la Storage Box: activar **SSH support** y **External reachability** (si no, solo se llega desde la red de Hetzner). Activar también las **instantáneas automáticas**: protegen si alguien con acceso al servidor borra las copias de fuera.
2. Dar acceso a la llave del servidor (pide la contraseña de la Storage Box una vez):
   ```
   sudo cat /var/lib/minicarcollection/.ssh/storagebox.pub | ssh -p 23 uXXXXXX@uXXXXXX.your-storagebox.de install-ssh-key
   ssh-keyscan -p 23 uXXXXXX.your-storagebox.de | sudo -u minicarcollection tee -a /var/lib/minicarcollection/.ssh/known_hosts
   ```
   Comparar las huellas que salen con las que publica Hetzner en su documentación de la Storage Box.
3. En `/etc/minicarcollection/produccion.conf`: `STORAGE_BOX="uXXXXXX"` y `STORAGE_BOX_DIR="minicarcollection-produccion"`.
4. Probar: `sudo systemctl start minicarcollection-copia@produccion` y mirar `journalctl -u minicarcollection-copia@produccion`. Desde ese momento, `/salud` avisa también si el último envío tiene más de 26 horas.

El envío no borra nada en la Storage Box: las copias se acumulan (unos 21 MB cada una hoy). Cuánto tiempo se guardan fuera es una decisión pendiente; hasta entonces, borrar a mano las viejas.

### Restaurar
En el mismo servidor (por ejemplo, tras un error que estropeó datos):
```
sudo systemctl stop minicarcollection@produccion
cd /srv/minicarcollection/produccion
sudo bash deploy/con-conf.sh produccion bash -c 'node scripts/restore.mjs "$BACKUP_DIR/<copia>.hwb" /var/lib/minicarcollection/produccion-restaurada'
sudo mv /var/lib/minicarcollection/produccion /var/lib/minicarcollection/produccion-sustituida-<fecha>
sudo mv /var/lib/minicarcollection/produccion-restaurada /var/lib/minicarcollection/produccion
sudo systemctl start minicarcollection@produccion
```
`restore.mjs` no pisa nada (el destino tiene que estar vacío o no existir), comprueba la integridad y borra las sesiones y los enlaces de cambio de contraseña: todo el mundo vuelve a entrar. Con una clave equivocada falla sin dejar nada a medias.

En un servidor nuevo: apartados 2 y 3 hasta la configuración (con **la misma `BACKUP_KEY`**), traer la copia y restaurarla directamente en `DATA_DIR` (la carpeta que crea `instalar.sh` está vacía):
```
sudo -u minicarcollection rsync -e "ssh -p 23 -i /var/lib/minicarcollection/.ssh/storagebox" uXXXXXX@uXXXXXX.your-storagebox.de:minicarcollection-produccion/<copia>.hwb /var/backups/minicarcollection/produccion/
```
Luego compilar y arrancar como en el apartado 3 (sin `base-produccion.mjs`).

## 6. Vigilar
- **`/salud`** contesta en texto, sin datos personales:
  - `ok`: todo bien;
  - `aviso` y una línea por cada problema: disco de `DATA_DIR` por encima del 80 %, última copia de más de 26 horas (o sin cifrar), último envío fuera de más de 26 horas;
  - `error` con código 503: la base no contesta.

  Con `aviso` el código es 200, para no dar la web por caída. **El vigilante externo debe mirar `https://dominio/salud?estricto=1`**, que devuelve 503 también con avisos. (Darlo de alta en un servicio de vigilancia es cosa de Miguel.)
- **Registro de errores**: `DATA_DIR/registro/errores.log` (1 MB por fichero, se guardan 5). Se limpia antes de escribir: sin correos, sin IP completas (solo los dos primeros números), sin contraseñas, claves ni fichas de sesión, y sin rutas personales. Verlo:
  `sudo -u minicarcollection tail -n 50 /var/lib/minicarcollection/produccion/registro/errores.log`.
  El diario de systemd tiene además todo lo que la web escribe por consola: `journalctl -u minicarcollection@produccion -n 100`.
- Caddy no guarda registro de accesos (el Caddyfile no lleva `log`).

## 7. Copia de pruebas (`pruebas.dominio`)
Misma máquina, instancia aparte: código en `/srv/minicarcollection/pruebas` (otro `git clone`, en la rama que se quiera probar), datos en `/var/lib/minicarcollection/pruebas` y puerto 3211.
- Configuración en `/etc/minicarcollection/pruebas.conf` con `PORT="3211"`, `DATA_DIR`, `BACKUP_DIR` y `STORAGE_BOX_DIR` de pruebas, y `SITE_URL="https://pruebas.dominio"`.
- **Base propia**, creada con `base-produccion.mjs`, y **solo cuentas del equipo**. Nunca se restaura en ella una copia de producción: tiene correos de usuarios de verdad y la copia de pruebas los avisaría.
- Cerrada con usuario y contraseña en Caddy: `caddy hash-password` en el servidor y volver a ejecutar la instalación con el resultado (lo que ya está hecho no se repite):
  `sudo PRUEBAS_HASH='<hash>' bash /root/minicarcollection-deploy/instalar.sh tudominio.com tunombre`
  Sin `PRUEBAS_HASH`, la instalación deja fuera el bloque de pruebas del Caddyfile. Además lleva `X-Robots-Tag: noindex`.
- `sudo systemctl enable --now minicarcollection@pruebas` (la copia diaria de pruebas es opcional).

## 8. Comprobar antes de abrir
- Ejecutad `npm run typecheck`, `npm run build`, `npm test`, `npm run test:e2e` y `npm run test:release` antes de abrir. Repetid la venta con Stripe en pruebas y verificad los dos destinos de eventos.
- Comprobad `npm run fotos:portada` y la carga de las tres imágenes en Administración → Portada.
- `https://dominio/salud` responde `ok` después de la primera copia y del primer envío.
- Restaurar una copia de verdad en una carpeta aparte (apartado 5) y comprobar que la web arranca con ella.
- Un correo de verdad llega a Gmail y a Outlook (SPF, DKIM y DMARC del dominio puestos).
- `/legal/privacidad` sin «PENDIENTE».
- Recorrido en un móvil de verdad: registro, añadir un coche, anuncio con foto, trato y chat.
- Utilizad `deploy/minicarcollection.conf.example` como referencia para las variables del servicio, incluidas las del almacenamiento remoto.

## Plazos de los tratos (`lib/dealcore.mjs`)
| Paso | Plazo | Si se pasa |
|---|---|---|
| Interesado | 14 días | Se cancela |
| Reservado | 7 días | Se cancela y el coche vuelve a la venta |
| Pagado | 30 días (el comprador puede cerrarlo a los 10) | Se cierra, el anuncio se retira y queda una denuncia para el moderador |
| Enviado | 45 días | Se da por recibido |

Cuentan desde el último paso, no desde el último mensaje. Una denuncia abierta los pausa. Para valorar hay 60 días.

## Fuentes (consultadas el 9 de diciembre de 2026)
- Caddy, instalación en Debian/Ubuntu: https://caddyserver.com/docs/install
- Caddy, `basic_auth` y `caddy hash-password`: https://caddyserver.com/docs/caddyfile/directives/basic_auth
- Hetzner Storage Box, acceso por SSH/rsync (puerto 23): https://docs.hetzner.com/storage/storage-box/access/access-ssh-rsync-borg/
- Hetzner Storage Box, llaves SSH (`install-ssh-key`): https://docs.hetzner.com/storage/storage-box/ssh-keys/add-ssh-keys
- Ubuntu Server, actualizaciones automáticas: https://ubuntu.com/server/docs/how-to/software/automatic-updates/
- NodeSource, Node 24 en Ubuntu 24.04: https://github.com/nodesource/distributions (DEV_README) y `https://deb.nodesource.com/setup_24.x` (responde)
- Sin verificar: el usuario por defecto de las imágenes de OVHcloud (`ubuntu`) y el número de instantáneas que incluye cada plan de Storage Box.
