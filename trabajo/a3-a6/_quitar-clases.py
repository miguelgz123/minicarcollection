# Guion de un solo uso (A6, 2026-12-05): quita de app/globals.css las reglas de clases que ya no usa ningún
# componente (cabecera, navegación y pie antiguos, bloques de la portada anterior, «Explorar», tendencia).
# Comprueba que cada texto aparece las veces esperadas antes de tocarlo.
import io

p = 'app/globals.css'
s = io.open(p, encoding='utf-8').read()


def cut(a, b='', count=1):
    global s
    n = s.count(a)
    assert n == count, (n, a[:80])
    s = s.replace(a, b)


LINES = [
    ".up { color: var(--up); } .down { color: var(--down); }",
    ".logo { display: inline-flex; align-items: center; gap: 9px; font: 500 1.5rem/1 var(--display); text-transform: uppercase; letter-spacing: .04em; color: var(--text); white-space: nowrap; margin: 0; }",
    ".logo:hover { text-decoration: none; }",
    ".nav { display: flex; align-items: center; gap: 2px; white-space: nowrap; }",
    ".nav a { position: relative; color: var(--muted); font-weight: 500; font-size: .9rem; padding: 8px 12px; border-radius: 8px; display: flex; align-items: center; gap: 6px; transition: color .15s; }",
    ".nav a:hover { color: var(--text); text-decoration: none; }",
    ".nav a.on { color: var(--text); }",
    ".nav a.on::after { content: ''; position: absolute; left: 12px; right: 12px; bottom: -13px; height: 2px; background: var(--accent); }",
    ".nav svg { display: none; width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }",
    ".account { display: flex; align-items: center; gap: 12px; white-space: nowrap; }",
    "@media (max-width: 980px) { .nav a { padding: 8px 9px; } }",
    ".filters .narrow { width: 130px; }",
    ".trend { font-size: .82rem; font-weight: 600; white-space: nowrap; }",
    ".trend.up { color: var(--up); } .trend.down { color: var(--down); } .trend.flat { color: var(--muted); }",
    "  .g-chart { display: none; }",
    ".brands { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1px; background: var(--line); border: 1px solid var(--line); border-radius: var(--radius); overflow: hidden; }",
    ".brand { position: relative; display: flex; flex-direction: column; gap: 2px; padding: 18px 20px 20px; background: var(--bg); color: inherit; transition: background .2s; }",
    ".brand:hover { background: var(--surface); text-decoration: none; }",
    ".brand strong { font: 500 1.3rem/1.1 var(--display); }",
    ".brand:hover strong { color: var(--accent); }",
    ".split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 48px; align-items: center; padding: 48px; border-radius: var(--radius); background: var(--surface); border: 1px solid var(--line); }",
    ".split h2 { font-size: clamp(1.7rem, 2.8vw, 2.3rem); max-width: 18ch; }",
    ".ticks { list-style: none; padding: 0; margin: 18px 0 26px; display: grid; gap: 14px; color: var(--muted); }",
    ".ticks li { padding-left: 26px; position: relative; }",
    ".ticks li::before { content: ''; position: absolute; left: 0; top: .5em; width: 14px; height: 2px; background: var(--accent); }",
    ".ticks strong { color: var(--text); }",
    ".tiers { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; }",
    ".tier { display: flex; flex-direction: column; gap: 2px; padding: 16px 18px 18px; border-radius: var(--radius); border: 1px solid var(--line); color: inherit; background: linear-gradient(180deg, var(--surface), var(--bg)); transition: border-color .2s, transform .2s; }",
    ".tier:hover { border-color: var(--accent); transform: translateY(-3px); text-decoration: none; }",
    ".tier strong { font: 500 1.2rem/1.15 var(--display); }",
    ".foot { margin-top: 90px; border-top: 1px solid var(--line); background: var(--surface); }",
    ".foot nav { display: grid; gap: 8px; }",
    ".foot nav a { color: var(--muted); }",
    ".foot .legal { margin: 0; line-height: 1.6; }",
    "  .home .hero { grid-template-columns: 1fr; min-height: 0; gap: 0; }",
    "  .brands { grid-template-columns: repeat(2, 1fr); }",
    "  .tiers { grid-template-columns: repeat(2, 1fr); }",
    "  .split { grid-template-columns: 1fr; padding: 28px; gap: 28px; }",
    "  .home section { margin-top: 56px; }",
    ".nav a .dot { margin-left: 6px; }",
    ".logo { font: 500 1rem/1 var(--sans); font-style: normal; letter-spacing: .3em; gap: 12px; }",
    ".brands { border-color: var(--line); }",
    ".brand { padding: 22px 22px 24px; transition: background .25s; }",
    ".brand:hover { background: var(--surface); }",
    ".tier { padding: 20px 20px 22px; }",
    ".ticks li::before { height: 1px; }",
    ".home section { margin-top: 112px; }",
    ".foot { margin-top: 120px; background: var(--bg); border-top: 1px solid var(--line); }",
    ".foot nav a { font-size: .72rem; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }",
    ".foot .legal { font-size: .78rem; }",
    "  .home section { margin-top: 64px; }",
]
for line in LINES:
    cut(line + '\n')
cut(".foot nav a:hover { color: var(--text); text-decoration: none; }\n", '', 2)
cut("  .brand { padding: 14px; }\n", '', 2)
cut(".panel.soft { background: var(--surface-2); }\n", '', 2)

cut(""".home section { margin-top: 84px; }
.home .sec-head { align-items: flex-end; margin-bottom: 22px; }
.home .sec-head h2 { font-size: clamp(1.6rem, 2.6vw, 2.2rem); }
.home .sec-head .eyebrow { margin-bottom: 6px; }

.home .hero { margin-top: 0; padding: 0; border: 0; background: none; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr); gap: 24px; align-items: center; min-height: min(640px, 78vh); }

""")
cut("""@media (max-width: 860px) {
  .account { margin-left: auto; }
  /* la navegación pasa a una barra inferior, al alcance del pulgar */
  .nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; margin: 0; gap: 0; justify-content: space-around;
    background: rgba(13, 12, 10, .97); border-top: 1px solid var(--line);
    padding: 4px 4px calc(4px + env(safe-area-inset-bottom)); }
  .nav a { flex: 1; flex-direction: column; gap: 2px; font-size: .72rem; padding: 6px 2px; min-height: 52px; justify-content: center; }
  .nav a.on { color: var(--accent); }
  .nav a.on::after { display: none; }
  .nav svg { display: block; }
  body { padding-bottom: 68px; }
}
""")
cut("""@media (min-width: 861px) {
  .nav { align-self: stretch; gap: 0; }
  .nav a { height: 100%; border-radius: 0; padding: 0 11px; font-size: .72rem; letter-spacing: .12em; text-transform: uppercase; }
  .nav a.on::after { left: 11px; right: 11px; bottom: -1px; height: 1px; }
}
""")
cut("""@media (max-width: 860px) {
  .logo { letter-spacing: .22em; }
}
""")
cut("/* pie */\n\n", '', 2)

cut("  .filters > select, .filters > .narrow { flex: 1 1 140px; width: auto; }", "  .filters > select { flex: 1 1 140px; width: auto; }")
cut("@media (prefers-reduced-motion: reduce) { .tier, .btn { transition: none; } }", "@media (prefers-reduced-motion: reduce) { .btn { transition: none; } }")
cut("main p a:not(.btn):not(.link-arrow):not(.card-link), .legal a {", "main p a:not(.btn):not(.link-arrow):not(.card-link) {")
cut("main p a:not(.btn):not(.link-arrow):hover, .legal a:hover {", "main p a:not(.btn):not(.link-arrow):hover {")
cut(".offer-tag, .badge, .explore h2,\n", ".offer-tag, .badge,\n")
cut(".panel, .hero.compact, .g-head, .explore, .split, .price-box,", ".panel, .hero.compact, .g-head, .price-box,")
cut(".card, .tile, .tier { background", ".card, .tile { background")
cut(".card:hover, .tile:hover, .tier:hover {", ".card:hover, .tile:hover {")

io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('globals.css: hecho')

# skin.css: clases sin uso dentro de las listas :is(...) (todas las variantes de diseño)
p = 'app/estilos/skin.css'
s = io.open(p, encoding='utf-8').read()
cut(", .brand-img, .tier-img, .offer) img", ", .offer) img")
cut(".offer-tag, .badge, .explore h2, .crumbs", ".offer-tag, .badge, .crumbs", 5)
cut(".figures span, ", "", 5)
cut(".figures strong, ", "", 5)
cut(", .link-arrow, .nav-login) {", ", .link-arrow) {")
cut(".hero.compact, .g-head, .explore, .price-box", ".hero.compact, .g-head, .price-box", 5)
cut("body.t-mclaren :is(.panel.soft, .offer.best) { background: #e4e4e4; }", "body.t-mclaren .offer.best { background: #e4e4e4; }")
io.open(p, 'w', encoding='utf-8', newline='').write(s)
print('skin.css: hecho')
