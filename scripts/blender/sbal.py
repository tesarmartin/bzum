"""python3 sbal.py <snímky> <rekvizity> <vrstvy studia> <pohyb>: složí vykreslené snímky do obrázků pro hru (public/show, src/assets)."""
import sys, os, json, glob, subprocess
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.abspath(here + '/../..'); sn, rek, vr, po = sys.argv[1:5]
out = root + '/public/show'; [os.makedirs(f'{out}/{d}', exist_ok=True) for d in ('postavy', 'rekvizity', 'studio')]; os.makedirs(root + '/src/assets/postavy', exist_ok=True)
load = lambda f: Image.open(f).convert('RGBA')
def sheet(files, cols, rows, w, h, dst, sizes, q=84):
    for name, k in sizes:
        W, H = round(w * k), round(h * k); o = Image.new('RGBA', (W * cols, H * rows))
        for i, f in enumerate(files): m = load(f); o.paste(m if k == 1 else m.resize((W, H), Image.LANCZOS), ((i % cols) * W, (i // cols) * H))
        o.save(f'{dst}-{name}.webp', quality=q, method=6, alpha_quality=90)
for k in range(20):
    fs = [f'{sn}/{k}-{i:02d}-0.png' for i in range(16)]
    if not all(map(os.path.exists, fs)): print('chybí postava', k); continue
    sheet(fs, 4, 4, 448, 704, f'{out}/postavy/{k}', (('l', 1), ('m', .75), ('s', .5)))
    base = load(fs[0]); top = max(0, base.getbbox()[1] - 6); hh = 470 - top; w = hh * 100 / 124
    for face, i in (('ok', 0), ('radost', 8), ('smutek', 11)):
        m = load(fs[i]); t = max(0, m.getbbox()[1] - 6) if i != 8 else top; cx = 224; m.crop((round(cx - w / 2), t, round(cx + w / 2), t + round(hh))).resize((200, 248), Image.LANCZOS).save(f'{root}/src/assets/postavy/{k}-{face}.webp', quality=86, method=6)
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
for k in range(20):
    fs = [f'{po}/radost-{k}-{i:02d}.png' for i in range(14)]
    if all(map(os.path.exists, fs)): sheet(fs, 4, 4, 448, 704, f'{out}/postavy/{k}-radost', (('l', 1), ('m', .75), ('s', .5)), 82)
    else: print('chybí radost', k)
STYLY = ('tlesk', 'jo', 'vlna', 'kure', 'disko')
for k in range(20):
    for n in (1, 2):  # každá postava má dvě vlastní oslavy, sousedé se liší
        styl = STYLY[(k + (n - 1) * 2) % 5]; fs = [f'{po}/oslava-{k}-{styl}-{i:02d}.png' for i in range(14)]
        if all(map(os.path.exists, fs)): sheet(fs, 4, 4, 448, 704, f'{out}/postavy/{k}-oslava{n}', (('l', 1), ('m', .75), ('s', .5)), 82)
for k in range(20):  # výbuch bomby: očouzená postava a klobouk, který odletí zvlášť
    fs = [f'{po}/bum-{k}-{i:02d}.png' for i in range(14)]
    if all(map(os.path.exists, fs)): sheet(fs, 4, 4, 448, 704, f'{out}/postavy/{k}-bum', (('l', 1), ('m', .75), ('s', .5)), 82)
    if os.path.exists(f'{po}/klobouk-{k}.png'): load(f'{po}/klobouk-{k}.png').resize((336, 528), Image.LANCZOS).save(f'{out}/postavy/{k}-klobouk.webp', quality=86, method=6)
WHO = os.environ.get('KDO', 'host')  # KDO=hostka: moderátorka z vlastní složky
if os.path.exists(po + '/telo.png'):  # moderátor po vrstvách
    telo = load(po + '/telo.png'); T = np.array(telo).astype(np.float32); hole = T.copy()
    for js in sorted(glob.glob(po + '/ruka-*.json')):
        n = os.path.basename(js)[5:-5]; d = json.load(open(js)); x, y, w, h = d['okno']; fs = [f'{po}/ruka-{n}-{i:02d}.png' for i in range(d['n'])]
        if not all(map(os.path.exists, fs)): print('chybí ruka', n); continue
        B = T[y:y + h, x:x + w]; ims = []; hole[y:y + h - 8, x + (8 if d['ruka'] == 'L' else 0):x + w - (8 if d['ruka'] == 'P' else 0), 3] = 0   # kousek přesahu, ať není vidět spára; barva zůstává, jinak by okraj ztmavl
        ramp = np.clip((np.arange(w) if d['ruka'] == 'L' else np.arange(w)[::-1]) / 8, 0, 1)[None, :] * np.clip(np.arange(h)[::-1] / 8, 0, 1)[:, None]     # ruka se u vnitřního okraje rozplyne do těla
        for f in fs:  # kde se nic nehýbe, vezme se přesně tělo, ať se sako mezi snímky nechvěje
            a = np.array(load(f).crop((0, 0, w, h))).astype(np.float32); diff = gaussian_filter(np.abs(a - B).max(-1), 2.5); m = np.clip((diff - 5) / 9, 0, 1); m = np.clip(gaussian_filter(m, 3) * 1.6, 0, 1)[..., None]; c = B * (1 - m) + a * m; c[..., 3] *= ramp; ims.append(Image.fromarray(c.round().astype(np.uint8)))
        arch(ims, 6, f'{out}/postavy/{WHO}-{n}', VEL, 86)
    arch([Image.fromarray(hole.astype(np.uint8))], 1, f'{out}/postavy/{WHO}-telo', VEL, 90)
    hl = [f'{po}/hlava-{j}-{i:02d}.png' for j in range(8) for i in range(11)]
    if all(map(os.path.exists, hl)): arch([load(f).crop((0, 0, 240, 300)) for f in hl], 11, f'{out}/postavy/{WHO}-hlava', VEL, 90)
for f in glob.glob(rek + '/*.png'): load(f).save(f'{out}/rekvizity/{os.path.basename(f)[:-4]}.webp', quality=88, method=6)
if glob.glob(vr + '/*.exr'): subprocess.run([sys.executable, here + '/barvy.py', vr, out + '/studio'], check=True)
