"""Pinta los bajos de un modelo .glb con la foto inferior del coche (y opcionalmente el techo con la cenital).

El modelo debe estar con el largo en X, el ancho en Z y el alto en Y (como los entrega Tripo). El morro del modelo
se deduce por la geometría (el alerón, lo más alto, está detrás); la foto inferior debe tener el morro a la
izquierda, tomada desde abajo (el texto del chasis se lee al derecho). Se comprueba por la silueta. Solo se tocan las caras que
miran hacia abajo en la parte baja del coche; el resto de la textura queda igual. En esas caras la pieza pasa a
plástico mate (metalicidad 0, rugosidad alta).

  python tools/3d/proyectar-bajos.py entrada.glb cenital.jpg inferior.jpg salida.glb [--informe carpeta]   (la cenital no se usa ahora; se deja por compatibilidad)
"""
import argparse, io, json, struct
import numpy as np
from PIL import Image, ImageChops, ImageFilter

def leer(ruta):
    f = open(ruta, 'rb').read()
    jl = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + jl]); b0 = 20 + jl + 8
    vistas = [f[b0 + bv.get('byteOffset', 0): b0 + bv.get('byteOffset', 0) + bv['byteLength']] for bv in j['bufferViews']]
    return j, vistas

def acc(j, vistas, i):
    a = j['accessors'][i]; v = vistas[a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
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

def recorte(ruta, umbral=30):
    im = Image.open(ruta).convert('RGB')
    m = ImageChops.difference(im, Image.new('RGB', im.size, (255, 255, 255))).convert('L').point(lambda v: 255 if v > umbral else 0)
    caja = m.getbbox()
    return np.asarray(im.crop(caja)).astype(np.float32), np.asarray(m.crop(caja)) > 0

ORIENT = {'tal cual': lambda a: a, 'espejo L': lambda a: a[:, ::-1], 'espejo W': lambda a: a[::-1, :], 'girada': lambda a: a[::-1, ::-1]}

def muestrear(img, u, w):
    """u: 0..1 a lo largo (columnas), w: 0..1 a lo ancho (filas)."""
    h, wd = img.shape[:2]
    x = np.clip((u * (wd - 1)).round().astype(int), 0, wd - 1); y = np.clip((w * (h - 1)).round().astype(int), 0, h - 1)
    return img[y, x]

def main():
    p = argparse.ArgumentParser()
    p.add_argument('entrada'); p.add_argument('cenital'); p.add_argument('inferior'); p.add_argument('salida')
    p.add_argument('--informe', default=None)
    p.add_argument('--inclinacion', type=float, default=-0.6, help='componente Y máxima de la normal de las caras que se pintan (-0.6: solo las que miran claramente abajo)')
    p.add_argument('--cristales', action='store_true', help='oscurece los cristales (claros y sin color en la parte alta) a gris ahumado, como en las fotos reales')
    p.add_argument('--altura', type=float, default=0.35, help='fracción de la altura del coche, desde abajo, en la que se pintan caras')
    a = p.parse_args()
    j, vistas = leer(a.entrada)
    prim = j['meshes'][0]['primitives'][0]
    P = acc(j, vistas, prim['attributes']['POSITION']); UV = acc(j, vistas, prim['attributes']['TEXCOORD_0'])
    I = acc(j, vistas, prim['indices']).reshape(-1, 3).astype(np.int64)
    mn, mx = P.min(0), P.max(0); H = mx[1] - mn[1]
    A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    n = np.cross(B - A, C - A); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12; cen = (A + B + C) / 3
    U = lambda q: (q[..., 0] - mn[0]) / (mx[0] - mn[0]); W = lambda q: (q[..., 2] - mn[2]) / (mx[2] - mn[2])
    pbr = j['materials'][0]['pbrMetallicRoughness']
    ib = j['textures'][pbr['baseColorTexture']['index']]['source']; imr = j['textures'][pbr['metallicRoughnessTexture']['index']]['source']
    base = np.asarray(Image.open(io.BytesIO(vistas[j['images'][ib]['bufferView']])).convert('RGB')).copy()
    mr = np.asarray(Image.open(io.BytesIO(vistas[j['images'][imr]['bufferView']])).convert('RGB')).copy()
    T = base.shape[0]

    # 1) Orientación por la geometría: el alerón (lo más alto) está detrás. Las fotos cenital e inferior deben
    #    tener el morro a la izquierda (como las de data/3d/refs). Vista desde abajo: la fila de arriba de la foto
    #    es el lado izquierdo del coche. Con el morro en +X, la izquierda es -Z (y al revés con el morro en -X).
    x = P[:, 0]; L = mx[0] - mn[0]
    alto_menos = P[x < mn[0] + 0.2 * L, 1].max(); alto_mas = P[x > mx[0] - 0.2 * L, 1].max()
    morro_mas = alto_mas < alto_menos
    bajo = 'espejo L' if morro_mas else 'espejo W'
    print('morro del modelo en', '+X' if morro_mas else '-X', f'(altura detrás {max(alto_menos, alto_mas):.3f}, delante {min(alto_menos, alto_mas):.3f}) -> bajos:', bajo)

    # 2) Comprobación: la silueta de la foto inferior debe cubrir los bajos del modelo.
    inf_img, inf_mask = recorte(a.inferior)
    abajo = (n[:, 1] < a.inclinacion) & (cen[:, 1] < mn[1] + a.altura * H)
    dentro = muestrear(ORIENT[bajo](inf_mask.astype(np.float32)), U(cen[abajo]), W(cen[abajo])).mean()
    print(f'caras de los bajos dentro de la silueta de la foto: {dentro:.0%}')
    inf = ORIENT[bajo](inf_img)
    # Solo cuenta lo que es coche en la foto: silueta erosionada (sin el halo del borde) y sin los píxeles claros y
    # sin color (fondo blanco y sombras grises que se cuelan en los costados).
    mx_c = inf.max(-1); sat_c = (mx_c - inf.min(-1)) / (mx_c + 1e-6)
    sil = np.asarray(Image.fromarray((ORIENT[bajo](inf_mask) * 255).astype(np.uint8)).filter(ImageFilter.MinFilter(9))) > 0
    vale = sil & ~((mx_c > 150) & (sat_c < 0.25))

    # 3) Rasterizar en la textura cada cara de los bajos y pintarla con la foto inferior.
    pintados = 0
    for t in np.nonzero(abajo)[0]:
        uv = UV[I[t]] * (T - 1); q = P[I[t]]
        x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
        if x1 - x0 > 64 or y1 - y0 > 64: continue
        xs, ys = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); pts = np.stack([xs.ravel(), ys.ravel()], 1) + 0.5
        v0, v1 = uv[1] - uv[0], uv[2] - uv[0]; d = v0[0] * v1[1] - v0[1] * v1[0]
        if abs(d) < 1e-9: continue
        r = pts - uv[0]; l1 = (r[:, 0] * v1[1] - r[:, 1] * v1[0]) / d; l2 = (v0[0] * r[:, 1] - v0[1] * r[:, 0]) / d; l0 = 1 - l1 - l2
        ok = (l0 >= -0.02) & (l1 >= -0.02) & (l2 >= -0.02)
        if not ok.any(): continue
        pos = l0[ok, None] * q[0] + l1[ok, None] * q[1] + l2[ok, None] * q[2]
        px = np.clip(pts[ok, 0].astype(int), 0, T - 1); py = np.clip(pts[ok, 1].astype(int), 0, T - 1)
        si = muestrear(vale, U(pos), W(pos))
        if not si.any(): continue
        px, py, pos = px[si], py[si], pos[si]
        base[py, px] = muestrear(inf, U(pos), W(pos)).astype(np.uint8)
        mr[py, px, 1] = 215; mr[py, px, 2] = 0   # rugosidad alta, sin metal
        pintados += int(si.sum())
    print('texels pintados en los bajos:', pintados)

    # 4) Cristales: en la parte alta del coche (sin los extremos, donde están faros y pilotos), lo claro y sin color
    #    pasa a gris ahumado, conservando las variaciones; acabado de cristal pulido.
    if a.cristales:
        L = mx[0] - mn[0]
        alto = (cen[:, 1] > mn[1] + 0.55 * H) & (cen[:, 0] > mn[0] + 0.12 * L) & (cen[:, 0] < mx[0] - 0.12 * L)
        hechos = 0
        for t in np.nonzero(alto)[0]:
            uv = UV[I[t]] * (T - 1)
            x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
            if x1 - x0 > 64 or y1 - y0 > 64: continue
            xs, ys = np.meshgrid(np.arange(max(x0, 0), min(x1, T - 1) + 1), np.arange(max(y0, 0), min(y1, T - 1) + 1))
            c = base[ys, xs].astype(np.float32); mxc = c.max(-1); sat = (mxc - c.min(-1)) / (mxc + 1e-6)
            m = (mxc > 140) & (sat < 0.22)
            if not m.any(): continue
            lum = c.mean(-1, keepdims=True) / 255.0
            vidrio = np.array([58, 62, 70], np.float32) * (0.75 + 0.6 * lum)   # gris ahumado con algo del reflejo original
            c[m] = vidrio[m]
            base[ys, xs] = c.clip(0, 255).astype(np.uint8)
            sub = mr[ys, xs]; sub[..., 1][m] = 20; sub[..., 2][m] = 0; mr[ys, xs] = sub
            hechos += int(m.sum())
        print('texels de cristal oscurecidos:', hechos)

    for k, img in ((ib, base), (imr, mr)):
        buf = io.BytesIO(); Image.fromarray(img).save(buf, 'JPEG', quality=90); vistas[j['images'][k]['bufferView']] = buf.getvalue()
        j['images'][k]['mimeType'] = 'image/jpeg'
    print(f'{a.salida}: {escribir(j, vistas, a.salida) / 1e6:.1f} MB')
    if a.informe:
        Image.fromarray(inf.astype(np.uint8)).save(f'{a.informe}/bajos-orientados.png')

if __name__ == '__main__':
    main()
