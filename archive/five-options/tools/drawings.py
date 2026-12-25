# Clean vector drawings for options 2 to 5: the stitch charts.
import math, os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'img')
def save(name, w, h, body, defs=''): open(os.path.join(OUT, name + '.svg'), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" fill="none" stroke-linecap="round" stroke-linejoin="round"><defs>{defs}</defs>{body}</svg>')
f = lambda v: f'{v:.1f}'
C = ['#e39a17', '#dd5b83', '#2f9e8f', '#6079e6', '#e8743b']

# ---- granny square as a stitch chart: ovals are chains, barred T's are double crochet
def dc(x0, y0, x1, y1, c):
    a = math.atan2(y1 - y0, x1 - x0); nx, ny = -math.sin(a), math.cos(a); t = 11; mx, my = (x0 + x1) / 2, (y0 + y1) / 2; s = 8; ca, sa = math.cos(a), math.sin(a)
    return f'<path d="M{f(x0)} {f(y0)}L{f(x1)} {f(y1)}M{f(x1+nx*t)} {f(y1+ny*t)}L{f(x1-nx*t)} {f(y1-ny*t)}M{f(mx+nx*s-ca*4)} {f(my+ny*s-sa*4)}L{f(mx-nx*s+ca*4)} {f(my-ny*s+sa*4)}" stroke="{c}" stroke-width="4.5"/>'
def ch(x, y, a, c): return f'<ellipse cx="{f(x)}" cy="{f(y)}" rx="11" ry="6" transform="rotate({f(a)} {f(x)} {f(y)})" stroke="{c}" stroke-width="4"/>'
def rot(x, y, k):
    for _ in range(k): x, y = -y, x
    return 400 + x, 400 + y
def rnd_(n):
    c, o, r0, p = C[n - 1], '', 34, 158; h0, h1 = r0 + (n - 1) * 79 + (8 if n > 1 else 0), r0 + n * 79 - 8
    for k in range(4):
        for i in range(n):
            xc = (i - (n - 1) / 2) * p
            for j in (-1, 0, 1):
                a = rot(xc + j * (9 if n == 1 else 20), -h0, k); b = rot(xc + j * 34, -h1, k); o += dc(*a, *b, c)
        e = (n - 1) / 2 * p + 34
        for q, w in ((0.34, 32), (0.66, 58)):
            t = q * math.pi / 2; R = h1 - e; x, y = rot(e + R * math.sin(t) * 0.98, -(e + R * math.cos(t) * 0.98), k); o += ch(x, y, math.degrees(t) + 90 * k, c)
    return o
def border():
    o, c, h = '', C[4], 374
    for k in range(4):
        for i in range(27):
            v = -h + 10 + i * (2 * h - 20) / 26; x, y = rot(v, -h, k); o += f'<path d="M{f(x-6)} {f(y-6)}l12 12m0 -12l-12 12" stroke="{c}" stroke-width="3.6"/>'
    return o
for n in range(1, 6): save(f'chart-{n}', 800, 800, f'<circle cx="400" cy="400" r="22" stroke="{C[0]}" stroke-width="5"/>' + ''.join(rnd_(i) for i in range(1, min(n, 4) + 1)) + (border() if n == 5 else ''))

# ---- swatches as charts: one x per single crochet
def sw(name, L, R):
    o = ''
    for b in range(12):
        l, r = L(b), R(b); y = 560 - b * 44
        for a in range(l, r + 1):
            x = 80 + a * 44; edge = a in (l, r); o += f'<path d="M{x-10} {y-10}l20 20m0 -20l-20 20" stroke="{"#ff8f5a" if edge else "#7f9ae8"}" stroke-width="{7 if edge else 5}"/>'
    save(name, 760, 640, o)
sw('grid-even', lambda b: 0, lambda b: 13); sw('grid-lost', lambda b: b // 2, lambda b: 13 - (b + 1) // 2)
