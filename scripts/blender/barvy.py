"""Složí světelné vrstvy studia do barev jednotlivých kol: python3 barvy.py <vrstvy> <výstup>"""
import sys, os, numpy as np
from PIL import Image
import bpy
KOLA = dict(main=('#14c8dc', '#0a4a78'), fast=('#2ea8ff', '#0b3fa0'), truth=('#b98cff', '#4b259f'), buzzer=('#ff4a5e', '#8d1030'), bomb=('#ff7330', '#8f1d10'), bet=('#ffc53d', '#8a4a05'), guess=('#25dcbc', '#07595f'), sabotage=('#ff5fae', '#7a1260'), steal=('#6fe05a', '#11603a'), order=('#6b9dff', '#1f2f9c'), race=('#ff9238', '#9a2a14'), gold=('#ffd257', '#96430f'), pie=('#ff8fb4', '#a01f55'), boil=('#ff6a3d', '#96210a'), dare=('#b7e04a', '#3f6a10'), snap=('#ffe14a', '#7a5a00'), slow=('#8fd8ff', '#1d5a86'))
def lin(h): c = np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]); return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
def exr(p): i = bpy.data.images.load(os.path.abspath(p)); w, h = i.size; a = np.empty(w * h * i.channels, np.float32); i.pixels.foreach_get(a); return a.reshape(h, w, i.channels)[::-1, :, :3]
def blur(a, r):
    from scipy.ndimage import gaussian_filter
    k = max(1, r // 4); s = a[::k, ::k]; b = np.stack([gaussian_filter(s[..., i], r / k) for i in range(3)], -1); from skimage.transform import resize
    return resize(b, a.shape, order=1, preserve_range=True).astype(np.float32)
def tone(x):  # filmová křivka
    a, b, c, d, e = 2.51, .03, 2.43, .59, .14; y = np.clip(x * (a * x + b) / (x * (c * x + d) + e), 0, 1); return np.where(y <= .0031308, y * 12.92, 1.055 * y ** (1 / 2.4) - .055)
if __name__ == '__main__':
    src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True); only = sys.argv[3].split(',') if len(sys.argv) > 3 else KOLA
    for view in ('quiz', 'panel'):
        if not os.path.exists(f'{src}/{view}-w.exr'): continue
        L = {k: exr(f'{src}/{view}-{k}.exr') for k in 'wab'}; G = {k: blur(np.minimum(v, 6), 14) * .10 + blur(np.minimum(v, 6), 60) * .10 for k, v in L.items()}   # záře kolem světel
        for n in only:
            k1, k2 = lin(KOLA[n][0]), lin(KOLA[n][1]); x = (L['w'] * .62 + G['w'] * .5) + (L['a'] * .62 + G['a'] * .55) * k1 + (L['b'] * .55 + G['b'] * .5) * (k2 * 1.5 + k1 * .06)
            h, w = x.shape[:2]; v = np.linspace(0, 1, h)[:, None, None]; u = np.linspace(-1, 1, w)[None, :, None]; x = x * (.42 + .58 * np.clip(v / .5, 0, 1) ** 1.3) * (1 - .38 * np.abs(u) ** 2.6)      # nahoře tma pro text, okraje ztlumené
            g = x.mean(-1, keepdims=True); x = np.maximum(g + (x - g) * 1.12, 0); y = tone(x * .72); y = np.clip(y + np.random.default_rng(1).normal(0, .003, y.shape[:2])[..., None], 0, 1); im = Image.fromarray((y * 255 + .5).astype(np.uint8)); im = im if im.width == 1920 else im.resize((1920, 1080), Image.LANCZOS); im.save(f'{dst}/{view}-{n}.webp', quality=82, method=6)
