"""Vista ortográfica de la textura (sin luces) de un .glb, para ver lo que lleva pintado. Uso: glb vista salida.png
vista: derecha | izquierda | arriba | abajo | frente"""
import io, json, struct, sys
import numpy as np
from PIL import Image
f = open(sys.argv[1], 'rb').read(); vista = sys.argv[2]
jl = struct.unpack('<I', f[12:16])[0]; j = json.loads(f[20:20 + jl]); b0 = 20 + jl + 8
def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]
    dt = {5126: np.float32, 5125: np.uint32, 5123: np.uint16}[a['componentType']]
    x = np.frombuffer(f, dt, a['count'] * n, b0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)); return x.reshape(-1, n) if n > 1 else x
pr = j['meshes'][0]['primitives'][0]; P = acc(pr['attributes']['POSITION']); UV = acc(pr['attributes']['TEXCOORD_0']); I = acc(pr['indices']).reshape(-1, 3)
im = j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
bv = j['bufferViews'][im['bufferView']]; tex = np.asarray(Image.open(io.BytesIO(f[b0 + bv['byteOffset']: b0 + bv['byteOffset'] + bv['byteLength']])).convert('RGB')); T = tex.shape[0]
A, B, C = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]; n = np.cross(B - A, C - A); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
cfg = {'derecha': (2, 1, 0, 1), 'izquierda': (2, -1, 0, -1), 'arriba': (1, 1, 0, 2), 'abajo': (1, -1, 0, 2), 'frente': (0, 1, 2, 1)}[vista]
ax, sg, hu, hv = cfg
sel = n[:, ax] * sg > 0.3
# muestreo denso: 6 puntos por cara
bar = np.array([[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6],[.45,.45,.1],[.1,.45,.45]])
q = np.einsum('kb,tbd->tkd', bar, np.stack([A[sel], B[sel], C[sel]], 1)).reshape(-1, 3)
uv = np.einsum('kb,tbd->tkd', bar, np.stack([UV[I[sel, 0]], UV[I[sel, 1]], UV[I[sel, 2]]], 1)).reshape(-1, 2)
col = tex[np.clip((uv[:, 1] * (T - 1)).astype(int), 0, T - 1), np.clip((uv[:, 0] * (T - 1)).astype(int), 0, T - 1)]
mn, mx = P.min(0), P.max(0); W = 900; Hh = int(W * (mx[hv] - mn[hv]) / (mx[hu] - mn[hu]))
u = (q[:, hu] - mn[hu]) / (mx[hu] - mn[hu]); v = 1 - (q[:, hv] - mn[hv]) / (mx[hv] - mn[hv])
if vista == 'izquierda': u = 1 - u
dep = q[:, ax] * sg; order = np.argsort(dep)
out = np.full((Hh, W, 3), 255, np.uint8); x = (u * (W - 1)).astype(int); y = (v * (Hh - 1)).astype(int)
out[y[order], x[order]] = col[order]
Image.fromarray(out).save(sys.argv[3])
