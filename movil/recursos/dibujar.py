"""Dibuja el icono y la pantalla de arranque de la app a partir del logo (app/icon.svg).
Uso: python movil/recursos/dibujar.py  y después
     npx @capacitor/assets generate --assetPath movil/recursos --android --ios
"""
from pathlib import Path
from PIL import Image, ImageDraw

AQUI = Path(__file__).parent
FONDO = (24, 24, 24, 255)        # #181818, el de app/icon.svg
BARRA = (244, 244, 244)          # #f4f4f4
# Las tres barras del logo en el lienzo de 64x64 del SVG: (x arriba a la izquierda, opacidad).
BARRAS = [(22.5, 1.0), (33.0, 0.65), (43.5, 0.35)]


def logo(lado, escala, fondo=None, ss=4):
    """Lienzo cuadrado de `lado` px con el logo centrado ocupando `escala` del lado (0..1)."""
    big = lado * ss
    img = Image.new('RGBA', (big, big), fondo or (0, 0, 0, 0))
    k = big * escala / 64
    off = (big - 64 * k) / 2
    for x, a in BARRAS:
        over = Image.new('RGBA', (big, big), (0, 0, 0, 0))
        pts = [(x, 19), (x + 5.5, 19), (x - 2.5, 45), (x - 8, 45)]
        ImageDraw.Draw(over).polygon([(off + px * k, off + py * k) for px, py in pts],
                                     fill=BARRA + (round(255 * a),))
        img = Image.alpha_composite(img, over)
    return img.resize((lado, lado), Image.LANCZOS)


if __name__ == '__main__':
    logo(1024, 1.0, FONDO).convert('RGB').save(AQUI / 'icon-only.png')
    logo(1024, 0.62).save(AQUI / 'icon-foreground.png')   # zona segura del icono adaptable de Android
    Image.new('RGB', (1024, 1024), FONDO[:3]).save(AQUI / 'icon-background.png')
    for nombre in ('splash.png', 'splash-dark.png'):
        logo(2732, 0.22, FONDO).convert('RGB').save(AQUI / nombre)
    print('ok')
