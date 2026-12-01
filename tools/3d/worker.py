"""Genera un modelo 3D (.glb) a partir de UNA foto de un coche ya recortada (con transparencia).

Usa TripoSR (MIT, Tripo AI & Stability AI) en la GPU local. Dos modos:

  python worker.py --once foto.webp salida.glb     una foto
  python worker.py --watch                          atiende la cola de la app (data/3d/jobs → data/3d/models)

La cara que no se ve en la foto y los bajos del coche los inventa el modelo: son plausibles, no reales.
"""
import argparse
import os
import sys
import time
import traceback

for _s in (sys.stdout, sys.stderr):  # la consola de Windows no es UTF-8 por defecto
    try:
        _s.reconfigure(encoding="utf-8")
    except Exception:
        pass

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "TripoSR"))
PROJECT = os.path.dirname(os.path.dirname(HERE))
JOBS = os.path.join(PROJECT, "data", "3d", "jobs")
MODELS = os.path.join(PROJECT, "data", "3d", "models")
SOURCES = os.path.join(PROJECT, "data", "3d", "sources")  # fotos de origen, para poder regenerar

import numpy as np  # noqa: E402
import torch  # noqa: E402
import trimesh  # noqa: E402
from PIL import Image  # noqa: E402
from tsr.system import TSR  # noqa: E402
from tsr.utils import resize_foreground, to_gradio_3d_orientation  # noqa: E402

from postprocess import improve  # noqa: E402

DEVICE = "cuda:0" if torch.cuda.is_available() else "cpu"
RESOLUTION = 320  # rejilla de marching cubes: más = más detalle y más memoria


def load_model():
    t = time.time()
    model = TSR.from_pretrained("stabilityai/TripoSR", config_name="config.yaml", weight_name="model.ckpt")
    model.renderer.set_chunk_size(8192)
    model.to(DEVICE)
    print(f"Modelo cargado en {DEVICE} ({time.time() - t:.1f} s)", flush=True)
    return model


def prepare(path):
    """Coche centrado ocupando el 85 % de un cuadrado, sobre gris medio (lo que espera TripoSR)."""
    image = Image.open(path).convert("RGBA")
    alpha = np.array(image)[..., 3]
    if (alpha > 0).mean() > 0.97:
        raise ValueError("la foto no tiene el fondo quitado")
    image = resize_foreground(image, 0.85)
    arr = np.array(image).astype(np.float32) / 255.0
    arr = arr[:, :, :3] * arr[:, :, 3:4] + (1 - arr[:, :, 3:4]) * 0.5
    return Image.fromarray((arr * 255.0).astype(np.uint8))


def generate(model, src, dst):
    t = time.time()
    image = prepare(src)
    with torch.no_grad():
        codes = model([image], device=DEVICE)
        mesh = model.extract_mesh(codes, True, resolution=RESOLUTION)[0]
    mesh = to_gradio_3d_orientation(mesh)
    raw = len(mesh.vertices)
    try:
        mesh, info = improve(mesh)
    except Exception:  # el postproceso es una mejora: si falla, vale la malla original
        traceback.print_exc()
        info = {"symmetric": False}
    try:
        # La superficie sale con pequeñas abolladuras; un suavizado de Taubin las alisa sin encoger el coche.
        mesh.merge_vertices()
        trimesh.smoothing.filter_taubin(mesh, lamb=0.5, nu=-0.53, iterations=12)
    except Exception:
        traceback.print_exc()
    # glTF espera el color por vértice en espacio lineal y TripoSR lo da en sRGB: sin convertirlo,
    # el visor lo aclara y el coche sale desvaído.
    rgba = np.asarray(mesh.visual.vertex_colors).astype(np.float32) / 255.0
    srgb = rgba[:, :3]
    rgba[:, :3] = np.where(srgb <= 0.04045, srgb / 12.92, ((srgb + 0.055) / 1.055) ** 2.4)
    mesh.visual.vertex_colors = (rgba * 255.0).round().astype(np.uint8)
    tmp = dst + ".tmp.glb"
    mesh.export(tmp)
    os.replace(tmp, dst)  # la app nunca ve un archivo a medias
    print(f"{os.path.basename(src)} → {os.path.basename(dst)}: {raw} → {len(mesh.vertices)} vértices, {info}, {time.time() - t:.1f} s", flush=True)


def watch(model):
    os.makedirs(JOBS, exist_ok=True)
    os.makedirs(MODELS, exist_ok=True)
    os.makedirs(SOURCES, exist_ok=True)
    print(f"Esperando trabajos en {JOBS}", flush=True)
    while True:
        jobs = sorted((f for f in os.listdir(JOBS) if f.endswith(".webp")), key=lambda f: os.path.getmtime(os.path.join(JOBS, f)))
        for name in jobs:
            src = os.path.join(JOBS, name)
            gid = os.path.splitext(name)[0]
            try:
                kept = os.path.join(SOURCES, name)
                with open(src, "rb") as fi, open(kept, "wb") as fo:
                    fo.write(fi.read())
                generate(model, kept, os.path.join(MODELS, gid + ".glb"))
            except Exception as e:  # un trabajo malo no para la cola
                traceback.print_exc()
                with open(os.path.join(MODELS, gid + ".error"), "w", encoding="utf-8") as f:
                    f.write(str(e))
            finally:
                try:
                    os.remove(src)
                except OSError:
                    pass
        time.sleep(1.5)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--once", nargs=2, metavar=("FOTO", "SALIDA"))
    ap.add_argument("--watch", action="store_true")
    ap.add_argument("--redo", action="store_true", help="regenera todos los modelos a partir de las fotos de origen guardadas")
    args = ap.parse_args()
    m = load_model()
    if args.once:
        generate(m, args.once[0], args.once[1])
    elif args.redo:
        for name in sorted(os.listdir(SOURCES)):
            if name.endswith(".webp"):
                try:
                    generate(m, os.path.join(SOURCES, name), os.path.join(MODELS, os.path.splitext(name)[0] + ".glb"))
                except Exception:
                    traceback.print_exc()
    else:
        watch(m)
