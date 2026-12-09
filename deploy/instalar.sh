#!/bin/bash
# Prepara un servidor nuevo con Ubuntu 24.04 (Hetzner CX23 u OVHcloud) para Mini Car Collection.
# Se ejecuta UNA vez, como root, desde la carpeta deploy/ del repositorio copiado al servidor:
#   bash deploy/instalar.sh <dominio> <usuario-admin>
#   PRUEBAS_HASH='<salida de caddy hash-password>' bash deploy/instalar.sh ...   (si ya quieres la copia de pruebas)
# Qué hace (guía completa en docs/publicar.md):
#   1. Actualiza el sistema e instala lo básico.
#   2. Crea tu usuario de administración (con sudo) con las mismas llaves SSH que root.
#   3. SSH solo con llave, sin contraseñas y sin entrar como root.
#   4. Cortafuegos: solo 22 (SSH), 80 y 443 (web).
#   5. Actualizaciones de seguridad automáticas, con reinicio a las 04:30 si hace falta.
#   6. Node 24 (NodeSource) y Caddy (repositorio oficial).
#   7. Usuario de servicio "minicarcollection" sin privilegios ni shell, y sus carpetas.
#   8. Llave SSH para enviar las copias a la Storage Box.
#   9. Unidades systemd y Caddyfile con tu dominio.
# No arranca la web: falta el código, la configuración y la base (pasos siguientes al final).
# Se puede volver a ejecutar: lo que ya está hecho se deja como está.
set -euo pipefail

dominio="${1:?Uso: instalar.sh <dominio> <usuario-admin>}"
admin="${2:?Uso: instalar.sh <dominio> <usuario-admin>}"
aqui="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

die() { echo "ERROR: $*" >&2; exit 1; }
paso() { echo; echo "== $*"; }

[ "$(id -u)" -eq 0 ] || die "hay que ejecutarlo como root."
[[ "$dominio" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]] || die "dominio no válido: $dominio (sin https:// ni barras)."
[[ "$admin" =~ ^[a-z_][a-z0-9_-]{0,30}$ ]] || die "nombre de usuario no válido: $admin"
[ "$admin" != "root" ] && [ "$admin" != "minicarcollection" ] || die "el usuario de administración no puede ser root ni minicarcollection."
. /etc/os-release
if [ "${ID:-}" != "ubuntu" ] || [ "${VERSION_ID:-}" != "24.04" ]; then
  [ "${FORZAR:-0}" = "1" ] || die "pensado para Ubuntu 24.04 (este es ${PRETTY_NAME:-desconocido}). FORZAR=1 para seguir igualmente."
fi
for f in minicarcollection@.service minicarcollection-copia@.service minicarcollection-copia@.timer Caddyfile; do
  [ -f "$aqui/$f" ] || die "falta $aqui/$f: ejecútalo desde el repositorio completo."
done
if [ -n "${PRUEBAS_HASH:-}" ]; then
  [[ "$PRUEBAS_HASH" =~ ^\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}$ ]] || die "PRUEBAS_HASH no parece un hash bcrypt de caddy hash-password."
fi

export DEBIAN_FRONTEND=noninteractive

paso "1. Sistema al día y paquetes básicos"
apt-get update
apt-get -y upgrade
apt-get install -y ca-certificates curl gnupg git rsync ufw unattended-upgrades \
  debian-keyring debian-archive-keyring apt-transport-https

paso "2. Usuario de administración: $admin"
if ! id "$admin" >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" "$admin"
  echo "Pon una contraseña para $admin. Solo sirve para sudo: por SSH se entra con llave."
  passwd "$admin"
fi
usermod -aG sudo "$admin"
casa="$(getent passwd "$admin" | cut -d: -f6)"
install -d -m 700 -o "$admin" -g "$admin" "$casa/.ssh"
if [ ! -s "$casa/.ssh/authorized_keys" ]; then
  # Hetzner pone la llave en root; OVHcloud suele ponerla en el usuario "ubuntu". Se copia solo la llave:
  # en algunas imágenes la línea de root lleva delante 'command="echo Please login as ubuntu..."', que bloquearía la cuenta.
  claves="$(cat /root/.ssh/authorized_keys /home/ubuntu/.ssh/authorized_keys 2>/dev/null \
    | grep -oE '(ssh-(ed25519|rsa)|ecdsa-sha2-nistp(256|384|521)|sk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com) [A-Za-z0-9+/=]+' \
    | sort -u || true)"
  [ -n "$claves" ] || die "no hay ninguna llave SSH en el servidor. Crea el servidor con tu llave pública antes de seguir."
  printf '%s\n' "$claves" > "$casa/.ssh/authorized_keys"
  chown "$admin:$admin" "$casa/.ssh/authorized_keys"
  chmod 600 "$casa/.ssh/authorized_keys"
  echo "Llaves copiadas: $(printf '%s\n' "$claves" | wc -l)."
fi
grep -qE '^(ssh-|ecdsa-|sk-)' "$casa/.ssh/authorized_keys" || die "$casa/.ssh/authorized_keys no tiene ninguna llave válida."

paso "3. SSH solo con llave y sin root"
# Prefijo 10-: sshd se queda con el primer valor que lee y los ficheros van en orden alfabético,
# así gana a 50-cloud-init.conf, que en algunas imágenes activa las contraseñas.
cat > /etc/ssh/sshd_config.d/10-minicarcollection.conf <<'CONF'
# Mini Car Collection (deploy/instalar.sh)
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PubkeyAuthentication yes
CONF
sshd -t || die "la configuración de SSH no es válida; no se reinicia."
systemctl restart ssh

paso "4. Cortafuegos (ufw): 22, 80 y 443"
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable
ufw status verbose

paso "5. Actualizaciones de seguridad automáticas"
cat > /etc/apt/apt.conf.d/20auto-upgrades <<'CONF'
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF
cat > /etc/apt/apt.conf.d/52minicarcollection-reinicio <<'CONF'
// Mini Car Collection: si una actualización pide reiniciar, se reinicia a las 04:30 (después de la copia de las 03:30).
Unattended-Upgrade::Automatic-Reboot "true";
Unattended-Upgrade::Automatic-Reboot-Time "04:30";
CONF
systemctl enable --now unattended-upgrades

paso "6a. Node 24 (NodeSource)"
if ! node -v 2>/dev/null | grep -q '^v24\.'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x -o /root/nodesource_setup.sh
  bash /root/nodesource_setup.sh
  apt-get install -y nodejs
fi
node -v | grep -q '^v24\.' || die "Node 24 no ha quedado instalado (node -v: $(node -v 2>&1))."
[ -x /usr/bin/node ] || die "node no está en /usr/bin/node, que es donde lo buscan las unidades systemd."
echo "Node $(node -v)"

paso "6b. Caddy (repositorio oficial)"
if ! command -v caddy >/dev/null 2>&1; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi
caddy version

paso "7. Usuario de servicio 'minicarcollection' y carpetas"
if ! id minicarcollection >/dev/null 2>&1; then
  useradd --system --user-group --home-dir /var/lib/minicarcollection --create-home --shell /usr/sbin/nologin minicarcollection
fi
install -d -m 750 -o minicarcollection -g minicarcollection /var/lib/minicarcollection
install -d -m 755 -o minicarcollection -g minicarcollection /srv/minicarcollection
install -d -m 700 -o minicarcollection -g minicarcollection /var/lib/minicarcollection/produccion /var/lib/minicarcollection/pruebas /var/lib/minicarcollection/.ssh
install -d -m 700 -o minicarcollection -g minicarcollection /var/backups/minicarcollection /var/backups/minicarcollection/produccion /var/backups/minicarcollection/pruebas
install -d -m 750 -o root -g minicarcollection /etc/minicarcollection

paso "8. Llave para la Storage Box"
if [ ! -f /var/lib/minicarcollection/.ssh/storagebox ]; then
  sudo -u minicarcollection ssh-keygen -q -t ed25519 -N "" -C "minicarcollection-copias" -f /var/lib/minicarcollection/.ssh/storagebox
fi
sudo -u minicarcollection touch /var/lib/minicarcollection/.ssh/known_hosts
chmod 600 /var/lib/minicarcollection/.ssh/known_hosts

paso "9. Unidades systemd y Caddyfile"
install -m 644 "$aqui/minicarcollection@.service" "$aqui/minicarcollection-copia@.service" "$aqui/minicarcollection-copia@.timer" /etc/systemd/system/
systemctl daemon-reload
[ -f /etc/caddy/Caddyfile.original ] || cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.original
tmp="$(mktemp)"
if [ -n "${PRUEBAS_HASH:-}" ]; then
  sed -e "s|minicarcollection\.example|$dominio|g" -e "s|HASH_DE_CADDY_HASH_PASSWORD|$PRUEBAS_HASH|" "$aqui/Caddyfile" > "$tmp"
else
  # Sin contraseña todavía: se quita el bloque de pruebas para que Caddy arranque.
  awk '/^pruebas\.minicarcollection\.example \{/{s=1} s&&/^\}/{s=0;next} !s' "$aqui/Caddyfile" | sed -e "s|minicarcollection\.example|$dominio|g" > "$tmp"
fi
caddy validate --adapter caddyfile --config "$tmp" || die "el Caddyfile generado no es válido (está en $tmp)."
install -m 644 "$tmp" /etc/caddy/Caddyfile
rm -f "$tmp"
systemctl reload caddy || systemctl restart caddy

cat <<FIN

Listo. Antes de cerrar esta sesión, abre OTRA y comprueba que entras:
  ssh $admin@<ip-del-servidor>      y luego   sudo -v
(root ya no puede entrar por SSH ni con contraseña.)

Llave pública para la Storage Box (pasos en docs/publicar.md, apartado de copias):
  $(cat /var/lib/minicarcollection/.ssh/storagebox.pub)

Siguientes pasos (docs/publicar.md):
  1. DNS: registros A/AAAA de $dominio, www.$dominio y pruebas.$dominio a este servidor.
  2. Código en /srv/minicarcollection/produccion (como minicarcollection), npm ci y build.
  3. /etc/minicarcollection/produccion.conf a partir de deploy/minicarcollection.conf.example (root:minicarcollection, 0640).
  4. Base vacía con el catálogo: node scripts/base-produccion.mjs /var/lib/minicarcollection/produccion
  5. systemctl enable --now minicarcollection@produccion minicarcollection-copia@produccion.timer
FIN
