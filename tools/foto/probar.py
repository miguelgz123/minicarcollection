"""Prueba del reconocimiento por foto: foto -> lo que ve el modelo -> 5 coches del catálogo.

  python tools/foto/probar.py ensayo      # los coches con foto que ya hay en el proyecto
  python tools/foto/probar.py muestra     # trabajo/foto/muestra/ ; si el nombre del archivo empieza por el código
                                          # del cartón o por el id del coche («HKC43 suelto 2.jpg»), se mide el acierto

Necesita data/ia/ (Qwen y llama.cpp, fuera de git). Todo corre en este equipo: no sale ninguna foto.
Cambiar de modelo: variable FOTO_URL con otro servidor compatible (por defecto, el local).
"""
import base64, collections, io, json, math, os, re, sqlite3, subprocess, sys, time, unicodedata, urllib.request
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[2]
IA = ROOT / 'data/ia'
URL = os.environ.get('FOTO_URL', 'http://127.0.0.1:3295')
PROMPT = """This is a photo of a 1:64 diecast toy car, probably Hot Wheels, loose or in its package. Report only what you can see.
- toy_number: the 5-character product code printed on the package (like HKC43 or JBK56), or "" if you cannot read it. Never guess it.
- names: up to 3 Hot Wheels model names it could be, best first, with make and model (like "Porsche 911 GT3", "Bone Shaker").
- color: main body color in plain English. wheels: color of the wheels.
- text: words and numbers you can read on the car or the package."""
TXT = {'type': 'string'}
SCHEMA = {'type': 'object', 'additionalProperties': False, 'required': ['toy_number', 'names', 'color', 'wheels', 'text'], 'properties': {
    'toy_number': TXT, 'names': {'type': 'array', 'items': TXT, 'minItems': 1, 'maxItems': 3}, 'color': TXT, 'wheels': TXT,
    'text': {'type': 'array', 'items': TXT, 'maxItems': 12}}}
# Nombres de fábrica que no llevan el color en inglés corriente.
FAMILY = {'red': 'red rosso rojo maroon burgundy', 'orange': 'orange arancio', 'yellow': 'yellow giallo gold', 'green': 'green verde lime olive',
          'blue': 'blue blu teal turquoise aqua navy', 'purple': 'purple violet magenta plum', 'pink': 'pink magenta rose', 'white': 'white bianco ivory pearl',
          'black': 'black nero', 'gray': 'gray grey grigio silver slate zamac gunmetal argento', 'silver': 'silver gray grey grigio zamac chrome argento',
          'brown': 'brown tan bronze copper', 'gold': 'gold yellow champagne'}


def words(s):
    s = unicodedata.normalize('NFD', str(s or '').lower()).encode('ascii', 'ignore').decode()
    return re.findall(r'[a-z]+|\d+', s)


def load():
    db = sqlite3.connect(f'file:{(ROOT / "data/app.db").as_posix()}?mode=ro', uri=True)
    db.row_factory = sqlite3.Row
    cars = [dict(r) for r in db.execute('SELECT id, name, casting, year, series, color, tampo, wheel_type, toy_number, image_url FROM cars')]
    df = collections.Counter()
    for c in cars:
        c['_n'] = set(words(c['name'])) | set(words(c['casting']))
        c['_t'] = set(words(c['series'])) | set(words(c['tampo']))
        c['_c'] = set(words(c['color']))
        df.update(c['_n'])
    return db, cars, {w: math.log(len(cars) / n) for w, n in df.items()}


def rank(seen, cars, idf, n=5):
    """Los `n` coches que mejor encajan y los `n` modelos distintos. Si se lee el código del cartón, manda el código."""
    code = re.sub(r'[^A-Z0-9]', '', str(seen.get('toy_number', '')).upper())
    pool = [c for c in cars if c['toy_number'] == code] if 4 <= len(code) <= 6 else []
    pool = pool or cars
    names = [set(words(x)) for x in seen.get('names', [])]
    col = set(words(seen.get('color')))
    col |= {w for k in list(col) for w in FAMILY.get(k, '').split()}
    text = {w for x in seen.get('text', []) for w in words(x) if len(w) > 1}
    wheels = set(words(seen.get('wheels')))

    def score(c):
        best = 0
        for i, q in enumerate(names):
            hit = sum(idf.get(w, 0) for w in q & c['_n'])
            total = sum(idf.get(w, 6) for w in q) + sum(idf.get(w, 0) for w in c['_n'])
            best = max(best, (2 * hit / total if total else 0) * (1 - .08 * i))
        return 10 * best + 1.5 * bool(col & c['_c']) + min(1.5, .3 * len(text & c['_t'])) + .3 * bool(wheels & set(words(c['wheel_type']))) + .2 * bool(c['image_url']) + (c['year'] or 1960) / 1e4
    best = sorted(pool, key=score, reverse=True)
    models = list({c['casting']: c for c in reversed(best)}.values())   # el mejor de cada modelo
    return best[:n], sorted(models, key=score, reverse=True)[:n]


def ask(path):
    im = ImageOps.exif_transpose(Image.open(path)).convert('RGBA')
    im = Image.alpha_composite(Image.new('RGBA', im.size, (225, 225, 225, 255)), im).convert('RGB')
    im.thumbnail((1000, 1000))
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=88)   # se guarda de nuevo: sin localización ni otros datos
    body = {'model': 'local', 'temperature': 0, 'max_tokens': 400, 'chat_template_kwargs': {'enable_thinking': False},
            'response_format': {'type': 'json_schema', 'json_schema': {'name': 'car', 'strict': True, 'schema': SCHEMA}},
            'messages': [{'role': 'user', 'content': [{'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + base64.b64encode(buf.getvalue()).decode()}}, {'type': 'text', 'text': PROMPT}]}]}
    t = time.time()
    r = json.load(urllib.request.urlopen(urllib.request.Request(URL + '/v1/chat/completions', json.dumps(body).encode(), {'Content-Type': 'application/json'}), timeout=300))
    return json.loads(r['choices'][0]['message']['content']), time.time() - t, r.get('usage', {})


def serve():
    log = open(IA / 'servidor.log', 'w')
    p = subprocess.Popen([str(next((IA / 'llama').rglob('llama-server.exe'))), '-m', str(IA / 'Qwen3.5-9B-Q4_K_M.gguf'), '--mmproj', str(IA / 'mmproj-F16.gguf'),
                          '--host', '127.0.0.1', '--port', '3295', '-ngl', '99', '-c', '8192', '-np', '1'], stdout=log, stderr=log)
    for _ in range(180):
        if p.poll() is not None: sys.exit('El servidor no arranca: mira data/ia/servidor.log')
        try:
            if urllib.request.urlopen(URL + '/health', timeout=2).status == 200: return p
        except OSError: time.sleep(1)
    p.terminate(); sys.exit('El servidor tarda demasiado: mira data/ia/servidor.log')


def photos(kind, db, cars):
    ids = {c['id']: c for c in cars}
    if kind == 'ensayo':
        out = [(f, [ids[f.stem]]) for f in sorted((ROOT / 'public/hero/s').glob('*.webp'))]
        # Estas cinco no tienen respuesta: el garaje de ejemplo se rehízo y su número ya es de otro coche.
        out += [(f, []) for f in sorted((ROOT / 'data/3d/sources').glob('*.webp'))]
        return out
    out = []
    for f in sorted((ROOT / 'trabajo/foto/muestra').rglob('*')):
        if f.suffix.lower() not in ('.jpg', '.jpeg', '.png', '.webp'): continue
        key = f.stem.split(' ')[0]
        out.append((f, [ids[key]] if key in ids else [c for c in cars if c['toy_number'] == key.upper()]))
    return out


def main():
    db, cars, idf = load()
    todo = photos(sys.argv[1] if len(sys.argv) > 1 else 'ensayo', db, cars)
    if not todo: sys.exit('No hay fotos.')
    p = serve() if 'FOTO_URL' not in os.environ else None
    n = model1 = model5 = exact1 = exact5 = 0; secs = []; tin = tout = 0; rows = []
    try:
        for f, truth in todo:
            seen, s, u = ask(f)
            top, models = rank(seen, cars, idf); secs.append(s); tin += u.get('prompt_tokens', 0); tout += u.get('completion_tokens', 0)
            ok = ''
            if truth:
                n += 1; tc = {c['casting'] for c in truth}; ti = {c['id'] for c in truth}
                a, b, c_, d = top[0]['casting'] in tc, any(c['casting'] in tc for c in models), top[0]['id'] in ti, any(c['id'] in ti for c in top)
                model1 += a; model5 += b; exact1 += c_; exact5 += d
                ok = f"modelo {'SI' if b else 'NO'} · version {'SI' if d else 'NO'}"
            rows.append({'foto': f.name, 've': seen, 'versiones': [c['id'] for c in top], 'modelos': [c['casting'] for c in models], 'resultado': ok, 'segundos': round(s, 1)})
            print(f"{f.name[:48]:48} {s:4.1f}s {ok} | ve: {seen['names']} {seen['color']} {seen['toy_number']}", flush=True)
    finally:
        if p: p.terminate()
    print(f'\nFotos {len(todo)}, con respuesta conocida {n}. Modelo: 1ª {model1}, entre 5 {model5}. Versión exacta: 1ª {exact1}, entre 5 {exact5}.')
    print(f'Media {sum(secs) / len(secs):.1f} s por foto; fichas por foto: {tin / len(todo):.0f} de entrada y {tout / len(todo):.0f} de salida.')
    out = ROOT / 'trabajo/_pruebas/foto'; out.mkdir(parents=True, exist_ok=True)
    (out / 'ultimo.json').write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding='utf8')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf8')
    main()
