"""Genera con Idol el modelo 3D (.ply) de los coches de portada, en public/hero3d/.

  python idol_hero.py            los que falten
  python idol_hero.py --todos    todos, aunque ya existan
  python idol_hero.py --demo     usa la demo pública de Idol en vez del equipo (cupo diario muy corto)

Parte del recorte de public/hero/<id>.webp. En local hace falta haber aceptado la licencia de DINOv3 en
Hugging Face e iniciado sesión con `hf auth login` (ver idol_run.py).
"""
import os
import shutil
import sys
import time

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except Exception:
        pass

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(os.path.dirname(HERE))
SRC = os.path.join(PROJECT, "public", "hero")
OUT = os.path.join(PROJECT, "public", "hero3d")
DINOV3 = "facebook/dinov3-vith16plus-pretrain-lvd1689m"
GAUSSIANS = 131072  # la mitad que por defecto: unos 8 MB por coche en vez de 17


def pending(redo):
    os.makedirs(OUT, exist_ok=True)
    for f in sorted(os.listdir(SRC)):
        if f.endswith(".webp") and (redo or not os.path.exists(os.path.join(OUT, f[:-5] + ".ply"))):
            yield f[:-5]


def local(names):
    from huggingface_hub import hf_hub_download
    try:
        hf_hub_download(DINOV3, "config.json")
    except Exception as e:
        print(f"Sin acceso a DINOv3 ({type(e).__name__}): acepta la licencia en https://huggingface.co/{DINOV3}\n"
              "y ejecuta  tools\\3d\\.venv\\Scripts\\hf auth login")
        return 2
    from idol import IdolPipeline
    t = time.time()
    pipe = IdolPipeline.from_pretrained("speridlabs/idol", image_encoders={"flux2_vae": "black-forest-labs/FLUX.2-klein-4B"})
    print(f"Idol cargado en {time.time() - t:.1f} s", flush=True)
    for name in names:
        t = time.time()
        out = pipe(os.path.join(SRC, name + ".webp"), mode="real", seed=42, num_gaussians=GAUSSIANS)
        out.gaussian.save_ply(os.path.join(OUT, name + ".ply"))
        print(f"{name}: {time.time() - t:.1f} s", flush=True)
    return 0


def demo(names):
    from gradio_client import Client, handle_file
    c = Client("speridlabs/idol", verbose=False)
    for name in names:
        t = time.time()
        try:
            ply, _seed, _html = c.predict(image=handle_file(os.path.join(SRC, name + ".webp")), mode="Real photo", steps=50, cfg_scale=3.0,
                                          rescale_t=3.0, seed=42, randomize=False, gaussians=f"{GAUSSIANS:,}", api_name="/run")
            shutil.copy(ply, os.path.join(OUT, name + ".ply"))
            print(f"{name}: {time.time() - t:.1f} s", flush=True)
        except Exception as e:
            print(f"{name}: {type(e).__name__} {str(e)[:160]}", flush=True)
            if "quota" in str(e).lower():
                print("Cupo de la demo agotado: se deja aquí.")
                return 1
    return 0


if __name__ == "__main__":
    sys.path.insert(0, os.path.join(HERE, "idol-sdk"))
    names = list(pending("--todos" in sys.argv))
    if not names:
        print("No falta ninguno.")
        sys.exit(0)
    print(f"{len(names)} coches por generar", flush=True)
    sys.exit(demo(names) if "--demo" in sys.argv else local(names))
