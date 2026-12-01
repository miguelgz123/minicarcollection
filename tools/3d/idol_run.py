"""Prueba de Idol (speridlabs/idol, Apache-2.0): una foto recortada → splat 3D (.ply).

  python idol_run.py                 genera un .ply por cada foto de data/3d/sources en tools/3d/idol-out
  python idol_run.py foto.webp ...   solo esas fotos

Requisito que solo puede cumplir el dueño de la cuenta: el codificador DINOv3 de Meta está tras una
licencia que hay que aceptar en Hugging Face, y después iniciar sesión con `hf auth login`.
El autoencoder de FLUX.2 se toma de FLUX.2-klein-4B (Apache-2.0, sin restricciones) en vez de FLUX.2-dev.
"""
import os
import sys
import time

for _s in (sys.stdout, sys.stderr):
    try:
        _s.reconfigure(encoding="utf-8")
    except Exception:
        pass

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(os.path.dirname(HERE))
SOURCES = os.path.join(PROJECT, "data", "3d", "sources")
OUT = os.path.join(HERE, "idol-out")
DINOV3 = "facebook/dinov3-vith16plus-pretrain-lvd1689m"


def main():
    from huggingface_hub import hf_hub_download
    from huggingface_hub.errors import GatedRepoError, LocalEntryNotFoundError

    try:
        hf_hub_download(DINOV3, "config.json")
    except (GatedRepoError, LocalEntryNotFoundError, OSError) as e:
        print(
            "No se puede descargar DINOv3: falta aceptar su licencia o iniciar sesión.\n"
            f"  1. Entra en https://huggingface.co/{DINOV3} con tu cuenta y solicita acceso.\n"
            "  2. Cuando Meta lo apruebe, ejecuta:  tools\\3d\\.venv\\Scripts\\hf auth login\n"
            "  3. Vuelve a lanzar este script.\n"
            f"({type(e).__name__})"
        )
        return 2

    from idol import IdolPipeline

    images = sys.argv[1:] or sorted(os.path.join(SOURCES, f) for f in os.listdir(SOURCES) if f.endswith(".webp"))
    os.makedirs(OUT, exist_ok=True)
    t = time.time()
    pipeline = IdolPipeline.from_pretrained(
        "speridlabs/idol",
        image_encoders={"flux2_vae": "black-forest-labs/FLUX.2-klein-4B"},
    )
    print(f"Idol cargado en {time.time() - t:.1f} s")
    for path in images:
        t = time.time()
        name = os.path.splitext(os.path.basename(path))[0]
        out = pipeline(path, mode="real", seed=42)
        out.gaussian.save_ply(os.path.join(OUT, name + ".ply"))
        out.preprocessed_image.save(os.path.join(OUT, name + "_input.png"))
        print(f"{name}: {time.time() - t:.1f} s")
    return 0


if __name__ == "__main__":
    sys.exit(main())
