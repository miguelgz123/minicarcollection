"""Genera los splats de prueba con la demo pública de Idol (Hugging Face Space speridlabs/idol).
Sube las fotos de data/3d/sources a ese servicio externo y guarda los .ply en tools/3d/idol-out."""
import os, shutil, sys, time
from gradio_client import Client, handle_file
HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(os.path.dirname(os.path.dirname(HERE)), "data", "3d", "sources")
OUT = os.path.join(HERE, "idol-out"); os.makedirs(OUT, exist_ok=True)
c = Client("speridlabs/idol", verbose=False)
for f in sorted(os.listdir(SRC)):
    if not f.endswith(".webp"): continue
    name = os.path.splitext(f)[0]; t = time.time()
    try:
        ply, seed, html = c.predict(image=handle_file(os.path.join(SRC, f)), mode="Real photo", steps=50, cfg_scale=3.0, rescale_t=3.0, seed=42, randomize=False, gaussians="262,144", api_name="/run")
        dst = os.path.join(OUT, name + os.path.splitext(ply)[1]); shutil.copy(ply, dst)
        print(name, "ok", os.path.basename(dst), round(os.path.getsize(dst) / 2**20, 1), "MB", round(time.time() - t, 1), "s", flush=True)
    except Exception as e:
        print(name, "ERROR", type(e).__name__, str(e)[:300], flush=True)
