#!/bin/bash
# Envía las copias cifradas (*.hwb) a la Storage Box de Hetzner por rsync sobre ssh (puerto 23) y apunta
# la hora en BACKUP_DIR/ultimo-envio, que vigila /salud. Lo lanza minicarcollection-copia@.service después de la copia.
#   enviar-copia.sh <instancia>
# Necesita en /etc/minicarcollection/<instancia>.conf:
#   BACKUP_DIR=/var/backups/minicarcollection/<instancia>
#   STORAGE_BOX=u123456                 (usuario de la Storage Box; el servidor es u123456.your-storagebox.de)
#   STORAGE_BOX_DIR=minicarcollection-<instancia>   (opcional; carpeta remota de un solo nivel: rsync la crea si no existe)
# Nunca envía una copia sin cifrar y nunca borra nada en la Storage Box (sin --delete).
set -euo pipefail

instancia="${1:?Uso: enviar-copia.sh <instancia>}"
: "${BACKUP_DIR:?Falta BACKUP_DIR}"
if [ -z "${STORAGE_BOX:-}" ]; then
  echo "Sin STORAGE_BOX: la copia se queda solo en este servidor. /salud no avisará del envío hasta el primero." >&2
  exit 0
fi
remoto="${STORAGE_BOX_DIR:-minicarcollection-$instancia}"
llave="/var/lib/minicarcollection/.ssh/storagebox"
conocidos="/var/lib/minicarcollection/.ssh/known_hosts"

ultima="$(ls -1 "$BACKUP_DIR" | grep -E '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}-[0-9]{2}-[0-9]{2}(\.hwb)?$' | sort | tail -n 1 || true)"
case "$ultima" in
  *.hwb) ;;
  "") echo "No hay ninguna copia que enviar." >&2; exit 1 ;;
  *) echo "La última copia ($ultima) no está cifrada: no sale del servidor. Define BACKUP_KEY." >&2; exit 1 ;;
esac

rsync -a --partial-dir=.parcial --include='*.hwb' --exclude='*' \
  -e "ssh -p 23 -i $llave -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$conocidos -o BatchMode=yes" \
  "$BACKUP_DIR/" "$STORAGE_BOX@$STORAGE_BOX.your-storagebox.de:$remoto/"

date -u +%Y-%m-%dT%H:%M:%SZ > "$BACKUP_DIR/ultimo-envio"
echo "Enviada a la Storage Box: $ultima (y las anteriores que faltaran) en $remoto/"
