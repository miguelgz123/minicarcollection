# Generador de modelos 3D (piloto, aparcado)

> **Splat de portada a `.spz` (6 dic 2026, A9):** `node tools/3d/ply-a-spz.mjs <entrada.ply> <salida.spz> [umbral_alfa=5]` comprime un splat `.ply` de Idol al formato SPZ que lee el expositor (F50: de 17,8 MB a 2,65 MB, mismas gaussianas visibles). Solo Node, no toca `.venv` ni sobrescribe nada.

> **Estado (1 dic 2026): aparcado.** La calidad desde una sola foto no es suficiente y no existe una
> biblioteca de modelos hechos (ver `docs/auditoria-diseno.md`, sección 5). El bloque 3D de la app está
> oculto; para verlo, arranca con la variable de entorno `FEATURE_3D=1` y el generador en marcha.

Convierte **una foto recortada** de un coche en un modelo `.glb` con [TripoSR](https://github.com/VAST-AI-Research/TripoSR)
(MIT, Tripo AI & Stability AI), en la GPU local. Probado en una RTX 3060 de 12 GB: unos 4 GB de VRAM y
unos 12 s por coche con la rejilla de malla a 320 (`RESOLUTION` en `worker.py`) y el postproceso.

La cara que no sale en la foto y los bajos **los inventa el modelo**. Es un piloto para valorar la calidad.

## Cómo funciona con la app

1. En «Mi coche», el botón «Generar modelo 3D» deja la foto recortada en `data/3d/jobs/<id>.webp`.
2. `worker.py --watch` la recoge, guarda la foto en `data/3d/sources/`, genera `data/3d/models/<id>.glb` y borra el trabajo.
   Tras generar la malla, `postprocess.py` la hace simétrica y la nivela, y `worker.py` la suaviza y corrige el color.
3. La app sirve el modelo en `/modelo/<id>` y lo muestra con `<model-viewer>`.

Para rehacer todos los modelos tras cambiar el generador, sin pasar por la app: `npm run 3d:redo`.

Arrancar el generador (debe estar en marcha para que los modelos se generen):

```
npm run 3d:worker
```

## Instalación desde cero (Windows, Python 3.11, GPU NVIDIA)

```
cd tools/3d
git clone --depth 1 https://github.com/VAST-AI-Research/TripoSR.git
python -m venv .venv
.venv\Scripts\python -m pip install torch --index-url https://download.pytorch.org/whl/cu124
.venv\Scripts\python -m pip install omegaconf einops "transformers>=4.35,<5" trimesh huggingface-hub PyMCubes Pillow imageio scipy
```

Ocupa unos 6 GB (PyTorch con CUDA) más 1,6 GB de pesos, que se descargan solos de Hugging Face la primera vez.

Dos cambios en el código clonado, para no tener que compilar nada:

- `TripoSR/tsr/models/isosurface.py`: se sustituye `from torchmcubes import marching_cubes` por una función
  equivalente con **PyMCubes** que devuelve los vértices en orden (z, y, x):

  ```python
  import mcubes

  def marching_cubes(level, iso):
      verts, tris = mcubes.marching_cubes(level.detach().cpu().numpy(), iso)
      verts = torch.from_numpy(np.ascontiguousarray(verts[:, ::-1]).astype(np.float32))
      return verts, torch.from_numpy(tris.astype(np.int64))
  ```

- `TripoSR/tsr/utils.py`: `import rembg` pasa a ser opcional (`try/except ImportError`), porque las fotos ya
  llegan recortadas desde el navegador.

`TripoSR/` y `.venv/` no se versionan.
