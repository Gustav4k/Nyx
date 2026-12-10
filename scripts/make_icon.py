# Gera assets/icon.png (512x512): fantasminha cromado do Nyx sobre um disco azul-escuro.
import sys, math
from PIL import Image, ImageDraw, ImageFilter

S = 512
out = sys.argv[1] if len(sys.argv) > 1 else 'assets/icon.png'
img = Image.new('RGBA', (S, S), (0, 0, 0, 0))

# disco de fundo com degradê radial
bg = Image.new('RGBA', (S, S))
px = bg.load()
for y in range(S):
    for x in range(S):
        d = math.hypot(x - S * .5, y - S * .38) / (S * .75)
        t = min(1, d)
        px[x, y] = (int(28 * (1 - t) + 5 * t), int(60 * (1 - t) + 9 * t), int(150 * (1 - t) + 24 * t), 255)
mask = Image.new('L', (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle((16, 16, S - 16, S - 16), radius=120, fill=255)
img.paste(bg, (0, 0), mask)

# silhueta do fantasma: cabeça redonda + saia ondulada
ghost = Image.new('L', (S, S), 0)
g = ImageDraw.Draw(ghost)
cx, top, w, bottom = S / 2, 96, 300, 420
g.ellipse((cx - w / 2, top, cx + w / 2, top + w), fill=255)
g.rectangle((cx - w / 2, top + w / 2, cx + w / 2, bottom - 30), fill=255)
for i in range(4):  # ondas da saia
    x0 = cx - w / 2 + i * w / 4
    g.ellipse((x0, bottom - 62, x0 + w / 4, bottom), fill=255)
ghost = ghost.filter(ImageFilter.GaussianBlur(1.2))

# corpo cromado: degradê vertical com faixa de reflexo
chrome = Image.new('RGBA', (S, S))
cp = chrome.load()
for y in range(S):
    t = (y - top) / (bottom - top)
    band = math.exp(-((t - .42) / .07) ** 2)
    base = 235 - 120 * t
    for x in range(S):
        sx = (x - cx) / (w / 2)
        rim = max(0, abs(sx) - .7) * 140
        v = base + 40 * band - rim
        cp[x, y] = (int(min(255, v * .86)), int(min(255, v * .93)), int(min(255, v + 20)), 255)
shadow = ghost.filter(ImageFilter.GaussianBlur(14))
sh = Image.new('RGBA', (S, S), (0, 0, 20, 0)); sh.putalpha(shadow.point(lambda a: a * 150 // 255)); sh = sh.transform((S, S), Image.AFFINE, (1, 0, -6, 0, 1, -16)); img = Image.alpha_composite(img, Image.composite(sh, Image.new('RGBA', (S, S)), mask))
img.paste(chrome, (0, 0), ghost)

# olhos
d = ImageDraw.Draw(img)
for ex in (cx - 52, cx + 52):
    d.ellipse((ex - 22, 215, ex + 22, 275), fill=(10, 18, 45, 255))
    d.ellipse((ex - 9, 224, ex + 3, 238), fill=(255, 255, 255, 235))
img.save(out)
print('ok', out)
