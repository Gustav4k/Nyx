# Ícones do Android a partir do ícone do PC (assets/icon.png): fundo escuro + fantasminha.
import sys
from pathlib import Path
from PIL import Image, ImageDraw
SRC = Image.open(Path(__file__).parent.parent / 'assets' / 'icon.png').convert('RGBA')
BG = (11, 16, 32, 255)
def make(lado, forma, escala):
    im = Image.new('RGBA', (lado, lado)); d = ImageDraw.Draw(im)
    if forma == 'redondo': d.ellipse([0, 0, lado - 1, lado - 1], fill=BG)
    elif forma == 'quadrado': d.rounded_rectangle([0, 0, lado - 1, lado - 1], radius=lado * .2, fill=BG)
    n = int(lado * escala); im.alpha_composite(SRC.resize((n, n), Image.LANCZOS), ((lado - n) // 2, (lado - n) // 2)); return im
res = Path(sys.argv[1])
for nome, k in dict(mdpi=1, hdpi=1.5, xhdpi=2, xxhdpi=3, xxxhdpi=4).items():
    p = res / f'mipmap-{nome}'
    make(int(48 * k), 'quadrado', .86).save(p / 'ic_launcher.png')
    make(int(48 * k), 'redondo', .74).save(p / 'ic_launcher_round.png')
    make(int(108 * k), None, .6).save(p / 'ic_launcher_foreground.png')
(res / 'values/ic_launcher_background.xml').write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B1020</color>\n</resources>\n', encoding='utf-8')
print('ícones ok')
