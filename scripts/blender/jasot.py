"""python3 jasot.py <vrstvy s JASOT=1>: z jásajícího hlediště vyřízne jen to, co se liší od klidného, a uloží průhledné obrázky <záběr>-<světlo>-jasot.webp."""
import sys, os, glob, subprocess, tempfile, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
here = os.path.dirname(os.path.abspath(__file__)); dst = os.path.abspath(here + '/../../public/show/studio'); tmp = tempfile.mkdtemp(); subprocess.run([sys.executable, here + '/barvy.py', sys.argv[1], tmp], check=True)
D = {}
for f in glob.glob(tmp + '/*.webp'):
    n = os.path.basename(f)[:-5]; v = n.split('-')[0]; b = np.array(Image.open(f).convert('RGB')).astype(np.float32); a = np.array(Image.open(f'{dst}/{n}.webp').convert('RGB')).astype(np.float32)
    D.setdefault(v, []).append(gaussian_filter(np.abs(a - b).max(-1), 3))
M = {v: np.clip((gaussian_filter(np.clip((np.mean(l, 0) - 5) / 5, 0, 1), 5) - .08) * 2.4, 0, 1) for v, l in D.items()}          # stejná maska pro všechna světla
for f in glob.glob(tmp + '/*.webp'):
    n = os.path.basename(f)[:-5]; m = M[n.split('-')[0]]; im = np.dstack([np.array(Image.open(f).convert('RGB')), (m * 255).astype(np.uint8)]); im[m == 0] = 0; ys = np.where(m.max(1) > 0)[0]
    Image.fromarray(im).save(f'{dst}/{n}-jasot.webp', quality=76, method=6, alpha_quality=70)
for v, m in M.items(): print(v, 'zakryto', round(float((m > .5).mean()), 3), 'radky', np.where(m.max(1) > .5)[0][[0, -1]])
