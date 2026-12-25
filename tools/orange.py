"""The orange yarn: cuts the ball and the coil out of the photographed "oo", and dyes the page's thread and the
sign-in ring to match them. Run from the project folder: python3 tools/orange.py (needs Pillow)."""
from bisect import bisect_left
from math import hypot
from PIL import Image

OLD, NEW = 'archive/option-1-raspberry/public/img/', 'public/img/'
lum = lambda c: .3 * c[0] + .59 * c[1] + .11 * c[2]
strength = lambda p: min(1, max(0, (max(p[:3]) - min(p[:3]) - 26) / 110)) # how much of a pixel is yarn and not cloth or shadow

src = Image.open('archive/five-options/public/img/oo-yarn.webp').convert('RGBA')
flat = Image.new('RGBA', src.size, 'white'); flat.alpha_composite(src); px = flat.load()

def cut(name, cx, cy, r, side=9999, size=640):
    out = Image.new('RGBA', (size, size)); o = out.load(); x0, y0 = cx - size // 2, cy - size // 2
    for y in range(size):
        for x in range(size):
            X, Y = x + x0, y + y0; d = hypot(X - cx, Y - cy)
            if 0 <= X < flat.width and 0 <= Y < flat.height and d < r and X < side:
                p = px[X, Y]; a = strength(p) * min(1, (r - d) / 2)
                if a > .02: o[x, y] = tuple(min(255, max(0, round((c - 255 * (1 - a)) / a))) for c in p[:3]) + (round(a * 255),)
    out.save(f'{NEW}{name}.webp', quality=88, method=6); return out

cut('loop-ball', 311, 320, 307, 612); coil = cut('loop-coil', 932, 330, 316)
yarn = sorted((p[:3] for p in coil.getdata() if p[3] == 255), key=lum); n = len(yarn)
shades = [tuple(sum(c[k] for c in part) / len(part) for k in range(3)) for part in (yarn[max(0, i - 80):i + 80] for i in ((n - 1) * t // 255 for t in range(256)))]

def dye(name, clear):
    im = Image.open(OLD + name).convert('RGBA'); data = list(im.getdata())
    order = sorted(lum(p) for p in data if p[3] > 250 and strength(p) > .95); m = len(order); out = []
    for p in data:
        a = 1 if clear else strength(p)
        if not p[3] or not a: out.append(p); continue
        s, top = shades[min(255, bisect_left(order, lum(p)) * 255 // m)], max(p[:3])
        out.append(tuple(round(s[k] * a + top * (1 - a)) for k in range(3)) + (p[3],))
    im.putdata(out)
    im.save(NEW + name, quality=90, method=6) if name.endswith('webp') else im.convert('RGB').save(NEW + name, quality=90)

dye('thread.webp', True); dye('ring.jpg', False)
