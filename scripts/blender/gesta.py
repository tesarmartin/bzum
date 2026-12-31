"""python3 gesta.py <snímky s telo.png a ruka-*> <host|hostka>: složí jen gesta rukou, tělo a hlavu nechá být."""
import sys, os, json, glob
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); po, WHO = sys.argv[1:3]; out = os.path.abspath(here + "/../../public/show")
load = lambda f: Image.open(f).convert("RGBA")
import numpy as np
from scipy.ndimage import gaussian_filter
def zmensi(m, W, H):  # barva a průhlednost zvlášť, ať se barva pod průhledným místem neztratí
    c = m.convert('RGB').resize((W, H), Image.LANCZOS); c.putalpha(m.getchannel('A').resize((W, H), Image.LANCZOS)); return c
def arch(ims, cols, dst, sizes, q):
    w, h = ims[0].size; rows = -(-len(ims) // cols)
    for name, k in sizes:
        W, H = round(w * k), round(h * k); o = Image.new('RGBA', (W * cols, H * rows))
        for i, m in enumerate(ims): o.paste(m if k == 1 else zmensi(m, W, H), ((i % cols) * W, (i // cols) * H))
        o.save(f'{dst}-{name}.webp', quality=q, method=6, alpha_quality=92, exact=True)
VEL = (('l', 1), ('m', .56))
telo = load(po + '/telo.png'); T = np.array(telo).astype(np.float32); hole = T.copy()
for js in sorted(glob.glob(po + '/ruka-*.json')):
    n = os.path.basename(js)[5:-5]; d = json.load(open(js)); x, y, w, h = d['okno']; fs = [f'{po}/ruka-{n}-{i:02d}.png' for i in range(d['n'])]
    if not all(map(os.path.exists, fs)): print('chybí ruka', n); continue
    B = T[y:y + h, x:x + w]; ims = []; hole[y:y + h - 8, x + (8 if d['ruka'] == 'L' else 0):x + w - (8 if d['ruka'] == 'P' else 0), 3] = 0   # kousek přesahu, ať není vidět spára; barva zůstává, jinak by okraj ztmavl
    ramp = np.clip((np.arange(w) if d['ruka'] == 'L' else np.arange(w)[::-1]) / 8, 0, 1)[None, :] * np.clip(np.arange(h)[::-1] / 8, 0, 1)[:, None]     # ruka se u vnitřního okraje rozplyne do těla
    for f in fs:  # kde se nic nehýbe, vezme se přesně tělo, ať se sako mezi snímky nechvěje
        a = np.array(load(f).crop((0, 0, w, h))).astype(np.float32); diff = gaussian_filter(np.abs(a - B).max(-1), 2.5); m = np.clip((diff - 5) / 9, 0, 1); m = np.clip(gaussian_filter(m, 3) * 1.6, 0, 1)[..., None]; c = B * (1 - m) + a * m; c[..., 3] *= ramp; ims.append(Image.fromarray(c.round().astype(np.uint8)))
    arch(ims, 6, f'{out}/postavy/{WHO}-{n}', VEL, 86)
