"""Genera un modelo 3D (.glb) a partir de varias vistas del mismo coche con la demo pública de TRELLIS
(Hugging Face Space trellis-community/TRELLIS, modelo de Microsoft con licencia MIT).

  python trellis_vistas.py data/3d/refs/f50 ferrari-f50-2025-jbk56-rosso-barchetta

Sube al servicio las imágenes de la carpeta y guarda el resultado en public/hero3d/<id>.glb.
El cupo sin cuenta es muy corto; con `hf auth login` (cuenta gratuita de Hugging Face) hay más.
"""
import os
import shutil
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(os.path.dirname(HERE))


def main(folder, car_id):
    from gradio_client import Client, handle_file
    from huggingface_hub import get_token

    views = sorted(os.path.join(folder, f) for f in os.listdir(folder)
                   if f.lower().endswith((".png", ".jpg", ".jpeg", ".webp")) and "entrada" not in f)
    print(len(views), "vistas:", ", ".join(os.path.basename(v) for v in views), flush=True)
    c = Client("trellis-community/TRELLIS", verbose=False, token=get_token())
    c.predict(api_name="/start_session")
    t = time.time()
    pre = c.predict(images=[{"image": handle_file(v), "caption": None} for v in views], api_name="/preprocess_images")
    gallery = [{"image": handle_file(p["image"] if isinstance(p, dict) else p[0]), "caption": None} for p in pre]
    out = c.predict(image=None, multiimages=gallery, seed=0, ss_guidance_strength=7.5, ss_sampling_steps=12,
                    slat_guidance_strength=3.0, slat_sampling_steps=12, multiimage_algo="stochastic",
                    mesh_simplify=0.92, texture_size=2048, api_name="/generate_and_extract_glb")
    glb = next(o for o in out[1:] if isinstance(o, str) and o.endswith(".glb"))
    dst = os.path.join(PROJECT, "public", "hero3d", car_id + ".glb")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy(glb, dst)
    print(f"{dst}: {os.path.getsize(dst) / 2**20:.1f} MB, {time.time() - t:.0f} s")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    try:
        main(sys.argv[1], sys.argv[2])
    except Exception as e:
        sys.exit(f"{type(e).__name__}: {str(e)[:300]}")
