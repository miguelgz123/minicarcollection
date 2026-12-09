#!/bin/bash
# Ejecuta una orden como el usuario "minicarcollection", en el código de la instancia y con su configuración cargada
# (/etc/minicarcollection/<instancia>.conf), igual que la ven systemd y la web. Como root o con sudo:
#   sudo bash /srv/minicarcollection/produccion/deploy/con-conf.sh produccion node scripts/migrar.mjs --ver
#   sudo bash /srv/minicarcollection/produccion/deploy/con-conf.sh produccion node scripts/backup.mjs
# Dentro de la orden, las variables de la conf ($DATA_DIR, $BACKUP_DIR...) se pueden usar con bash -c:
#   sudo bash .../con-conf.sh produccion bash -c 'node scripts/base-produccion.mjs "$DATA_DIR"'
set -euo pipefail

instancia="${1:?Uso: con-conf.sh <instancia> <orden...>}"
shift
[ "$#" -gt 0 ] || { echo "Falta la orden." >&2; exit 1; }
[[ "$instancia" =~ ^[a-z0-9-]+$ ]] || { echo "Instancia no válida: $instancia" >&2; exit 1; }
conf="/etc/minicarcollection/$instancia.conf"
dir="/srv/minicarcollection/$instancia"
[ -f "$conf" ] || { echo "Falta $conf." >&2; exit 1; }
[ -d "$dir" ] || { echo "Falta $dir." >&2; exit 1; }

exec sudo -u minicarcollection -H bash -c 'set -euo pipefail; set -a; . "$1"; set +a; cd "$2"; shift 2; exec "$@"' _ "$conf" "$dir" "$@"
