"""Mejora la malla que sale de TripoSR aprovechando lo que sabemos de antemano: es un coche.

1. Un coche es simétrico. Se busca su plano de simetría y se reconstruye el lado que la foto no
   enseñaba (blando, desvaído) como espejo del lado que sí se veía.
2. Con ese plano y el eje largo se endereza el coche: ruedas abajo y morro alineado, aunque la foto
   estuviera hecha desde arriba y el modelo saliera inclinado.

Si no se encuentra una simetría clara (no parece un coche, o la reconstrucción es mala), la malla se
devuelve tal cual.
"""
import numpy as np
import trimesh
from scipy.spatial import cKDTree

CAMERA = np.array([0.0, 0.0, -1.0])  # dónde estaba la cámara de la foto, en el sistema de la malla
MAX_ASYMMETRY = 0.03  # error medio de simetría admitido, relativo a la diagonal del coche


def _mirror_error(points, tree, normal, offset):
    d = points @ normal - offset
    mirrored = points - 2.0 * d[:, None] * normal
    dist, _ = tree.query(mirrored)
    return float(np.mean(np.sort(dist)[: int(len(dist) * 0.9)]))  # se ignora el 10 % peor


def find_symmetry(vertices, rng):
    """Devuelve (eje largo, normal del plano de simetría, desplazamiento, error relativo)."""
    center = vertices.mean(axis=0)
    p = vertices - center
    diag = float(np.linalg.norm(p.max(axis=0) - p.min(axis=0)))
    _, vecs = np.linalg.eigh(np.cov(p.T))
    length, a, b = vecs[:, 2], vecs[:, 0], vecs[:, 1]
    sample = p[rng.choice(len(p), size=min(6000, len(p)), replace=False)]
    tree = cKDTree(sample)

    best = (np.inf, None, 0.0)
    for theta in np.linspace(0.0, np.pi, 72, endpoint=False):  # el plano contiene al eje largo
        n = np.cos(theta) * a + np.sin(theta) * b
        for off in np.linspace(-0.06, 0.06, 7) * diag:
            e = _mirror_error(sample, tree, n, off)
            if e < best[0]:
                best = (e, n, off)
    err, n, off = best
    step_n, step_o = 0.05, 0.01 * diag
    for _ in range(300):  # ajuste fino: el eje largo de la nube no es exacto
        cand = n + rng.normal(scale=step_n, size=3)
        cand /= np.linalg.norm(cand)
        cand_off = off + rng.normal(scale=step_o)
        e = _mirror_error(sample, tree, cand, cand_off)
        if e < err:
            err, n, off = e, cand, cand_off
        else:
            step_n *= 0.992
            step_o *= 0.992
    return center, length, n, off, err / diag


def _saturation(colors):
    if len(colors) == 0:
        return 0.0
    rgb = colors[:, :3].astype(np.float32)
    return float((rgb.max(axis=1) - rgb.min(axis=1)).mean())


def improve(mesh, seed=0):
    """Devuelve (malla, info). info['symmetric'] dice si se pudo aplicar la simetría."""
    rng = np.random.default_rng(seed)
    v = np.asarray(mesh.vertices, dtype=np.float64)
    colors = np.asarray(mesh.visual.vertex_colors).copy()
    center, length, n, off, err = find_symmetry(v, rng)
    info = {"asymmetry": round(err, 4), "symmetric": False}
    if err > MAX_ASYMMETRY:
        return mesh, info

    # Ejes del coche: x = largo, y = arriba, z = lateral (el plano de simetría es z = 0).
    up = np.cross(n, length)
    up /= np.linalg.norm(up)
    if up[1] < 0:  # TripoSR entrega el coche más o menos de pie con +Y hacia arriba
        up = -up
    length = np.cross(up, n)
    length /= np.linalg.norm(length)
    p = v - center
    local = np.stack([p @ length, p @ up, p @ n - off], axis=1)

    # El lado bueno es el que salía en la foto. En el sistema en que TripoSR entrega la malla, la cámara
    # de la foto está en -Z mirando hacia +Z; el lado bueno es el que da hacia ella.
    facing = float(n @ CAMERA)
    if abs(facing) < 0.15:
        # Foto casi de frente o de culo: los dos lados se ven igual; se queda el de color más vivo.
        pos, neg = local[:, 2] > 0, local[:, 2] < 0
        facing = _saturation(colors[pos]) - _saturation(colors[neg])
    if facing < 0:
        local[:, 2] *= -1.0
        faces = np.asarray(mesh.faces)[:, ::-1]
    else:
        faces = np.asarray(mesh.faces)
    info["facing"] = round(float(n @ CAMERA), 2)

    # Se conserva solo ese lado; el borde se lleva al plano para que las dos mitades encajen.
    seam = float(np.linalg.norm(local.max(axis=0) - local.min(axis=0))) / 220.0
    keep_faces = (local[faces][:, :, 2] >= -1e-9).all(axis=1)
    faces = faces[keep_faces]
    used = np.unique(faces)
    remap = -np.ones(len(local), dtype=np.int64)
    remap[used] = np.arange(len(used))
    half_v, half_c, faces = local[used], colors[used], remap[faces]
    half_v[half_v[:, 2] < seam, 2] = 0.0

    mirror_v = half_v * np.array([1.0, 1.0, -1.0])
    out = trimesh.Trimesh(
        vertices=np.vstack([half_v, mirror_v]),
        faces=np.vstack([faces, faces[:, ::-1] + len(half_v)]),
        vertex_colors=np.vstack([half_c, half_c]),
        process=False,
    )
    out.merge_vertices()
    out.remove_unreferenced_vertices()
    # Apoyado en el suelo y centrado: así el visor lo encuadra siempre igual.
    lo, hi = out.vertices.min(axis=0), out.vertices.max(axis=0)
    out.apply_translation([-(lo[0] + hi[0]) / 2.0, -lo[1], 0.0])
    info["symmetric"] = True
    return out, info
