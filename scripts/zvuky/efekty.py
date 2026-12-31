"""Efekty hrané skutečnými nástroji. python3 efekty.py <složka s VSCO-2-CE> <výstup>
Vzorky: VS Chamber Orchestra Community Edition (CC0), https://github.com/sgossner/VSCO-2-CE"""
import sys, os, re, glob, subprocess, numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly, butter, sosfilt, fftconvolve
SRC, OUT = sys.argv[1:3]; SR = 48000; os.makedirs(OUT, exist_ok=True); rng = np.random.default_rng(3)
PC = {'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11}
def load(f):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout
    x = np.frombuffer(r, np.float32).reshape(-1, 2).astype(float); a = abs(x).max(1); on = np.argmax(a > a.max() * .03); x = x[max(0, on - 96):]; return x / abs(x).max()
def pitch(x, pc):
    """Názvy vzorků mají různě posunuté oktávy, výška se proto měří."""
    s = x[int(.06 * SR):int(.06 * SR) + 16384].mean(1); s = np.pad(s, (0, max(0, 16384 - len(s)))) * np.hanning(16384); F = abs(np.fft.rfft(s, 65536)); best, top = 60, -1
    for m in range(24 + pc, 109, 12):
        f = 440 * 2 ** ((m - 69) / 12); e = 0; odd = 0
        for h in range(1, 9):
            i = int(round(f * h * 65536 / SR)); w = max(2, int(i * .012)); v = F[max(0, i - w):i + w + 1].max() if i + w < len(F) else 0; e += v / h ** .5
            if h % 2: odd += v
        e *= 1 if odd > .25 * e else .3
        if e > top * 1.04: best, top = m, e
    return best
class Inst:
    def __init__(s, pat):
        L = []
        for f in sorted(glob.glob(f'{SRC}/{pat}')):
            m = re.search(r'_([A-G]#?)(-?\d)(?=[_.])', os.path.basename(f)); 
            if m: x = load(f); L.append((pitch(x, PC[m[1]]), PC[m[1]] + 12 * int(m[2]), x))
        off = int(np.median([a - b for a, b, _ in L])); s.n = {b + off: x for _, b, x in L}; print(pat, off, sorted(s.n), sum(a != b + off for a, b, _ in L), 'z', len(L), 'změřeno jinak')
    def __call__(s, m, len_=None, vol=1., rel=.08):
        k = min(s.n, key=lambda q: abs(q - m) + (.1 if q > m else 0)); r = 2 ** ((m - k) / 12); x = s.n[k]
        n = int(len(x) / r); t = np.arange(n) * r; x = np.stack([np.interp(t, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
        return cut(x, len_, rel) * vol
def cut(x, len_, rel=.08):
    if len_ is None: return x.copy()
    n = min(len(x), int((len_ + rel) * SR)); x = x[:n].copy(); q = min(n, int(rel * SR)); x[-q:] *= (np.cos(np.linspace(0, np.pi, q)) * .5 + .5)[:, None]; return x
def pan(x, p): return x * np.array([min(1, 1 - p), min(1, 1 + p)])
class Mix:
    def __init__(s, len_): s.x = np.zeros((int(len_ * SR), 2))
    def put(s, x, at, v=1., p=0.): i = int(at * SR); n = min(len(x), len(s.x) - i); s.x[i:i + n] += pan(x[:n], p) * v; return s
def room(x, wet=.16, len_=1.1):
    n = int(len_ * SR); h = rng.normal(size=(n, 2)) * np.exp(-6.2 * np.arange(n) / n)[:, None]; h = sosfilt(butter(2, [250, 6500], 'band', fs=SR, output='sos'), h, axis=0); h /= np.sqrt((h ** 2).sum(0))
    return x + wet * np.stack([fftconvolve(x[:, c], h[:, c])[:len(x)] for c in (0, 1)], 1) * 1.6
def save(name, m, lufs=-15., wet=.16, tail=.25):
    x = room(m.x, wet); q = int(tail * SR); x[-q:] *= np.linspace(1, 0, q)[:, None] ** 1.5; x = sosfilt(butter(2, 45, 'high', fs=SR, output='sos'), x, axis=0)
    # Hlasitost podle nejhlasitější půlvteřiny, špičky zaoblí měkký omezovač.
    k = sosfilt(butter(2, [120, 9000], 'band', fs=SR, output='sos'), x, axis=0); w = int(.3 * SR); e = np.convolve((k ** 2).mean(1), np.ones(w) / w, 'same').max(); x *= 10 ** (lufs / 20) / np.sqrt(e); x = np.tanh(x * .9) / .9; x *= min(1, .89 / abs(x).max())
    f = f'{OUT}/{name}'; wavfile.write('/tmp/ef.wav', SR, x.astype(np.float32)); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/ef.wav', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '112k', f + '.mp3'], check=True)

TR, TRL, HM = Inst('Brass/Trumpet/stac/*.wav'), Inst('Brass/Trumpet/sus/*.wav'), Inst('Brass/Trumpet/harmonM-sus/*.wav')
TB, TBL, FALL, VIB = Inst('Brass/Tenor Trombone/stac/*.wav'), Inst('Brass/Tenor Trombone/sus/*.wav'), Inst('Brass/OldTrombone/Fall/*.wav'), Inst('Brass/OldTrombone/Vibrato/*.wav')
TU, HO, GL, XY, HA = Inst('Brass/Tuba/stac/*.wav'), Inst('Brass/F Horn/stac/*.wav'), Inst('Percussion/Glock/*.wav'), Inst('Percussion/Xylo/*.wav'), Inst('Strings/Harp/*.wav')
P = lambda n: load(f'{SRC}/Percussion/{n}.wav')
CR, CRS, SW, SWL, BT, GO, CL, CL2, TRI, SN, BD = P('cymbal-crash1_mf_rr1'), P('cymbal-crashshort_v1'), P('susCymb1-cresc-Short_v1'), P('susCymb1-cresc-Median_v1'), P('BellTree_Stroke1_v1_Sum'), P('gongHit_f'), P('Claves1_Hit_v3_rr1_Sum'), P('Claves1_Hit_v2_rr2_Sum'), P('Triangle3-Hit_v2_rr1_Sum') if os.path.exists(f'{SRC}/Percussion/Triangle3-Hit_v2_rr1_Sum.wav') else P('susCymb1-hit-bell_mf'), P('Snare2-HitSN_v3_rr1_Sum') if os.path.exists(f'{SRC}/Percussion/Snare2-HitSN_v3_rr1_Sum.wav') else P('Claves1_Hit_v1_rr1_Sum'), P('BDrumNewhit_v5_rr1_Sum')
def brass(M, notes, at, len_, v=1., long=False):
    """Akord žesťů rozdělený shora mezi dvě trubky, trombon a tubu."""
    for i, n in enumerate(sorted(notes, reverse=True)):
        I = (TRL if long else TR) if n >= 60 else (TBL if long else TB) if n >= 43 else TU
        M.put(I(n, len_, rel=.1), at + rng.uniform(0, .008), v * (.55 if i else .7), (-.25, .2, -.1, .3, 0)[i % 5])
def swell(M, x, end, v): i = np.argmax(np.convolve(abs(x).max(1), np.ones(480) / 480, 'same')) / SR; s = max(0, i - end); M.put(cut(x[int(s * SR):], min(i, end), .12), max(0, end - i), v)

# --- správně: krátký vzestup zvonkohry a žesťů, tři podoby ---
for k, (arp, last) in enumerate((((72, 76, 79), (84, 79, 76, 60, 48)), ((74, 78, 81), (86, 81, 78, 62, 50)), ((70, 74, 77), (82, 77, 74, 58, 46)))):
    M = Mix(1.5)
    for i, n in enumerate(arp): M.put(GL(n + 12), i * .07, .34, -.2 + i * .2); M.put(XY(n + 12, .2), i * .07, .22)
    brass(M, [n - 12 if j == 0 else n for j, n in enumerate(last)], .21, .3); M.put(GL(last[0] + 12), .21, .4); M.put(cut(CRS, .7, .3), .21, .12); save(f'right-{k + 1}', M, -15)
# --- špatně: dva sestupné tóny trombonu a tuby ---
for k, (a, b) in enumerate(((55, 51), (53, 48), (56, 51))):
    M = Mix(1.35)
    for n, v in ((a, .8), (a - 6, .55), (a - 24, .5)): M.put((TB if n > 42 else TU)(n, .18), 0, v)
    for n, v in ((b, .85), (b - 6, .6), (b - 24, .6)): M.put((TBL if n > 42 else TU)(n, .5, rel=.2), .26, v)
    M.put(cut(BD, .5, .2), .26, .3); save(f'wrong-{k + 1}', M, -16, .1)
# --- fanfáry: delší pro vítěze ---
for k, key in enumerate((0, -2)):
    M = Mix(4.2); tr = lambda *n: [x + key for x in n]
    for t in (0, .14, .28): brass(M, tr(67, 64, 60, 48), t, .09)
    brass(M, tr(72, 67, 64, 48, 36), .42, .34); brass(M, tr(71, 67, 62, 43), .84, .12); brass(M, tr(74, 71, 67, 43), .98, .12); brass(M, tr(76, 72, 67, 60, 48), 1.12, 1.7, .85, True); brass(M, tr(84, 79, 48, 36), 1.12, .3, .8)
    M.put(cut(CR, 2.6, .6), 1.12, .42); M.put(cut(BD, 1), 1.12, .5); [M.put(GL(n + key), 1.12 + i * .08, .22, .2) for i, n in enumerate((84, 88, 91, 96))]; save(f'fanfare-{k + 1}', M, -13.5)
# --- odhalení, gong, úder při nástupu kola ---
M = Mix(1.7); swell(M, SW, .32, .35); brass(M, (72, 67, 64, 48), .32, .22, .7); [M.put(GL(n), .32 + i * .05, .26, -.2 + i * .13) for i, n in enumerate((84, 88, 91, 96))]; save('reveal-1', M, -17)
M = Mix(1.7); swell(M, SW, .3, .3); [M.put(HA(n), .02 + i * .035, .5) for i, n in enumerate((60, 64, 67, 72, 76, 79, 84, 88))]; M.put(GL(96), .32, .3); save('reveal-2', M, -17)
M = Mix(2.6); M.put(cut(GO, 2.2, .4), 0, 1); M.put(GL(79), 0, .1); save('gong-1', M, -17, .1, .8)
M = Mix(2.4); swell(M, SWL, .55, .5); brass(M, (67, 63, 60, 48, 36), .55, .2); brass(M, (72, 67, 64, 48, 36), .8, .5, 1, False); M.put(cut(CR, 1.4, .4), .8, .3); M.put(cut(BD, .8), .8, .5); save('kolo-1', M, -15)
# --- smutný pozoun ---
M = Mix(2.9)
for i, n in enumerate((58, 57, 56)): M.put(TBL(n, .26, rel=.1), i * .36, .8)
v = VIB(55, 1.3, rel=.4); M.put(v, 1.08, .95); save('trombone-1', M, -15, .12)
# --- drobnosti ---
M = Mix(1.1); [M.put(GL(n), i * .07, .5, -.2 + i * .2) for i, n in enumerate((79, 84, 88))]; save('join-1', M, -20)
M = Mix(.45); M.put(XY(79, .1), 0, .5); M.put(XY(84, .15), .05, .5); save('pop-1', M, -22, .08, .1)
M = Mix(.3); M.put(CL, 0, .8); save('clock-1', M, -19, .05, .1); M = Mix(.3); M.put(CL2, 0, .8); save('clock-2', M, -19, .05, .1)
M = Mix(1.6); [M.put(cut(TRI, .5), i * .09, .3) for i in range(2)]; [M.put(GL(n), .18 + i * .05, .4) for i, n in enumerate((91, 96, 100))]; save('cash-1', M, -18)
