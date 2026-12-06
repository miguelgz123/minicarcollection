"""Guardia de Claude Code (hook PreToolUse). Común a Trabajo, business y cada empresa.

Se copia (no se enlaza) en `.claude/hooks/` de cada carpeta, junto a su `guardia.json`.
Lee por stdin el JSON del hook y decide:
  - código 0: se permite;
  - código 2: se bloquea, y el motivo va por stderr para que Claude lo vea.
Ante CUALQUIER error interno bloquea (y en settings.json va con "onFailure": "block").

guardia.json (todas las claves son opcionales):
  rutas_prohibidas      fragmentos de ruta que no se leen ni se escriben ni se citan en comandos
  carpeta_comun         carpeta madre de los proyectos; fuera de la carpeta propia solo se toca
                        lo que permitan los dos campos siguientes
  leer_fuera            patrones (relativos a la carpeta del proyecto) que se pueden leer fuera
  escribir_fuera        patrones (relativos a la carpeta del proyecto) que se pueden escribir fuera
  bloquear_borrado      true: nada de rm, del, Remove-Item, git clean, git reset --hard
  bloquear_red          true: nada de curl, wget, Invoke-WebRequest, scp…
  bloquear_push         true: nada de git push ni git remote add/set-url
"""

import fnmatch
import json
import os
import re
import sys
from pathlib import Path

ESCRITURA = {"Write", "Edit", "MultiEdit", "NotebookEdit"}
LECTURA = {"Read", "Grep", "Glob"}
COMANDOS = {"Bash", "PowerShell"}

# Principio de una orden: inicio del texto, tras ; & | ( { ` $( o salto de línea, o tras -exec,
# con prefijos que lanzan otra orden (sudo, xargs, cmd /c, powershell -Command, bash -c…) y comilla opcional.
# Así «del», «rd», «ri» y «erase» solo cuentan como comando ahí, y no en un texto como «la decisión del 5/12».
INICIO = (
    r"(?:^|[;&|({`\n]|\$\(|\s-exec\s)\s*@?"
    r"(?:(?:sudo|xargs|nohup|env|call|exec|start(?:\s+/b)?|cmd(?:\.exe)?\s+/[ck]"
    r"|(?:ba|z)?sh(?:\.exe)?\s+-c|(?:powershell|pwsh)(?:\.exe)?(?:\s+-\w+)*?\s+-c(?:ommand)?)\s+[\"']?)*"
)


def orden(verbo: str) -> str:
    return INICIO + verbo + r"(?:\.exe)?(?:\s|$)"


BORRADO = [
    r"(^|[\s;&|(`])rm(\s|$)", r"(^|[\s;&|(`])rmdir(\s|$)", orden("rd"),
    orden("del"), orden("erase"), r"remove-item", orden("ri"),
    r"git\s+clean", r"git\s+reset\s+--hard", r"git\s+checkout\s+--\s", r"git\s+branch\s+-d",
    r"\.unlink\(", r"rmtree", r"os\.remove\(", r"clear-content",
]
RED = [
    r"(^|[\s;&|(`])curl(\.exe)?\s", r"(^|[\s;&|(`])wget\s", r"invoke-webrequest", r"invoke-restmethod",
    r"(^|[\s;&|(`])iwr\s", r"(^|[\s;&|(`])irm\s", r"(^|[\s;&|(`])scp\s", r"(^|[\s;&|(`])sftp\s",
    r"(^|[\s;&|(`])ftp\s", r"start-bitstransfer", r"net\.webclient", r"send-mailmessage",
]
PUSH = [r"git\s+push", r"git\s+remote\s+(add|set-url)", r"gh\s+repo\s+create", r"vercel\s+(deploy|--prod)"]


def bloquear(motivo: str) -> None:
    print(f"Guardia: {motivo}", file=sys.stderr)
    sys.exit(2)


def normal(texto: str) -> str:
    """Rutas comparables: barras normales, minúsculas y /c/... como c:/..."""
    t = texto.replace("\\", "/").lower()
    t = re.sub(r"/{2,}", "/", t)
    t = re.sub(r"(^|[\s\"'=(])/([a-z])/", lambda m: f"{m.group(1)}{m.group(2)}:/", t)
    return t


def absoluta(ruta: str, proyecto: Path) -> str:
    """Ruta absoluta normalizada, sin tocar el disco (sirve también para patrones con *)."""
    r = normal(ruta.strip().strip('"').strip("'"))
    if not re.match(r"^[a-z]:/", r):
        r = normal(str(proyecto)).rstrip("/") + "/" + r
    partes = []
    for p in r.split("/"):
        if p == "..":
            if len(partes) > 1:
                partes.pop()
        elif p not in ("", "."):
            partes.append(p)
    return "/".join(partes)


def dentro(ruta: str, carpeta: str) -> bool:
    return ruta == carpeta or ruta.startswith(carpeta.rstrip("/") + "/")


def encaja(ruta: str, patrones, proyecto: Path) -> bool:
    for p in patrones:
        patron = absoluta(p, proyecto) if not p.startswith("**") else p
        if fnmatch.fnmatch(ruta, patron):
            return True
    return False


def comprobar_ruta(ruta: str, escribir: bool, cfg: dict, proyecto: Path) -> None:
    if not ruta:
        return
    r = absoluta(ruta, proyecto)
    for prohibida in cfg.get("rutas_prohibidas", []):
        if dentro(r, normal(prohibida)):
            bloquear(f"la ruta {ruta} está prohibida para esta carpeta")
    yo = normal(str(proyecto))
    if dentro(r, yo):
        return
    comun = cfg.get("carpeta_comun")
    if escribir:
        if encaja(r, cfg.get("escribir_fuera", []), proyecto):
            return
        bloquear(f"solo se escribe dentro de {proyecto}; {ruta} queda fuera")
    if comun and dentro(r, normal(comun)) and not encaja(r, cfg.get("leer_fuera", []), proyecto):
        bloquear(f"{ruta} es de otro proyecto: cada proyecto solo lee lo suyo")


def comprobar_comando(cmd: str, cfg: dict) -> None:
    bajo = normal(cmd)
    for prohibida in cfg.get("rutas_prohibidas", []):
        p = normal(prohibida)
        if p in bajo or p.replace("c:/", "/c/") in cmd.replace("\\", "/").lower():
            bloquear(f"el comando cita una ruta prohibida ({prohibida})")
    grupos = []
    if cfg.get("bloquear_borrado", True):
        grupos.append(("borrar está prohibido: mueve a _archivo/ (git guarda el historial)", BORRADO))
    if cfg.get("bloquear_red", False):
        grupos.append(("en esta carpeta no se envía ni se descarga nada por comando", RED))
    if cfg.get("bloquear_push", True):
        grupos.append(("push, remotos y despliegues solo los hace Miguel", PUSH))
    for motivo, patrones in grupos:
        for patron in patrones:
            if re.search(patron, bajo):
                bloquear(motivo)


def main() -> None:
    # Claude Code manda UTF-8; en Windows sys.stdin leería en cp1252 y estropearía los acentos.
    datos = json.loads(sys.stdin.buffer.read().decode("utf-8", errors="replace") or "{}")
    cfg_path = Path(__file__).resolve().parent / "guardia.json"
    cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
    proyecto = Path(os.environ.get("CLAUDE_PROJECT_DIR") or datos.get("cwd") or os.getcwd()).resolve()
    herramienta = datos.get("tool_name", "")
    entrada = datos.get("tool_input") or {}
    if herramienta in ESCRITURA:
        comprobar_ruta(entrada.get("file_path") or entrada.get("notebook_path") or "", True, cfg, proyecto)
    elif herramienta in LECTURA:
        comprobar_ruta(entrada.get("file_path") or entrada.get("path") or "", False, cfg, proyecto)
    elif herramienta in COMANDOS:
        comprobar_comando(entrada.get("command", ""), cfg)
    sys.exit(0)


if __name__ == "__main__":
    try:
        main()
    except SystemExit:
        raise
    except Exception as error:  # cualquier fallo bloquea
        bloquear(f"error interno ({type(error).__name__}: {error}); por seguridad se bloquea")
