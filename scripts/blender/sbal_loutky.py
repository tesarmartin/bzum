"""python3 sbal_loutky.py <snímky>: složí loutky soutěžících do public/show/postavy a rozměry do src/assets/loutky.json."""
import sys, os, json
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.abspath(here + '/../..'); src = sys.argv[1]; out = root + '/public/show/postavy'
PRED = (2, 3, 4, 10, 11); SIZES = (('l', 1), ('m', .75), ('s', .5)); geo = {}
def load(f): m = Image.open(f).convert('RGBA'); return m if m.width == 448 else m.resize((448, 704), Image.LANCZOS)
def box(ims, pad=4):
    b = [m.getbbox() for m in ims]; b = [x for x in b if x]; x0, y0, x1, y1 = min(x[0] for x in b) - pad, min(x[1] for x in b) - pad, max(x[2] for x in b) + pad, max(x[3] for x in b) + pad
    x0, y0, x1, y1 = max(0, x0), max(0, y0), min(448, x1), min(704, y1); return x0, y0, -(-(x1 - x0) // 4) * 4, -(-(y1 - y0) // 4) * 4   # násobek čtyř, ať zmenšené buňky vyjdou celé
def sheet(ims, cols, b, dst, q):
    x, y, w, h = b; rows = -(-len(ims) // cols)
    for name, k in SIZES:
        W, H = round(w * k), round(h * k); o = Image.new('RGBA', (W * cols, H * rows))
        for i, m in enumerate(ims):
            c = m.crop((x, y, x + w, y + h)); o.paste(c if k == 1 else c.resize((W, H), Image.LANCZOS), ((i % cols) * W, (i // cols) * H))
        o.save(f'{dst}-{name}.webp', quality=q, method=6, alpha_quality=80)
for k in range(20):
    if not os.path.exists(f'{src}/{k}.json'): print('chybí', k); continue
    n = json.load(open(f'{src}/{k}.json')); T = [load(f'{src}/{k}-telo-{i:02d}.png') for i in range(16)]; H = [load(f'{src}/{k}-hlava-{j}-{i}.png') for j in range(6) for i in range(7)]; P = [load(f'{src}/{k}-pred-{i:02d}.png') for i in PRED]
    for i in (3, 4): P[i].paste((0, 0, 0, 0), (224 - 46, 0, 224 + 46, 704))        # u děsu jen ruce, hrudník zůstává pod bradou
    t, h, p = box(T), box(H), box(P); sheet(T, 4, t, f'{out}/{k}-telo', 78); sheet(H, 7, h, f'{out}/{k}-hlava', 76); sheet(P, 5, p, f'{out}/{k}-pred', 78)
    geo[k] = dict(t=t, h=h, p=p, n=[n[str(i)] for i in range(16)]); print(k, t, h, p, flush=True)
json.dump(geo, open(root + '/src/assets/loutky.json', 'w'), separators=(',', ':'))
