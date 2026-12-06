"""Pinta un modelo .glb con las fotos de referencia del coche, cada una sobre las caras que la miran de frente.

Pensado para los coches de portada: Tripo da buena forma pero inventa la textura de cada lado. Aquí cada cara
toma el color de la foto que la ve más de frente (lateral, frontal, cenital, inferior), con prueba de visibilidad
(no se pinta lo que esa vista no ve, p. ej. bajo el alerón) y fundido en los bordes. Lo que ninguna foto cubre
(la trasera si no hay vista trasera pura) conserva la textura original.

Convenciones (las de data/3d/refs/<coche>/): modelo con el largo en X, el alto en Y y el ancho en Z; el morro se
deduce por la geometría (el alerón, lo más alto, está detrás). Fotos con fondo blanco:
  lateral   costado derecho, morro a la derecha        (el izquierdo se pinta con la misma foto reflejada)
  frontal   de frente
  cenital   desde arriba, morro a la izquierda
  inferior  desde abajo (coche volcado), morro a la izquierda; el texto del chasis se lee al derecho

  python tools/3d/proyectar-vistas.py entrada.glb carpeta-de-fotos salida.glb [--sin cenital]
"""
import argparse, io, json, os, struct
import numpy as np
from PIL import Image, ImageChops, ImageOps

def leer(ruta):
    f = open(ruta, 'rb').read()
    jl = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + jl]); b0 = 20 + jl + 8
    return j, [f[b0 + bv.get('byteOffset', 0): b0 + bv.get('byteOffset', 0) + bv['byteLength']] for bv in j['bufferViews']]

def acc(j, vistas, i):
    a = j['accessors'][i]; v = vistas[a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    x = np.frombuffer(v, dtype=dt, count=a['count'] * n, offset=a.get('byteOffset', 0))
    return x.reshape(-1, n) if n > 1 else x

def escribir(j, vistas, ruta):
    datos = bytearray()
    for bv, v in zip(j['bufferViews'], vistas):
        bv['byteOffset'] = len(datos); bv['byteLength'] = len(v); datos += v; datos += b'\0' * (-len(datos) % 4)
    j['buffers'] = [{'byteLength': len(datos)}]
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    total = 28 + len(js) + len(datos)
    with open(ruta, 'wb') as o:
        o.write(struct.pack('<4sII', b'glTF', 2, total)); o.write(struct.pack('<I4s', len(js), b'JSON')); o.write(js)
        o.write(struct.pack('<I4s', len(datos), b'BIN\0')); o.write(datos)
    return total

def foto(ruta, espejo=False, umbral=30):
    im = Image.open(ruta).convert('RGB')
    if espejo: im = ImageOps.mirror(im)
    m = ImageChops.difference(im, Image.new('RGB', im.size, (255, 255, 255))).convert('L').point(lambda v: 255 if v > umbral else 0)
    caja = m.getbbox()
    return np.asarray(im.crop(caja)).astype(np.float32), np.asarray(m.crop(caja)) > 0

def main():
    p = argparse.ArgumentParser()
    p.add_argument('entrada'); p.add_argument('fotos'); p.add_argument('salida')
    p.add_argument('--sin', nargs='*', default=[], help='vistas que no se usan (lateral, izquierda, frontal, cenital, inferior)')
    p.add_argument('--inicio', type=float, default=0.6, help='a partir de qué coseno (cara-vista) se empieza a pintar')
    p.add_argument('--pleno', type=float, default=0.85, help='coseno a partir del cual la foto sustituye del todo')
    a = p.parse_args()
    j, vistas = leer(a.entrada)
    prim = j['meshes'][0]['primitives'][0]
    P = acc(j, vistas, prim['attributes']['POSITION']); UV = acc(j, vistas, prim['attributes']['TEXCOORD_0'])
    I = acc(j, vistas, prim['indices']).reshape(-1, 3).astype(np.int64)
    mn, mx = P.min(0), P.max(0); ext = mx - mn
    A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    n = np.cross(B - A, C - A); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    x = P[:, 0]; morro = 1.0 if P[x > mx[0] - 0.2 * ext[0], 1].max() < P[x < mn[0] + 0.2 * ext[0], 1].max() else -1.0
    print('morro en', '+X' if morro > 0 else '-X')
    nx = lambda q: (q[..., 0] - mn[0]) / ext[0]; ny = lambda q: (q[..., 1] - mn[1]) / ext[1]; nz = lambda q: (q[..., 2] - mn[2]) / ext[2]
    fx = (lambda q: nx(q)) if morro > 0 else (lambda q: 1 - nx(q))   # 0 = trasera, 1 = morro
    dx = lambda q: q[..., 0] * morro                                   # crece hacia el morro
    # derecha del coche = adelante x arriba
    derecha = np.cross([morro, 0, 0], [0, 1, 0]); sz = derecha[2]
    fz = (lambda q: nz(q)) if sz > 0 else (lambda q: 1 - nz(q))        # 0 = izquierda, 1 = derecha
    dz = lambda q: q[..., 2] * sz                                      # crece hacia la derecha
    # cada vista: dirección hacia la cámara, (u, v) en la foto y profundidad (mayor = más cerca de la cámara)
    V = {
        'lateral':  ([0, 0, sz],   lambda q: (fx(q), 1 - ny(q)),      lambda q: dz(q),       'lateral.jpg', False),
        'izquierda':([0, 0, -sz],  lambda q: (1 - fx(q), 1 - ny(q)),  lambda q: -dz(q),      'lateral.jpg', True),
        'frontal':  ([morro, 0, 0],lambda q: (1 - fz(q), 1 - ny(q)),  lambda q: dx(q),       'frontal.jpg', False),
        'cenital':  ([0, 1, 0],    lambda q: (1 - fx(q), 1 - fz(q)),  lambda q: q[..., 1],   'cenital.jpg', False),
        'inferior': ([0, -1, 0],   lambda q: (1 - fx(q), fz(q)),      lambda q: -q[..., 1],  'inferior.jpg', False),
    }
    V = {k: v for k, v in V.items() if k not in a.sin and os.path.exists(os.path.join(a.fotos, v[3]))}
    pbr = j['materials'][0]['pbrMetallicRoughness']
    ib = j['textures'][pbr['baseColorTexture']['index']]['source']
    base = np.asarray(Image.open(io.BytesIO(vistas[j['images'][ib]['bufferView']])).convert('RGB')).astype(np.float32)
    T = base.shape[0]; R = 384  # resolución del mapa de profundidad
    pintado = np.zeros(base.shape[:2], bool)
    datos = {}
    for k, (d, uvf, depf, arch, esp) in V.items():
        img, mask = foto(os.path.join(a.fotos, arch), esp)
        u, v = uvf(P); dep = depf(P)
        gx = np.clip((u * (R - 1)).astype(int), 0, R - 1); gy = np.clip((v * (R - 1)).astype(int), 0, R - 1)
        zb = np.full((R, R), -np.inf, np.float32); np.maximum.at(zb, (gy, gx), dep.astype(np.float32))
        # cierra huecos del mapa (vértices dispersos): máximo en vecindad 3x3
        pad = np.pad(zb, 1, constant_values=-np.inf)
        zb = np.max(np.stack([pad[i:i + R, jj:jj + R] for i in range(3) for jj in range(3)]), 0)
        datos[k] = (np.array(d, float), uvf, depf, img, mask, zb)
    dirs = np.stack([datos[k][0] for k in datos]); claves = list(datos)
    cos = n @ dirs.T; mejor = cos.argmax(1); cmax = cos.max(1)
    peso = np.clip((cmax - a.inicio) / (a.pleno - a.inicio), 0, 1)
    tol = 0.012 * float(ext.max())
    cuenta = {k: 0 for k in claves}
    for t in np.nonzero(peso > 0)[0]:
        k = claves[mejor[t]]; d, uvf, depf, img, mask, zb = datos[k]
        uv = UV[I[t]] * (T - 1); q = P[I[t]]
        x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
        if x1 - x0 > 64 or y1 - y0 > 64: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); pts = np.stack([xs.ravel(), ys.ravel()], 1) + 0.5
        v0, v1 = uv[1] - uv[0], uv[2] - uv[0]; det = v0[0] * v1[1] - v0[1] * v1[0]
        if abs(det) < 1e-9: continue
        r = pts - uv[0]; l1 = (r[:, 0] * v1[1] - r[:, 1] * v1[0]) / det; l2 = (v0[0] * r[:, 1] - v0[1] * r[:, 0]) / det; l0 = 1 - l1 - l2
        ok = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
        if not ok.any(): continue
        pos = l0[ok, None] * q[0] + l1[ok, None] * q[1] + l2[ok, None] * q[2]
        pu, pv = uvf(pos); dep = depf(pos)
        gx = np.clip((pu * (R - 1)).astype(int), 0, R - 1); gy = np.clip((pv * (R - 1)).astype(int), 0, R - 1)
        h, w = img.shape[:2]
        ix = np.clip((pu * (w - 1)).round().astype(int), 0, w - 1); iy = np.clip((pv * (h - 1)).round().astype(int), 0, h - 1)
        vis = (dep >= zb[gy, gx] - tol) & mask[iy, ix]
        if not vis.any(): continue
        px = np.clip(pts[ok, 0].astype(int), 0, T - 1); py = np.clip(pts[ok, 1].astype(int), 0, T - 1)
        # reflejos de luz de la foto (blanco poco saturado) sobre pintura de color en el modelo: no se copian
        fc = img[iy, ix]; oc = base[py, px]
        sat = lambda c: (c.max(1) - c.min(1)) / (c.max(1) + 1e-6)
        brillo = (fc.max(1) > 205) & (sat(fc) < 0.3) & (sat(oc) > 0.35)
        vis &= ~brillo
        if not vis.any(): continue
        px, py = px[vis], py[vis]
        base[py, px] = base[py, px] * (1 - peso[t]) + img[iy[vis], ix[vis]] * peso[t]
        pintado[py, px] = True
        cuenta[k] += int(vis.sum())
    print('texels pintados por vista:', cuenta)
    # costuras: se extiende lo pintado 4 texels hacia fuera para que el filtrado del visor no mezcle bordes viejos
    for _ in range(4):
        borde = ~pintado
        suma = np.zeros_like(base); cnt = np.zeros(pintado.shape, np.float32)
        for dy, dx_ in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            m = np.roll(pintado, (dy, dx_), (0, 1)); suma += np.roll(base, (dy, dx_), (0, 1)) * m[..., None]; cnt += m
        nuevo = borde & (cnt > 0)
        base[nuevo] = suma[nuevo] / cnt[nuevo][:, None]; pintado |= nuevo
    buf = io.BytesIO(); Image.fromarray(base.clip(0, 255).astype(np.uint8)).save(buf, 'JPEG', quality=92)
    vistas[j['images'][ib]['bufferView']] = buf.getvalue(); j['images'][ib]['mimeType'] = 'image/jpeg'
    print(f'{a.salida}: {escribir(j, vistas, a.salida) / 1e6:.1f} MB')

if __name__ == '__main__':
    main()
