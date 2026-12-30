"""Další kostýmy, postavy 12–19. Stejná pravidla jako v kostymy.py: oblečení jsou slupky podle těla."""
import numpy as np
from hlina import rot, smin, smax, mat, lin
from kostymy import A, W, INK, RED, GOLD, F, star, neckline, cuffs, human, strands, cap_hair, tash

def prebarvi(o, f):
    """Přebarví hotovou hlavu: f(body, barvy) vrátí nové barvy."""
    me = o.data; n = len(me.vertices); V = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); c = me.color_attributes['barva'].data; C = np.empty(n * 4, np.float32); c.foreach_get('color', C); C = C.reshape(-1, 4); C[:, :3] = f(V, C[:, :3]); c.foreach_set('color', C.ravel())
def mix(C, col, t): t = np.clip(t, 0, 1)[:, None]; return C * (1 - t) + lin(col) * t
def rasy(G, out):
    d = G.far()
    for s in (1, -1):
        for (x, z), (u, v) in (((.158, .402), (.032, .022)), ((.176, .378), (.036, .01)), ((.134, .418), (.022, .03))): d = np.minimum(d, G.cap((s * x, -.285 + (x - .13) * .5, z), (s * (x + u), -.292 + (x - .13) * .5, z + v), .0075, .002))
    out.append(G.mesh(d, 'rasy', mat('#1d120c', 'plst'), 1))
def dlouhe(G, base, hr, out, kind='vlasy', length=-.09, puff=1.):
    h = cap_hair(G, base, .042, .525, -.06, .1)
    for s in (1, -1): h = smin(h, G.path([(s * .25, .02, .43), (s * .315, .0, .22), (s * .32, -.03, .06), (s * .3, -.06, length)], [.075, .082 * puff, .085 * puff, .035], .05), .05)
    h = smin(h, G.path([(0, .2, .34), (0, .25, .08), (0, .22, -.07)], [.18, .18, .12], .05), .08)
    h = smax(strands(G, h, 30, .009), -(np.maximum(np.sqrt((G.x / .235) ** 2 + ((G.z - .26) / .285) ** 2) * .235 - .235, G.y + .06)), .03); out.append(G.mesh(h, 'vlasy', mat(hr, kind), 1))

def princezna():
    pk, lt = '#0f9c98', '#c4f0e6'; v = mat(pk, 'latka'); hr = '#7a3f1c'; gold = mat(GOLD, 'kov')
    def dress(e, add):
        G, b = e['G'], e['body']; a = np.arctan2(G.x, G.y); sk = smin(G.cyl((0, .01, -.17), .43, .29, .03, r2=.2, oval=.9), G.ell((0, .01, -.1), (.36, .31, .2)), .1) + .013 * np.sin(a * 13) * np.clip(.08 - G.z, 0, .4) * 2.2
        d = smax(smin(b - .012, sk, .07), -(G.z + .44 + .018 * np.sin(a * 10)), .012); add(smax(d, -neckline(e, .125), .01), v)
        add(np.maximum(d - .01, np.maximum(np.abs(G.x) - (.045 + .42 * np.clip(.06 - G.z, 0, .6)), G.y)), mat(lt, 'latka')); add(np.maximum(d - .014, np.abs(G.z - .06) - .024), gold)
        add(np.maximum(d - .016, np.abs(G.z + .4 + .018 * np.sin(a * 10)) - .022), mat('#f4fffb', 'latka')); puffs = G.far()
        for s, el, wr, dr, *_ in e['hands']: puffs = np.minimum(puffs, G.ell((s * .215, 0, .43), (.125, .115, .11)))
        add(smax(puffs + .006 * np.sin(np.arctan2(G.y, G.z - .43) * 12), -neckline(e, .12), .01), mat(lt, 'latka')); cuffs(e, add, mat('#f4fffb', 'latka'), .02, .014)
        n = G.far()
        for t in np.linspace(-1.2, 1.2, 13): n = np.minimum(n, G.ell((.125 * np.sin(t), -.06 - .115 * np.cos(t), .5 - .055 * np.cos(t)), .0135))
        add(n, mat('#fdf6ee', 'lak')); add(G.ell((0, -.195, .415), (.024, .014, .028)), mat('#e01e4a', 'lak'))
    def hair(G, base, out):
        dlouhe(G, base, hr, out, 'vlasy', -.1, 1.1); fr = G.far()
        for s in (1, -1): fr = np.minimum(fr, G.path([(s * .02, -.17, .67), (s * .13, -.25, .59), (s * .215, -.22, .47), (s * .26, -.15, .36)], [.05, .05, .04, .012], .03))
        out.append(G.mesh(strands(G, fr, 26, .003), 'ofina', mat(hr, 'vlasy'), 1)); rasy(G, out)
        x, y, z = G.loc((0, -.005, .655), rot(.1, 0, 0)); a = np.arctan2(x, -y); r = np.sqrt(x * x + y * y); pt = .075 + .095 * np.exp(-(a / .16) ** 2) + .05 * np.exp(-((np.abs(a) - .5) / .13) ** 2) + .028 * np.exp(-((np.abs(a) - .95) / .12) ** 2)
        out.append(G.mesh(smax(np.abs(r - .235 - .12 * z) - .012, np.maximum(-z, np.maximum(z - pt, np.abs(a) - 1.5)), .006), 'korunka', gold, 1)); g = G.far()
        for t, h in ((0, .19), (.5, .145), (-.5, .145)): q = .237 + .12 * h; g = np.minimum(g, G.ell((np.sin(t) * q, -.005 - np.cos(t) * q * .995 - .1 * h, .655 + h - .1 * np.cos(t) * q), .024))
        out.append(G.mesh(g, 'kameny', mat('#e01e4a', 'lak'))); e_ = np.minimum(G.ell((.31, -.03, .215), .02), G.ell((-.31, -.03, .215), .02)); out.append(G.mesh(e_, 'nausnice', mat('#fdf6ee', 'lak')))
    return dict(dress=dress, long=True, face=human(dict(top=.98, jaw=(.2, .195, .165), nose=(.031, .036, .029), brow=.011), hair, iris='#3c8f58', brow='#5b2d12', lids=(.62, .8)), hand_mat=mat('#f0b088', 'kuze'), hand_size=1.05, legs=mat(lt, 'latka'), shoe=mat('#0b7471', 'lak'))

def viking():
    fur = mat('#7d5a3a', 'kozich'); le = mat('#5a3517', 'kozenka'); st = mat('#aab4b8', 'kov'); hr = '#c2521c'
    def dress(e, add):
        G, b = e['G'], e['body']; add(smax(b - .008, -neckline(e, .1), .01), mat('#3f6b57', 'latka')); t = smax(np.maximum(smin(e['core'], e['arms'] + .02, .03) - .024, -(G.z + .13 + .02 * np.sin(np.arctan2(G.x, G.y) * 9))), -neckline(e, .11), .01); t = np.maximum(t, e['core'] - .06); add(t, le)
        a = np.arctan2(G.x, G.y); add(smax(smin(G.tor((0, .015, .455), .175, .072, flat=.8, oval=.92), G.ell((0, -.13, .4), (.13, .06, .06)), .05) + .012 * np.sin(a * 17) * np.sin(G.z * 60), -neckline(e, .09), .02), fur)
        add(np.maximum(t - .012, np.abs(G.z - .03) - .036), mat('#2e1a0a', 'kozenka')); add(np.maximum(G.ell((0, -.252, .03), (.062, .02, .056)), 9 * 0 - 1), mat(GOLD, 'kov')); add(G.tor((0, -.268, .03), .03, .008, rot(np.pi / 2, 0, 0)), mat('#a86f14', 'kov')); s = G.far()
        for x, z in ((.1, .16), (-.1, .16), (.13, .26), (-.13, .26), (.0, .16), (.1, -.07), (-.1, -.07)): s = np.minimum(s, np.maximum(np.sqrt((G.x - x) ** 2 + (G.z - z) ** 2) - .017, np.maximum(t - .012, G.y)))
        add(s, st); cuffs(e, add, fur, .035, .03)
    def hat(G, base, out):
        out.append(G.mesh(strands(G, cap_hair(G, base, .036, .5, -.02, .16), 30, .008), 'vlasy', mat(hr, 'vlasy'), 1))
        beard = smin(np.maximum(base - .035, np.maximum(G.z - .24, -(np.abs(G.x) - .0) - 9)), G.ell((0, -.17, .03), (.18, .13, .13)), .06); beard = smin(beard, G.ell((0, -.21, -.05), (.1, .08, .08)), .06); beard = smax(beard, -np.maximum(np.sqrt((G.x / .09) ** 2 + ((G.z - .158) / .04) ** 2) * .04 - .04, G.y), .012); beard = smax(beard, G.y - .06, .03)
        out.append(G.mesh(beard + .01 * np.sin(G.x * 70 + 6 * np.sin(G.z * 20)), 'vousy', mat(hr, 'vousy'), 1)); out.append(G.mesh(strands(G, tash(G, base, hr, .13, .214, .032, .04), 40, .002), 'knir', mat(hr, 'vousy'), 1)); br, ga = G.far(), G.far()
        for s in (1, -1):
            for i in range(4): br = smin(br, G.ell((s * (.12 + .004 * i), -.255 + .004 * i, .02 - i * .04), (.03, .026, .026)), .008)
            ga = np.minimum(ga, G.tor((s * .133, -.245, -.092), .0225, .01))
        out.append(G.mesh(br, 'copy', mat(hr, 'vousy'), 1)); out.append(G.mesh(ga, 'gumicky', mat(GOLD, 'kov')))
        dome = smax(G.ell((0, .01, .5), (.318, .318, .3)), -(G.z - .5), .01); out.append(G.mesh(dome, 'prilba', st, 1)); bd = np.minimum(np.maximum(dome - .014, np.abs(G.z - .53) - .034), np.maximum(dome - .012, np.minimum(np.abs(G.x), np.abs(G.y - .01)) - .024)); bd = np.maximum(bd, .49 - G.z); out.append(G.mesh(bd, 'obruc', mat(GOLD, 'kov'), 1)); r_ = G.far()
        for i in range(12): t = i / 12 * 2 * np.pi + .26; r_ = np.minimum(r_, G.ell((np.sin(t) * .335, .01 - np.cos(t) * .335, .53), .0145))
        out.append(G.mesh(r_, 'nyty', st)); ho, hb = G.far(), G.far()
        for s in (1, -1): ho = np.minimum(ho, G.path([(s * .3, .01, .62), (s * .4, .0, .645), (s * .475, -.01, .73), (s * .485, -.02, .84), (s * .455, -.03, .93)], [.07, .062, .05, .032, .006], .02)); hb = np.minimum(hb, G.cap((s * .285, .01, .615), (s * .335, .008, .628), .078, .074))
        out.append(G.mesh(ho + .003 * np.sin(G.z * 90 + G.x * 60), 'rohy', mat('#efe4c8', 'plast'), 1)); out.append(G.mesh(hb, 'objimky', mat(GOLD, 'kov'), 1))
    return dict(dress=dress, long=True, face=human(dict(top=1.0, nose=(.05, .05, .043), brow=.02), hat, skin='#eeaa84', iris='#3a7ca8', brow=hr), hand_mat=mat('#eeaa84', 'kuze'), hand_size=1.2, legs=mat('#5b4a3a', 'latka'), shoe=mat('#4a2c14', 'kozenka'), boot=.2, fat=1.18)

def ninja():
    bl = mat('#1d2027', 'latka'); dk = mat('#2c313b', 'latka'); re = mat('#c8141f', 'latka')
    def dress(e, add):
        G, b = e['G'], e['body']; c = smin(b - .02, G.cyl((0, 0, -.07), .245, .1, .03, oval=.86), .05) + .005 * np.sin(np.arctan2(G.x, G.y) * 11) * np.clip(-G.z, 0, .3) * 3; add(smax(c, -neckline(e, .1), .01), bl)
        lap = np.maximum(np.maximum(c - .012, np.abs(G.x - .55 * (G.z - .2)) - .03), np.maximum(G.y, .03 - G.z)); lap2 = np.maximum(np.maximum(c - .008, np.abs(G.x + .55 * (G.z - .2)) - .03), np.maximum(G.y, .2 - G.z)); add(np.minimum(lap, lap2), dk, 1)
        add(np.maximum(c - .016, np.abs(G.z - .02) - .04), re); add(G.ell((.05, -.262, .02), (.042, .03, .036)), re); tail = np.minimum(G.path([(.05, -.262, .0), (.09, -.285, -.08), (.075, -.29, -.17)], [.022, .026, .022]), G.path([(.045, -.262, .0), (.02, -.285, -.07), (.0, -.29, -.13)], [.022, .026, .022])); add(tail, re)
        for w in (.02, .075): cuffs(e, add, dk, w, .016)
        add(np.maximum(np.maximum(b - .03, np.abs(G.x + G.z * .95 - .33) - .02), .05 - G.z), mat('#5a3517', 'kozenka'), 1)
        R = rot(0, -.72, 0); hn = G.cap((.27, .2, .5), (.41, .2, .64), .03); add(G.cap((-.1, .22, .1), (.24, .2, .47), .036), mat('#101216', 'lak')); add(hn + .004 * np.sin((G.x + G.z) * 90), mat('#8c1420', 'latka')); add(np.maximum(G.cap((.25, .2, .48), (.268, .2, .498), .062), 9 * 0 - 1), mat(GOLD, 'kov')); add(G.ell((.42, .2, .65), .034), mat(GOLD, 'kov'))
    def kukla(G, base, out):
        slit = np.maximum(np.sqrt((G.x / .245) ** 2 + ((G.z - .352) / .098) ** 2) * .098 - .098, G.y + .04); sh = smax(base - .022, -slit, .016); fold = .006 * np.sin(G.z * 62 + 5 * G.x) * (G.z < .22); out.append(G.mesh(sh + fold, 'kukla', bl, 1)); out.append(G.mesh(np.maximum(np.maximum(base - .032, G.z - .248 + .25 * G.x ** 2), .02 - G.z) + .007 * np.sin(G.z * 55 + 9 * G.x ** 2), 'rouska', dk, 1))
        z0 = .5 + .12 * G.y; out.append(G.mesh(np.maximum(base - .037, np.abs(G.z - z0) - .04), 'celenka', re, 1)); pl = np.maximum(np.maximum(base - .049, G.y), smax(np.abs(G.x) - .1, np.abs(G.z - z0) - .034, .01)); out.append(G.mesh(pl, 'plisek', mat('#b9c3c8', 'kov'), 1)); out.append(G.mesh(np.maximum(np.maximum(star(G, (0, 0, .463), .032, 9), base - .056), G.y), 'znak', mat('#3c4650', 'kov')))
        out.append(G.mesh(np.minimum(G.ell((.27, .15, .5), .045), np.minimum(G.path([(.28, .15, .5), (.4, .18, .49), (.52, .16, .55)], [.026, .04, .03], .01), G.path([(.28, .15, .49), (.4, .19, .41), (.5, .18, .35)], [.026, .038, .03], .01))), 'uzel', re, 1))
    return dict(dress=dress, long=True, face=human(dict(brow=.018, noears=True), kukla, skin='#e8b58c', iris='#4a3018', brow='#15110f', lids=(.42, .62)), hand_mat=mat('#24272e', 'latka'), legs=bl, shoe=mat('#15171c', 'plst'), boot=.17)

def klaun():
    ye = '#ffc928'; c1, c2 = '#1f86d8', '#e8392c'
    def dress(e, add):
        G, b = e['G'], e['body']; Y, B_, R_ = lin(ye), lin(c1), lin(c2)
        def dots(V):
            u = np.where(np.abs(V[:, 0]) < .3, V[:, 0], V[:, 1]) / .105; w = V[:, 2] / .105; k = np.floor(w) % 2; r = np.sqrt((((u + .5 * k) % 1) - .5) ** 2 + ((w % 1) - .5) ** 2); t = 1 / (1 + np.exp((r - .23) * 45))[:, None]; q = ((np.floor(u + .5 * k) + np.floor(w)) % 2)[:, None]; return Y * (1 - t) + (B_ * q + R_ * (1 - q)) * t
        c = smin(b - .024, G.ell((0, 0, .02), (.27, .235, .2)), .08); add(smax(c, -neckline(e, .1), .01), mat(ye, 'latka', True), 2, dots); a = np.arctan2(G.x, G.y - .01); r = np.sqrt(G.x ** 2 + (G.y - .01) ** 2)
        for z, rr, col in ((.475, .285, '#ffffff'), (.51, .245, c2)): add(smax(np.abs(G.z - z - .022 * np.sin(a * 15) * np.clip((r - .1) * 8, 0, 1) + .25 * np.clip(r - .13, 0, 1)) - .012, r - rr, .01), mat(col, 'latka'), 1)
        bt = G.far()
        for z in (.33, .2, .06): bt = np.minimum(bt, G.ell((0, -.2 - .11 * np.clip(.4 - z, 0, .2) - .025, z), (.04, .032, .04)))
        add(bt, mat(c2, 'vlna')); cuffs(e, add, mat('#ffffff', 'latka'), .02, .034)
    def vlasy(G, base, out):
        rnd = np.random.RandomState(4)
        for s, col in ((1, '#f07818'), (-1, '#f07818')):
            d = G.far()
            for i in range(34): p = rnd.normal(size=3); p /= np.linalg.norm(p); q = A([s * .335, .04, .42]) + p * A([.115, .15, .165]); d = np.minimum(d, G.ell(q, .056)) if s * q[0] > .2 else d
            out.append(G.mesh(smin(d, G.ell((s * .325, .05, .42), (.11, .14, .16)), .02), 'kudrny', mat(col, 'vlna'), 1))
        out.append(G.mesh(G.ell((0, -.335, .262), .066), 'nos', mat('#e01822', 'lak'), 1)); x, y, z = G.loc((.09, -.03, .655), rot(-.05, .24, 0)); r = np.sqrt(x * x + y * y); out.append(G.mesh(smin(smax(r - .17, np.abs(z) - .013, .01), smax(r - .105 - .03 * z, np.maximum(-z, z - .17), .012), .02), 'klobouk', mat('#1f4fb8', 'plst'), 1)); out.append(G.mesh(np.maximum(np.abs(r - .112) - .006, np.abs(z - .03) - .022), 'stuha', mat(ye, 'latka'), 1)); fl = G.far()
        for i in range(6): t = i / 6 * 6.2832; fl = np.minimum(fl, G.ell((.065 + .035 * np.sin(t), -.165, .72 + .035 * np.cos(t)), (.022, .014, .022)))
        out.append(G.mesh(fl, 'kytka', mat('#ffffff', 'plast'))); out.append(G.mesh(G.ell((.065, -.18, .72), .02), 'stred', mat(ye, 'plast')))
        def f(V, C):
            C = mix(C, '#fff2ea', 1.15 * np.exp(-(((V[:, 0]) / .15) ** 4 + ((V[:, 2] - .155) / .075) ** 4)) * (V[:, 1] < -.1) * .9)
            for s in (1, -1): C = mix(C, '#fff2ea', (np.exp(-(((V[:, 0] - s * .108) / .095) ** 6 + ((V[:, 2] - .385) / .125) ** 6)) * (V[:, 1] < -.08) - .1) * 1.1); C = mix(C, '#f0626a', np.exp(-(((V[:, 0] - s * .205) / .045) ** 4 + ((V[:, 2] - .2) / .042) ** 4)) * (V[:, 1] < -.05))
            return C
        prebarvi(out[0], f)
    return dict(dress=dress, long=True, face=human(dict(top=.98, nose=(.03, .03, .03)), vlasy, iris='#2f8f4a', brow='#1f4fb8', lids=(.6, .78)), hand_mat=mat('#ffffff', 'latka'), hand_size=1.3, legs=mat('#1f86d8', 'latka'), shoe=mat('#d81f26', 'lak'), fat=1.14)

def panda():
    bi, ce = '#f1efe9', '#1d1c20'; w = mat(bi, 'plst', True); BB, CC = lin(bi), lin(ce)
    def dress(e, add):
        G, b = e['G'], e['body']
        def tone(V): arm = np.clip((np.sqrt((V[:, 0] / .205) ** 2 + ((V[:, 2] - .14) / .27) ** 2) - 1) / .05, 0, 1); return BB * (1 - arm[:, None]) + CC * arm[:, None]
        core = smin(e['core'] - .03, G.ell((0, -.02, .12), (.25, .22, .2)), .06); add(core, w, 2, tone); add(e['arms'] - .012 + .002 * np.sin(G.z * 120), mat(ce, 'plst')); add(G.cap((0, -.0, .42), (0, -.0, .6), .13, .11), mat(ce, 'plst')); add(G.ell((0, .27, -.02), .07), mat(ce, 'plst'))
        bow = G.far()
        for s in (1, -1): bow = np.minimum(bow, G.path([(0, -.2, .43), (s * .09, -.225, .44)], [.016, .046], 0))
        add(np.minimum(bow, G.ell((0, -.22, .43), .026)), mat('#2aa05a', 'latka'))
    def usi(G, base, out):
        d, i_ = G.far(), G.far()
        for s in (1, -1): d = np.minimum(d, G.ell((s * .225, .03, .635), (.1, .06, .1))); i_ = np.minimum(i_, G.ell((s * .225, -.01, .632), (.058, .04, .058)))
        out.append(G.mesh(d, 'usi', mat(ce, 'plst'), 1)); out.append(G.mesh(i_, 'usi2', mat('#3a383f', 'plst'), 1)); out.append(G.mesh(smin(G.ell((0, -.325, .272), (.048, .03, .032)), G.ell((0, -.315, .25), (.022, .02, .026)), .02), 'nos', mat('#141316', 'lak'), 1))
        def f(V, C):
            C = np.tile(BB, (len(V), 1))
            for s in (1, -1): x, z = (V[:, 0] - s * .118) * .9 + (V[:, 2] - .335) * .38 * s, (V[:, 2] - .335) * .9 - (V[:, 0] - s * .118) * .38 * s; q = np.sqrt((x / .1) ** 2 + (z / .134) ** 2); C = mix(C, ce, 1 / (1 + np.exp((q - 1) * 26)) * (V[:, 1] < -.05)); C = mix(C, '#f0a6a6', .5 * np.exp(-(((V[:, 0] - s * .2) / .05) ** 2 + ((V[:, 2] - .175) / .035) ** 2)) * (V[:, 1] < 0))
            return C
        prebarvi(out[0], f)
    return dict(dress=dress, long=True, face=human(dict(noears=True, jaw=(.235, .225, .18), nose=(.06, .05, .045)), usi, skin=bi, iris='#5a3a1c', brow=None, lids=(.62, .82)), hand_mat=mat(ce, 'plst'), hand_size=1.22, legs=mat(ce, 'plst'), shoe=mat('#17161a', 'plst'), boot=.13, sole='#2c2a30', fat=1.2, wrinkle=.001)

def mimozemstan():
    sk = '#a27fe6'; si = mat('#c9d3da', 'kozenka'); ne = mat('#8dff3a', 'zar'); dk = mat('#3a4a63', 'plast')
    def dress(e, add):
        G, b = e['G'], e['body']; s = b - .016 + .004 * np.sin(G.z * 80) * (e['arms'] < e['core']); add(smax(s, -(G.z + .1), .01), si); add(np.maximum(b - .026, np.abs(G.z - .01) - .026), dk); add(G.ell((0, -.235, .01), (.045, .02, .034)), ne)
        col = smax(np.abs(np.sqrt(G.x ** 2 + (G.y - .01) ** 2) - .165 - .32 * np.clip(G.z - .42, 0, .3)) - .013, np.maximum(.42 - G.z, G.z - .53 - .05 * np.abs(G.x) * 3), .008); add(col, dk, 1)
        v = np.maximum(np.maximum(b - .022, np.abs(np.abs(G.x) - .5 * np.clip(G.z - .1, 0, .4)) - .013), np.maximum(G.y, .1 - G.z)); add(v, ne, 1); add(np.maximum(np.maximum(np.sqrt(G.x ** 2 + (G.z - .24) ** 2) - .058, b - .034), G.y), dk, 1); add(np.maximum(np.maximum(np.sqrt(G.x ** 2 + (G.z - .24) ** 2) - .038, b - .042), G.y), ne, 1); cuffs(e, add, dk, .03, .02)
    def tykadla(G, base, out):
        out.append(G.mesh(smin(base - .001, G.ell((0, .06, .56), (.3, .29, .225)), .1) + .0, 'lebka', mat(sk, 'kuze'), 2)) if False else None
        t, k = G.far(), G.far()
        for s in (1, -1): t = np.minimum(t, G.path([(s * .13, .02, .62), (s * .17, .0, .74), (s * .24, -.03, .83), (s * .3, -.05, .87)], [.026, .017, .014, .012], .012)); k = np.minimum(k, G.ell((s * .325, -.06, .885), .05))
        out.append(G.mesh(t, 'tykadla', mat(sk, 'kuze'), 1)); out.append(G.mesh(k, 'koule', ne)); u = G.far()
        for s in (1, -1): u = np.minimum(u, G.path([(s * .27, .03, .32), (s * .36, .05, .36), (s * .43, .08, .43)], [.055, .036, .008], .02))
        out.append(G.mesh(u, 'usi', mat(sk, 'kuze'), 1))
        def f(V, C):
            for x, z, r in ((.0, .6, .035), (.07, .565, .02), (-.08, .575, .024), (.2, .47, .02), (-.21, .48, .024), (-.24, .23, .018), (.235, .22, .02), (.045, .64, .018)): C = mix(C, '#6f45c4', 1 / (1 + np.exp((np.sqrt((V[:, 0] - x) ** 2 + (V[:, 2] - z) ** 2) - r) * 500)) * (V[:, 1] < 0))
            return C
        prebarvi(out[0], f)
    return dict(dress=dress, face=human(dict(top=1.0, noears=True, jaw=(.185, .185, .165), nose=(.024, .024, .02)), tykadla, skin=sk, iris='#46b81e', brow=None, lids=(.8, .9)), hand_mat=mat(sk, 'kuze'), hand_size=1.15, legs=si, shoe=dk, boot=.17, sole='#1f2835')

def vcela():
    zl, ce = '#ffbf1c', '#1f1a17'; Z, C_ = lin(zl), lin(ce); wi = mat('#d8f0ff', 'lak'); bk = mat(ce, 'plst')
    def dress(e, add):
        G, b = e['G'], e['body']; bod = smin(e['core'] - .022, G.ell((0, .01, .12), (.255, .225, .235)), .06)
        def pruhy(V): t = 1 / (1 + np.exp(-np.sin((V[:, 2] + .13) * 39) * 14))[:, None]; return Z * (1 - t) + C_ * t
        add(bod, mat(zl, 'plst', True), 2, pruhy); add(e['arms'] - .008, bk); a = np.arctan2(G.x, G.y); add(smax(G.tor((0, .015, .46), .15, .085, flat=.82) + .012 * np.sin(a * 19) * np.sin(G.z * 70 + a), -neckline(e, .085), .02), mat('#ffd45a', 'kozich')); add(G.cap((0, .2, -.06), (0, .35, -.13), .045, .004), bk); w, z = G.far(), G.far()
        for s in (1, -1):
            for c, r, t in (((s * .37, .24, .47), (.25, .014, .145), -.5 * s), ((s * .32, .25, .22), (.185, .013, .105), .35 * s)): R = rot(0, t, 0); w = np.minimum(w, G.ell(c, r, R)); q = G.ell(c, (r[0], r[1], r[2]), R); z = np.minimum(z, np.maximum(np.abs(q + .012) - .009, np.abs(G.y - c[1]) - .02))
        add(w, wi, 1); add(z, mat('#7fb9dc', 'plast'), 1)
    def tykadla(G, base, out):
        t, k = G.far(), G.far()
        for s in (1, -1): t = np.minimum(t, G.path([(s * .09, -.05, .64), (s * .12, -.1, .77), (s * .2, -.16, .84), (s * .27, -.18, .82)], [.017, .014, .013, .012], .01)); k = np.minimum(k, G.ell((s * .29, -.18, .81), .042))
        out.append(G.mesh(t, 'tykadla', bk, 1)); out.append(G.mesh(k, 'koule', bk, 1)); h = np.maximum(base - .02, -(G.z - np.where(G.y < -.06, .555 - .8 * np.clip(.1 - np.abs(G.x), 0, .1), np.where(G.y < .08, .38, .14)))); a = np.arctan2(G.x, G.y); out.append(G.mesh(h + .008 * np.sin(a * 21) * np.sin(G.z * 48), 'cepicka', mat(ce, 'kozich'), 1)); rasy(G, out)
        prebarvi(out[0], lambda V, C: mix(mix(C, '#f58a5a', .75 * np.exp(-(((V[:, 0] - .2) / .045) ** 2 + ((V[:, 2] - .2) / .04) ** 2)) * (V[:, 1] < 0)), '#f58a5a', .75 * np.exp(-(((V[:, 0] + .2) / .045) ** 2 + ((V[:, 2] - .2) / .04) ** 2)) * (V[:, 1] < 0)))
    return dict(dress=dress, long=True, face=human(dict(noears=True, nose=(.034, .036, .03)), tykadla, skin='#ffc93c', iris='#6a3d16', brow='#2a201a', lids=(.66, .84)), hand_mat=bk, hand_size=1.18, legs=bk, shoe=mat('#141110', 'lak'), boot=.13, fat=1.16, wrinkle=.001)

def policistka():
    sh, na = mat('#86b4de', 'latka'), mat('#1a2c55', 'latka'); sk = '#9a603c'; hr = '#1c120d'; gold = mat(GOLD, 'kov')
    def dress(e, add):
        G, b = e['G'], e['body']; c = smin(b - .012, G.cyl((0, 0, -.02), .21, .08, .03, oval=.84), .05); add(smax(c, -neckline(e, .095), .01), sh); add(np.maximum(b - .03, np.abs(G.z + .045) - .034), mat('#15171c', 'kozenka')); add(np.maximum(G.box((0, -.238, -.045), (.046, .014, .036), .007), -G.box((0, -.25, -.045), (.028, .05, .02), .004)), mat('#c9d2d6', 'kov'), 0)
        tie = np.maximum(np.maximum(c - .012, G.y), np.maximum(np.abs(G.x) - (.017 + .07 * np.clip(.42 - G.z, 0, .24)), .08 - G.z)); add(tie, na, 1); add(G.ell((0, -.165, .455), (.027, .022, .024)), na)
        col = np.maximum(np.maximum(smin(G.tor((0, .01, .485), .12, .034, flat=1.2), 9., 0), -neckline(e, .095)), -np.maximum(np.abs(G.x) - .02 - .5 * (.52 - G.z), G.y)); add(col, sh, 1)
        for s in (1, -1): add(np.maximum(np.maximum(c - .01, np.abs(G.x - s * .115) - .045), np.maximum(np.abs(G.z - .29) - .042, G.y)), mat('#75a3cf', 'latka'), 1)
        add(np.maximum(np.maximum(star(G, (-.115, 0, .33), .05, 9), c - .02), G.y), gold, 0); ep = G.far()
        for s in (1, -1): ep = np.minimum(ep, G.box((s * .19, .0, .528), (.062, .042, .012), .008, rot(0, s * .32, 0)))
        add(ep, na); add(G.box((.2, -.17, -.05), (.03, .035, .055), .01, rot(0, 0, .7)), mat('#15171c', 'plast')); cuffs(e, add, sh, .02, .014)
    def cepice(G, base, out):
        h = strands(G, cap_hair(G, base, .03, .52, .04, .2), 30, .005); h = smin(h, G.path([(0, .27, .42), (0, .4, .4), (.06, .45, .24), (.1, .43, .06)], [.07, .085, .08, .02], .04), .04)
        for s in (1, -1): h = smin(h, G.path([(s * .235, -.17, .5), (s * .285, -.12, .36), (s * .285, -.1, .23)], [.03, .024, .006], .02), .02)
        out.append(G.mesh(h, 'vlasy', mat(hr, 'vlasy'), 1)); rasy(G, out); x, y, z = G.loc((0, .02, .565), rot(.1, 0, 0)); r = np.sqrt(x * x + y * y); band = smax(r - .298, np.abs(z - .035) - .045, .012); top = G.ell((0, .01, .7), (.36, .345, .085), rot(.17, 0, 0)); out.append(G.mesh(smin(band, top, .05), 'cepice', na, 1)); out.append(G.mesh(np.maximum(np.maximum(r - .305, np.abs(z - .02) - .02), -9.), 'pasek', mat('#10131a', 'lak'), 1))
        out.append(G.mesh(np.maximum(np.maximum(np.sqrt((x / .27) ** 2 + ((y + .2) / .225) ** 2) * .24 - .24, np.abs(z + .02 + .42 * np.clip(-y - .27, 0, .3)) - .011), y + .2), 'ksilt', mat('#10131a', 'lak'), 1)); bg = np.maximum(np.maximum(np.sqrt((G.x / .05) ** 2 + ((G.z - .67) / .06) ** 2) * .05 - .05, np.abs(G.y + .318) - .03), G.y); out.append(G.mesh(bg, 'odznak', gold, 1)); out.append(G.mesh(np.maximum(star(G, (0, -.35, .67), .032, .008), -9.), 'hvezda', mat('#e8eef0', 'kov')))
        out.append(G.mesh(np.minimum(G.ell((.318, -.02, .22), .0165), G.ell((-.318, -.02, .22), .0165)), 'nausnice', gold))
    return dict(dress=dress, face=human(dict(top=.98, jaw=(.198, .195, .165), nose=(.035, .038, .031), brow=.012), cepice, skin=sk, iris='#3b2413', brow=hr, lids=(.6, .78)), hand_mat=mat(sk, 'kuze'), hand_size=1.06, legs=na, shoe=mat('#101217', 'lak'))

DALSI = {12: princezna, 13: viking, 14: ninja, 15: klaun, 16: panda, 17: mimozemstan, 18: vcela, 19: policistka}
