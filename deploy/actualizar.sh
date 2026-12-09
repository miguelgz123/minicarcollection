#!/bin/bash
# Publica la última versión del código en una instancia (produccion o pruebas). Como root:
#   bash /srv/minicarcollection/<instancia>/deploy/actualizar.sh <instancia>
# Orden: copia de seguridad -> git pull -> parar -> npm ci -> build -> migraciones -> arrancar -> /salud.
# La web está parada mientras instala y compila (unos 2 o 3 minutos en un CX23). Prueba antes en la instancia "pruebas".
# Si algo sale mal, imprime el commit anterior para volver a él (git checkout <commit> y otra vez este guion
# con SIN_PULL=1). Una migración ya aplicada no se deshace sola: para eso está la copia del paso 1.
set -euo pipefail

instancia="${1:?Uso: actualizar.sh <instancia>}"
[[ "$instancia" =~ ^[a-z0-9-]+$ ]] || { echo "Instancia no válida: $instancia" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || { echo "Hay que ejecutarlo como root (usa sudo)." >&2; exit 1; }
dir="/srv/minicarcollection/$instancia"
conf="/etc/minicarcollection/$instancia.conf"
[ -d "$dir/.git" ] || { echo "No hay código en $dir." >&2; exit 1; }
[ -f "$conf" ] || { echo "Falta $conf." >&2; exit 1; }

# Ejecuta como el usuario minicarcollection, con la configuración de la instancia cargada.
como_servicio() { sudo -u minicarcollection -H bash -c 'set -euo pipefail; set -a; . "$1"; set +a; cd "$2"; shift 2; "$@"' _ "$conf" "$dir" "$@"; }

antes="$(sudo -u minicarcollection git -C "$dir" rev-parse --short HEAD)"
echo "== Versión actual: $antes"

echo "== 1. Copia de seguridad"
systemctl start "minicarcollection-copia@$instancia.service"

if [ "${SIN_PULL:-0}" != "1" ]; then
  echo "== 2. Código nuevo"
  sudo -u minicarcollection git -C "$dir" pull --ff-only
fi
despues="$(sudo -u minicarcollection git -C "$dir" rev-parse --short HEAD)"
echo "   $antes -> $despues"

echo "== 3. Parar, instalar dependencias, compilar y migrar"
# La web se para antes de npm ci: reemplazar node_modules con el proceso vivo rompería las peticiones de esos segundos.
systemctl stop "minicarcollection@$instancia.service"
fallo() {
  echo >&2
  echo "FALLÓ la actualización de $instancia. La web está parada." >&2
  echo "Para volver a la versión anterior:" >&2
  echo "  sudo -u minicarcollection git -C $dir checkout $antes && SIN_PULL=1 bash $dir/deploy/actualizar.sh $instancia" >&2
  echo "Si la base quedó mal, restaura la copia del paso 1 (docs/publicar.md, apartado de restaurar)." >&2
}
trap fallo ERR
# Hacen falta las dependencias de desarrollo para compilar (NODE_ENV vacío).
como_servicio env NODE_ENV= npm ci --no-audit --no-fund
como_servicio env NODE_ENV=production npm run build
como_servicio node scripts/migrar.mjs

echo "== 4. Arrancar"
systemctl start "minicarcollection@$instancia.service"
puerto="$(sudo -u minicarcollection bash -c 'set -a; . "$1"; echo "${PORT:-}"' _ "$conf")"
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$puerto/salud" >/dev/null 2>&1; then
    trap - ERR
    echo "== Lista: $instancia en $despues (antes $antes). /salud dice:"
    curl -sS "http://127.0.0.1:$puerto/salud"
    exit 0
  fi
  sleep 2
done
echo "La web no contesta en /salud tras 60 s. Mira: journalctl -u minicarcollection@$instancia -n 50" >&2
fallo
exit 1
