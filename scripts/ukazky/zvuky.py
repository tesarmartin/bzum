"""Ukázky nástrojů a melodií ze skutečných nahrávek VSCO-2-CE (CC0). python3 zvuky.py <složka VSCO> <výstup> → mp3 a zvuky.json
Melodie jsou lidové nebo od dávno zemřelých skladatelů, zahrané znovu notu po notě."""
import glob, json, hashlib, os, re, subprocess, sys
import numpy as np
V, OUT = sys.argv[1:3]; SR = 44100
SET = {'klavir': ('Keys/Upright Piano/Player_dyn2_rr1_*.wav', 2.2), 'housle': ('Strings/Solo Violin/Arco Vib/*_f.wav', .18), 'trubka': ('Brass/Trumpet/susvib/*_v2_rr1.wav', .12), 'fletna': ('Woodwinds/Flute/susvib/*_v1_1.wav', .15),
  'varhany': ('Keys/Organ/Loud/Rode_Man3*.wav', .25), 'harfa': ('Strings/Harp/*.wav', 2.0), 'zvonkohra': ('Percussion/Glock/*.wav', 2.0), 'xylofon': ('Percussion/Xylo/*.wav', .8), 'violoncello': ('Strings/Cello Section/susvib/*_v3_1.wav', .2),
  'tuba': ('Brass/Tuba/sus/*_v2_rr1_Mid.wav', .15), 'klarinet': ('Woodwinds/Clarinet/susLong/*.wav', .15), 'kontrabas': ('Strings/Solo Contrabass/Pizz/*_v1_rr1.wav', 1.0)}
def load(f):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-t', '6', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).copy(); a = np.abs(x); on = np.argmax(a > a.max() * .06); return x[max(0, on - 200):]
def pitch(x):  # autokorelace přes FFT; název souboru neříká spolehlivě oktávu
    s = x[int(.12 * SR):int(.12 * SR) + 16384]
    if len(s) < 8192: s = x[:16384]
    s = (s - s.mean()) * np.hanning(len(s)); n = 2 * len(s); r = np.fft.irfft(np.abs(np.fft.rfft(s, n)) ** 2)[:len(s)]; r /= r[0]
    lo, hi = int(SR / 4200), int(SR / 28); d = np.argmax(r[:hi] < .3) if (r[:hi] < .3).any() else lo; k0 = max(lo, d); best = r[k0:hi].max()
    k = next(i for i in range(k0, hi - 1) if r[i] > .88 * best and r[i] >= r[i - 1] and r[i] >= r[i + 1]); return 69 + 12 * np.log2(SR / k / 440)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
bank = {}
def inst(name):
    if name not in bank:
        L = []
        for f in sorted(glob.glob(f'{V}/{SET[name][0]}')):
            x = load(f); num = re.search(r'(?:rr1_|Open_)(\d+)\.wav$', f) if name in ('klavir', 'varhany') else None
            if num: L.append(((21 + 2 * int(num[1])) if name == 'klavir' else 35 + int(num[1]), x)); continue
            m = re.search(r'_([A-G]#?)(\d)[_.]', os.path.basename(f)); p = pitch(x)
            if m:  # ze jména se vezme tón, z měření oktáva
                pc = NOTE[m[1][0]] + ('#' in m[1]); q = pc + 12 * round((p - pc) / 12)
                if abs(p - q) > 1.2: continue
                p = q
            L.append((p, x))
        bank[name] = L; print(name, len(L), [round(p) for p, _ in L][:40])
    return bank[name]
def tone(name, midi, dur):
    p, x = min(inst(name), key=lambda t: abs(t[0] - midi)); k = 2 ** ((midi - p) / 12); rel = SET[name][1]; n = int((dur + rel) * SR)
    y = np.interp(np.arange(n) * k, np.arange(len(x)), x, right=0); r = int(rel * SR); y[-r:] *= np.linspace(1, 0, r) ** 2; y /= (np.abs(y).max() + 1e-9); return y
def play(name, notes, bpm, shift=0):
    """notes: 'C4:1 E4:.5 -:1' délky v dobách"""
    t, out = 0., np.zeros(int(40 * SR))
    for w in notes.split():
        s, d = w.split(':'); d = float(d) * 60 / bpm
        for one in s.split('+'):
            if one == '-': continue
            m = re.match(r'([A-G])([#b]?)(\d)', one); y = tone(name, NOTE[m[1]] + (m[2] == '#') - (m[2] == 'b') + 12 * (int(m[3]) + 1) + shift, d * .97); i = int(t * SR); out[i:i + len(y)] += y[:len(out) - i]
        t += d
    out = out[:int((t + min(1.4, SET[name][1])) * SR)]; return out
def save(x, key):
    n = int(.25 * SR); x[-n:] *= np.linspace(1, 0, n); x = x / np.abs(x).max() * .82; f = hashlib.sha1(('bzum' + key).encode()).hexdigest()[:10] + '.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'aecho=0.8:0.6:45|70:0.18|0.12,loudnorm=I=-17:TP=-2', '-ar', '44100', '-b:a', '80k', f'{OUT}/{f}'], input=x.astype(np.float32).tobytes(), check=True); return f
res = []
PH = 'C4:.75 D4:.25 E4:.5 F4:.5 G4:1 E4:.5 C4:.5 G4:.5 A4:.5 B4:.5 G4:.5 C5:2'
for name, label, sh, lv in (('klavir', 'Klavír', 0, 1), ('housle', 'Housle', 12, 1), ('trubka', 'Trubka', 0, 1), ('fletna', 'Flétna', 12, 1), ('varhany', 'Varhany', 0, 2), ('harfa', 'Harfa', 0, 2), ('zvonkohra', 'Zvonkohra', 24, 2), ('xylofon', 'Xylofon', 12, 1), ('violoncello', 'Violoncello', -12, 2), ('tuba', 'Tuba', -24, 2), ('klarinet', 'Klarinet', 0, 3), ('kontrabas', 'Kontrabas', -24, 3)):
    res.append({'typ': 'nastroj', 'a': label, 'f': save(play(name, PH, 108, sh), name), 'lv': lv})
def drums(files, pat, key, label, lv):
    out = np.zeros(int(7 * SR)); xs = [load(f) for f in files]
    for i, (t, v, k) in enumerate(pat): x = xs[k % len(xs)] * v; a = int(t * SR); out[a:a + len(x)] += x[:len(out) - a]
    res.append({'typ': 'nastroj', 'a': label, 'f': save(out[:int(5.6 * SR)], key), 'lv': lv})
D = f'{V}/VSCO 1 Percussion/drums/snare/drum1/'
drums([D + 'snare1_f_1.wav', D + 'snare1_f_2.wav', D + 'snare1_mp_1.wav'], [(b * .5 + o, v, k) for b in range(9) for o, v, k in ((0, 1, 0), (.125, .45, 2), (.25, .7, 1), (.375, .45, 2))], 'bubinek', 'Malý buben', 1)
T = sorted(glob.glob(f'{V}/Percussion/Timpani/Timpani*_v3_rr1_Sum.wav')); drums(T, [(i * .42, 1, k) for i, k in enumerate((0, 0, 3, 0, 2, 2, 4, 0, 3, 0))], 'tympany', 'Tympány', 2)
R = sorted(glob.glob(f'{V}/VSCO 1 Percussion/varMetal/triangle/1/*.wav')); drums(R[-3:], [(i * .9, 1, i) for i in range(5)], 'triangl', 'Triangl', 2)
M = [  # název, autor/druh, nástroj, tempo, noty, obtížnost, i pro děti
 ('Skákal pes přes oves', 'klavir', 112, 'G4:1 G4:1 E4:2 G4:1 G4:1 E4:2 G4:1 G4:1 A4:1 G4:1 G4:2 F4:2 F4:1 F4:1 D4:2 F4:1 F4:1 D4:2 F4:1 F4:1 G4:1 F4:1 F4:2 E4:2', 1, 9),
 ('Kočka leze dírou', 'fletna', 116, 'C5:1 D5:1 E5:1 F5:1 G5:2 G5:2 A5:1 A5:1 G5:2 A5:1 A5:1 G5:2 F5:1 F5:1 F5:1 F5:1 E5:2 E5:2 D5:1 D5:1 G5:2', 1, 9),
 ('Ovčáci, čtveráci', 'klavir', 120, 'C4:1 E4:1 G4:2 C4:1 E4:1 G4:2 E4:.5 E4:.5 D4:.5 E4:.5 F4:1 D4:1 E4:.5 E4:.5 D4:.5 E4:.5 F4:1 D4:1 E4:1 D4:1 C4:2', 1, 9),
 ('Rolničky', 'zvonkohra', 132, 'E6:1 E6:1 E6:2 E6:1 E6:1 E6:2 E6:1 G6:1 C6:1.5 D6:.5 E6:4 F6:1 F6:1 F6:1.5 F6:.5 F6:1 E6:1 E6:1 E6:.5 E6:.5 E6:1 D6:1 D6:1 E6:1 D6:2 G6:2', 1, 9),
 ('Bratře Kubo', 'klavir', 124, 'C4:1 D4:1 E4:1 C4:1 C4:1 D4:1 E4:1 C4:1 E4:1 F4:1 G4:2 E4:1 F4:1 G4:2 G4:.5 A4:.5 G4:.5 F4:.5 E4:1 C4:1 G4:.5 A4:.5 G4:.5 F4:.5 E4:1 C4:1', 1, 9),
 ('Hodně štěstí, zdraví', 'trubka', 104, 'G4:.75 G4:.25 A4:1 G4:1 C5:1 B4:2 G4:.75 G4:.25 A4:1 G4:1 D5:1 C5:2 G4:.75 G4:.25 G5:1 E5:1 C5:1 B4:1 A4:2', 1, 9),
 ('Tichá noc', 'varhany', 92, 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3', 1, 9),
 ('Óda na radost', 'violoncello', 116, 'E3:1 E3:1 F3:1 G3:1 G3:1 F3:1 E3:1 D3:1 C3:1 C3:1 D3:1 E3:1 E3:1.5 D3:.5 D3:2', 2, 13),
 ('Pro Elišku', 'klavir', 132, 'E5:.5 D#5:.5 E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 A4:1 -:.5 C4:.5 E4:.5 A4:.5 B4:1 -:.5 E4:.5 G#4:.5 B4:.5 C5:1.5', 2, 13),
 ('Osudová symfonie', 'violoncello', 108, '-:.5 G3:.5 G3:.5 G3:.5 Eb3:3 -:.5 F3:.5 F3:.5 F3:.5 D3:3.5', 2, 0),
 ('Malá noční hudba', 'housle', 132, 'G4:1 -:.5 D4:.5 G4:1 -:.5 D4:.5 G4:.5 D4:.5 G4:.5 B4:.5 D5:2 C5:1 -:.5 A4:.5 C5:1 -:.5 A4:.5 C5:.5 A4:.5 F#4:.5 A4:.5 D4:2', 2, 0),
 ('Vltava', 'housle', 168, 'B4:.5 E5:1 F#5:.5 G5:1 A5:.5 B5:1.5 B5:1.5 C6:1.5 C6:1.5 B5:3 A5:1.5 A5:1.5 G5:1.5 G5:1.5 F#5:1.5 F#5:1.5 E5:3', 2, 13),
 ('Novosvětská symfonie', 'klarinet', 60, 'E4:.75 G4:.25 G4:1 E4:.75 D4:.25 C4:1 D4:.5 E4:.5 G4:.75 E4:.25 D4:2 E4:.75 G4:.25 G4:1 E4:.75 D4:.25 C4:1 D4:.5 E4:.5 D4:.75 C4:.25 C4:2', 2, 0),
 ('Jaro z Čtvera ročních dob', 'housle', 104, 'E5:1 G#5:.5 G#5:.5 G#5:.5 F#5:.25 E5:.25 B5:1.5 B5:.25 A5:.25 G#5:.5 G#5:.5 G#5:.5 F#5:.25 E5:.25 B5:2', 2, 0),
 ('Labutí jezero', 'klarinet', 96, 'F#5:2 B4:.5 C#5:.5 D5:.5 E5:.5 F#5:1.5 D5:.5 F#5:1.5 D5:.5 F#5:1.5 B4:.5 D5:.5 B4:.5 G4:.5 D5:.5 B4:2', 2, 0),
 ('Svatební pochod', 'varhany', 88, 'G4:1 C5:.75 C5:.25 C5:2 G4:1 D5:.75 B4:.25 C5:2 G4:1 C5:.75 F5:.25 F5:1 E5:.75 D5:.25 C5:1 B4:.75 C5:.25 D5:2', 2, 13)]
for name, i, bpm, notes, lv, age in M: res.append({'typ': 'melodie', 'a': name, 'f': save(play(i, notes, bpm), name), 'lv': lv, 'age': age})
json.dump(res, open(f'{OUT}/../../scripts/ukazky/zvuky.json', 'w'), ensure_ascii=False, indent=0)
