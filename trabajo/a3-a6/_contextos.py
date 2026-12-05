import re, io, sys
exec(open('trabajo/a3-a6/clases-sin-uso.py', encoding='utf-8').read().split("for cssf in sys.argv[1:]:")[0])
import collections
occ = collections.defaultdict(list)
for f, t in text.items():
    if f.endswith('.html'): continue
    for m in strre.finditer(t):
        s = m.group(1) or m.group(2) or m.group(3) or ''
        for tk in set(re.findall(r'[A-Za-z_][\w-]*', s)):
            occ[tk].append((f, s[:90].replace('\n', ' ')))
for cssf in sys.argv[1:]:
    for c in sorted(classes_of(io.open(cssf, encoding='utf-8').read())):
        o = occ.get(c, [])
        sus = [x for x in o if re.search(r'SELECT|FROM|WHERE|/|\.webp|https?:', x[1]) or ' ' not in x[1] and len(o) < 3]
        if o and (len(o) <= 2 or len(sus) == len(o)):
            print(c, '|', ' || '.join(f'{a}: {b}' for a, b in o[:3]))
