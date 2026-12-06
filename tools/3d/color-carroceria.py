"""Ajusta el color de la carrocería de un modelo .glb al de una foto de referencia, sin volver a generarlo.

Toma los píxeles rojos (o del tono que se indique) de la textura base y les da la media y la dispersión de tono,
saturación y brillo que tiene la carrocería en la foto. Lo demás (ruedas, cristales, negros) no se toca.
Reescribe el .glb con la textura nueva; opcionalmente reduce las texturas a un tamaño máximo.

  python tools/3d/color-carroceria.py entrada.glb foto.png salida.glb [--tono 0] [--max-tex 2048]
"""
import argparse, io, json, struct
import numpy as np
from PIL import Image, ImageFilter

def hsv(a):
    return np.asarray(Image.fromarray(a).convert('HSV')).astype(np.float32)

def mascara(h, s, v, tono):
    d = np.minimum(np.abs(h - tono), 256 - np.abs(h - tono))  # distancia de tono (0-255, circular)
    return np.clip(1 - (d - 12) / 10, 0, 1) * np.clip((s - 60) / 40, 0, 1) * np.clip((v - 40) / 30, 0, 1)

def ajustar(tex, foto, tono, quitar=0):
    th, fh = hsv(tex), hsv(np.asarray(foto.convert('RGB')))
    mt = mascara(th[..., 0], th[..., 1], th[..., 2], tono)
    mf = mascara(fh[..., 0], fh[..., 1], fh[..., 2], tono) > 0.5
    out = th.copy()
    sel = mt > 0.5
    for c in (1, 2):  # saturación y brillo: misma media y dispersión que la foto
        a, b = th[..., c][sel], fh[..., c][mf]
        nuevo = (th[..., c] - a.mean()) / (a.std() + 1e-6) * b.std() + b.mean()
        out[..., c] = th[..., c] * (1 - mt) + np.clip(nuevo, 0, 255) * mt
    # tono: se desplaza la media circular
    dt = ((fh[..., 0][mf] - tono + 128) % 256 - 128).mean() - ((th[..., 0][sel] - tono + 128) % 256 - 128).mean()
    out[..., 0] = (th[..., 0] + dt * mt) % 256
    if quitar:
        # reflejos horneados: franjas claras y poco saturadas, estrechas, rodeadas de pintura -> pintura
        k = 2 * quitar + 1
        zona = Image.fromarray((sel * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(k)).filter(ImageFilter.MinFilter(k))
        zona = np.asarray(zona) > 127
        refl = zona & ~sel & (th[..., 2] > 150) & (th[..., 1] < 110)
        s_obj = out[..., 1][sel].mean(); v_obj = out[..., 2][sel].mean()
        out[..., 0][refl] = np.median(out[..., 0][sel])
        out[..., 1][refl] = s_obj * 0.85
        out[..., 2][refl] = np.minimum(255, v_obj * 1.25)
        print(f'reflejos quitados: {refl.mean() * 100:.1f} % de la textura')
    rgb = Image.fromarray(out.astype(np.uint8), 'HSV').convert('RGB')
    ajustar.mascara = np.clip(mt + (refl if quitar else 0), 0, 1)
    return rgb, int(sel.mean() * 100)

def main():
    p = argparse.ArgumentParser()
    p.add_argument('entrada'); p.add_argument('foto'); p.add_argument('salida')
    p.add_argument('--tono', type=float, default=0); p.add_argument('--max-tex', type=int, default=0)
    p.add_argument('--rugosidad-pintura', type=float, default=None, help='rugosidad (0-1) de la pintura; Tripo la deja casi en espejo')
    p.add_argument('--quitar-brillos', type=int, default=0, help='radio en texels de las franjas de reflejo que se repintan (0 = no)')
    a = p.parse_args()
    f = open(a.entrada, 'rb').read()
    jl = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + jl]); b0 = 20 + jl + 8
    vistas = [f[b0 + bv.get('byteOffset', 0): b0 + bv.get('byteOffset', 0) + bv['byteLength']] for bv in j['bufferViews']]
    base = j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
    imr = j['textures'][j['materials'][0]['pbrMetallicRoughness']['metallicRoughnessTexture']['index']]['source'] if 'metallicRoughnessTexture' in j['materials'][0]['pbrMetallicRoughness'] else None
    orden = [base] + [k for k in range(len(j['images'])) if k != base]   # la base primero: da la máscara de pintura
    for k in orden:
        im = j['images'][k]
        img = Image.open(io.BytesIO(vistas[im['bufferView']]))
        if k == imr and a.rugosidad_pintura is not None:
            m = np.asarray(img.convert('RGB')).astype(np.float32)
            mk = np.asarray(Image.fromarray((ajustar.mascara * 255).astype(np.uint8)).resize(m.shape[1::-1])) / 255.0
            m[..., 1] = m[..., 1] * (1 - mk) + a.rugosidad_pintura * 255 * mk
            img = Image.fromarray(m.clip(0, 255).astype(np.uint8)); print(f'rugosidad de la pintura -> {a.rugosidad_pintura}')
        if k == base:
            img, pct = ajustar(np.asarray(img.convert('RGB')), Image.open(a.foto), a.tono, a.quitar_brillos)
            print(f'textura base ajustada ({pct} % de píxeles de carrocería)')
        if a.max_tex and max(img.size) > a.max_tex:
            img = img.resize((a.max_tex, a.max_tex), Image.LANCZOS)
        buf = io.BytesIO()
        if im.get('mimeType') == 'image/png': img.save(buf, 'PNG', optimize=True)
        else: img.convert('RGB').save(buf, 'JPEG', quality=90)
        vistas[im['bufferView']] = buf.getvalue()
    datos, off = bytearray(), 0
    for bv, v in zip(j['bufferViews'], vistas):
        bv['byteOffset'] = len(datos); bv['byteLength'] = len(v); datos += v
        datos += b'\0' * (-len(datos) % 4)
    j['buffers'] = [{'byteLength': len(datos)}]
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    total = 12 + 8 + len(js) + 8 + len(datos)
    with open(a.salida, 'wb') as o:
        o.write(struct.pack('<4sII', b'glTF', 2, total))
        o.write(struct.pack('<I4s', len(js), b'JSON')); o.write(js)
        o.write(struct.pack('<I4s', len(datos), b'BIN\0')); o.write(datos)
    print(f'{a.salida}: {total / 1e6:.1f} MB')

if __name__ == '__main__':
    main()
