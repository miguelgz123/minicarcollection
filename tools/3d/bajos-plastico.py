"""Pasa a plástico negro la base del coche (las caras que miran abajo, en la parte baja), sin tocar la forma.

En los Hot Wheels la base es de plástico negro o gris oscuro. Algunos generadores (Hunyuan 3D) modelan bien el
relieve del chasis pero la pintan del color de la carrocería. Este paso solo cambia el color y el acabado de esos
texels: el tono de la carrocería pasa a gris muy oscuro conservando las variaciones de luz (el relieve se sigue
viendo), y la pieza queda mate y sin metal. No proyecta fotos: el resto de la textura queda igual.

  python tools/3d/bajos-plastico.py entrada.glb salida.glb [--inclinacion -0.5] [--altura 0.35] [--gris 34]
"""
import argparse, importlib.util, io, os
import numpy as np
from PIL import Image

_spec = importlib.util.spec_from_file_location('pb', os.path.join(os.path.dirname(__file__), 'proyectar-bajos.py'))
pb = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(pb)


def nodo_matriz(j):
    """Matriz del nodo que lleva la malla (si la hay), para trabajar en los ejes que ve el visor."""
    for nd in j.get('nodes', []):
        if 'mesh' in nd:
            if 'matrix' in nd:
                return np.array(nd['matrix'], np.float64).reshape(4, 4).T
            M = np.eye(4)
            if 'rotation' in nd:
                x, y, z, w = nd['rotation']
                M[:3, :3] = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                             [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                             [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
            if 'scale' in nd:
                M[:3, :3] = M[:3, :3] * np.array(nd['scale'])
            return M
    return np.eye(4)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('entrada'); p.add_argument('salida')
    p.add_argument('--inclinacion', type=float, default=-0.5, help='componente Y máxima de la normal (caras que miran abajo)')
    p.add_argument('--altura', type=float, default=0.35, help='fracción de la altura, desde abajo, en la que se actúa')
    p.add_argument('--gris', type=float, default=34, help='gris base del plástico (0-255)')
    a = p.parse_args()
    j, vistas = pb.leer(a.entrada)
    M = nodo_matriz(j)
    hechos = 0
    for mesh in j['meshes']:
        for prim in mesh['primitives']:
            P = pb.acc(j, vistas, prim['attributes']['POSITION']).astype(np.float64)
            P = P @ M[:3, :3].T
            UV = pb.acc(j, vistas, prim['attributes']['TEXCOORD_0'])
            I = pb.acc(j, vistas, prim['indices']).reshape(-1, 3).astype(np.int64)
            mn, mx = P.min(0), P.max(0); H = mx[1] - mn[1]
            A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
            n = np.cross(B - A, C - A); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; cen = (A + B + C) / 3
            mat = j['materials'][prim.get('material', 0)]; pbr = mat['pbrMetallicRoughness']
            ib = j['textures'][pbr['baseColorTexture']['index']]['source']
            imr = j['textures'][pbr['metallicRoughnessTexture']['index']]['source'] if 'metallicRoughnessTexture' in pbr else None
            base = np.asarray(Image.open(io.BytesIO(vistas[j['images'][ib]['bufferView']])).convert('RGB')).copy()
            mr = np.asarray(Image.open(io.BytesIO(vistas[j['images'][imr]['bufferView']])).convert('RGB')).copy() if imr is not None else None
            T = base.shape[0]
            abajo = (n[:, 1] < a.inclinacion) & (cen[:, 1] < mn[1] + a.altura * H)
            print(f'caras de la base: {abajo.sum()} de {len(I)}')
            mascara = np.zeros(base.shape[:2], bool)
            for t in np.nonzero(abajo)[0]:
                uv = UV[I[t]] * (T - 1)
                x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
                if x1 - x0 > 96 or y1 - y0 > 96: continue
                xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); pts = np.stack([xs.ravel(), ys.ravel()], 1) + 0.5
                v0, v1 = uv[1] - uv[0], uv[2] - uv[0]; d = v0[0] * v1[1] - v0[1] * v1[0]
                if abs(d) < 1e-9: continue
                r = pts - uv[0]; l1 = (r[:, 0] * v1[1] - r[:, 1] * v1[0]) / d; l2 = (v0[0] * r[:, 1] - v0[1] * r[:, 0]) / d
                ok = (l1 >= -0.02) & (l2 >= -0.02) & (1 - l1 - l2 >= -0.02)
                px = np.clip(pts[ok, 0].astype(int), 0, T - 1); py = np.clip(pts[ok, 1].astype(int), 0, T - 1)
                mascara[py, px] = True
            # Solo lo que tiene el color de la carrocería (rojo saturado); lo negro o gris ya es plástico.
            c = base.astype(np.float32); mxc = c.max(-1); sat = (mxc - c.min(-1)) / (mxc + 1e-6)
            rojo = (c[..., 0] >= c[..., 1]) & (c[..., 0] >= c[..., 2]) & (sat > 0.35) & (mxc > 50)
            m = mascara & rojo
            lum = mxc[m] / 255.0
            g = a.gris * (0.6 + 0.8 * lum)
            base[m] = np.stack([g, g, g * 1.04], -1).clip(0, 255).astype(np.uint8)
            if mr is not None:
                mr[..., 1][m] = 200; mr[..., 2][m] = 0
            hechos += int(m.sum())
            for k, img in ((ib, base), (imr, mr)):
                if k is None: continue
                buf = io.BytesIO(); Image.fromarray(img).save(buf, 'JPEG', quality=92); vistas[j['images'][k]['bufferView']] = buf.getvalue()
                j['images'][k]['mimeType'] = 'image/jpeg'
    print('texels pasados a plástico:', hechos)
    print(f'{a.salida}: {pb.escribir(j, vistas, a.salida) / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
