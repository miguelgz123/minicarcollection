# Lista las clases de unos CSS que no aparecen en ningún literal de texto del código (app, components, lib)
# ni en public/offline.html, public/sw.js o public/dev/. Uso, desde la raíz del proyecto:
#   python trabajo/a3-a6/clases-sin-uso.py app/globals.css app/estilos/skin.css
# «dinamica» = la clase empieza por un prefijo que el código construye con ${...} (p. ej. tier-${x}).
import re, os, io, sys

def walk(r, exts):
    out = []
    for d, _, fs in os.walk(r):
        if 'node_modules' in d or '.next' in d:
            continue
        for f in fs:
            if f.endswith(exts):
                out.append(os.path.join(d, f).replace(os.sep, '/'))
    return out

EXT = ('.ts', '.tsx', '.mjs', '.js')
code = walk('app', EXT) + walk('components', EXT) + walk('lib', EXT) + ['public/offline.html', 'public/sw.js']
code += [f for f in walk('public', ('.html', '.js')) if '/dev/' in f]
text = {f: io.open(f, encoding='utf-8', errors='replace').read() for f in code}

def classes_of(css):
    css = re.sub(r'/\*.*?\*/', '', css, flags=re.S)
    css = re.sub(r'url\([^)]*\)', '', css)
    cl = set()
    for m in re.finditer(r'([^{}]+)\{', css):
        sel = m.group(1)
        if sel.strip().startswith('@'):
            continue
        for c in re.findall(r'\.(-?[A-Za-z_][\w-]*)', sel):
            cl.add(c)
    return cl

strre = re.compile(r"'((?:[^'\\\n]|\\.)*)'|\"((?:[^\"\\\n]|\\.)*)\"|`((?:[^`\\]|\\.)*)`", re.S)
toks, pres = set(), set()
for f, t in text.items():
    if f.endswith('.html'):
        for m in re.finditer(r'class="([^"]*)"', t):
            toks.update(m.group(1).split())
        continue
    for m in strre.finditer(t):
        s = m.group(1) or m.group(2) or m.group(3) or ''
        toks.update(re.findall(r'[A-Za-z_][\w-]*', s))
        pres.update(re.findall(r'([A-Za-z_][\w-]*-)\$\{', s))

for cssf in sys.argv[1:]:
    cl = sorted(classes_of(io.open(cssf, encoding='utf-8').read()))
    print('==', cssf, len(cl), 'clases')
    for c in cl:
        if c in toks:
            continue
        if any(c.startswith(p) for p in pres):
            print('  dinamica', c)
            continue
        print('  SIN USO', c)
print('prefijos dinamicos:', ' '.join(sorted(pres)))
