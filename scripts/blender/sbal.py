"""python3 sbal.py <snímky> <rekvizity> <vrstvy studia>: složí vykreslené snímky do obrázků pro hru (public/show, src/assets)."""
import sys, os, json, glob, subprocess
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); root = os.path.abspath(here + '/../..'); sn, rek, vr = sys.argv[1:4]
out = root + '/public/show'; [os.makedirs(f'{out}/{d}', exist_ok=True) for d in ('postavy', 'rekvizity', 'studio')]; os.makedirs(root + '/src/assets/postavy', exist_ok=True)
load = lambda f: Image.open(f).convert('RGBA')
def sheet(files, cols, rows, w, h, dst, sizes, q=84):
    for name, k in sizes:
        W, H = round(w * k), round(h * k); o = Image.new('RGBA', (W * cols, H * rows))
        for i, f in enumerate(files): m = load(f); o.paste(m if k == 1 else m.resize((W, H), Image.LANCZOS), ((i % cols) * W, (i // cols) * H))
        o.save(f'{dst}-{name}.webp', quality=q, method=6, alpha_quality=90)
for k in range(12):
    fs = [f'{sn}/{k}-{i:02d}-0.png' for i in range(16)]
    if not all(map(os.path.exists, fs)): print('chybí postava', k); continue
    sheet(fs, 4, 4, 448, 704, f'{out}/postavy/{k}', (('l', 1), ('m', .75), ('s', .5)))
    base = load(fs[0]); top = max(0, base.getbbox()[1] - 6); hh = 470 - top; w = hh * 100 / 124
    for face, i in (('ok', 0), ('radost', 8), ('smutek', 11)):
        m = load(fs[i]); t = max(0, m.getbbox()[1] - 6) if i != 8 else top; cx = 224; m.crop((round(cx - w / 2), t, round(cx + w / 2), t + round(hh))).resize((200, 248), Image.LANCZOS).save(f'{root}/src/assets/postavy/{k}-{face}.webp', quality=86, method=6)
H = [f'{sn}/host-{i:02d}' for i in range(14)]
if all(os.path.exists(f + '-4.png') for f in H):
    sheet([f + '-0.png' for f in H], 5, 3, 600, 900, f'{out}/postavy/host', (('l', 1), ('m', .667)), 86)
    import numpy as np; e = np.clip(np.minimum(np.arange(176), np.arange(176)[::-1]) - 3, 0, 14) / 14; soft = np.minimum.outer(e, e); tmp = '/tmp/usta'; os.makedirs(tmp, exist_ok=True)
    for f in H:  # rozpité okraje, aby výřez s pusou na tváři nebyl vidět
        for j in range(1, 5): a = np.array(load(f'{f}-{j}.png').crop((0, 0, 176, 176))).astype(float); a[..., 3] *= soft; Image.fromarray(a.round().astype(np.uint8)).save(f'{tmp}/{os.path.basename(f)}-{j}.png')
    sheet([f'{tmp}/{os.path.basename(f)}-{j}.png' for f in H for j in range(1, 5)], 4, 14, 176, 176, f'{out}/postavy/host-usta', (('l', 1), ('m', .667)), 88)
    json.dump([json.load(open(f + '.json'))[:2] for f in H], open(root + '/src/assets/usta.json', 'w'))
else: print('chybí moderátor')
for f in glob.glob(rek + '/*.png'): load(f).save(f'{out}/rekvizity/{os.path.basename(f)[:-4]}.webp', quality=88, method=6)
if glob.glob(vr + '/*.exr'): subprocess.run([sys.executable, here + '/barvy.py', vr, out + '/studio'], check=True)
